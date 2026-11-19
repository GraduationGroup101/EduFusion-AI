const crypto = require('node:crypto');
const db = require('../db');
const { policy, TRIAL_SECONDS } = require('./policy');
const { linkIdentity } = require('../db/identities');
const { sendBetaInvitation } = require('../lib/mailer');

const available = () => process.env.PRIVATE_BETA_APPLICATIONS_ENABLED === 'true';
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const uuid = crypto.randomUUID;
function fail(code, statusCode = 409) { throw Object.assign(new Error(code), { code, statusCode }); }
function text(value, min, max) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) fail('beta_invalid_input', 400);
  return value.trim();
}
function email(value) {
  const result = text(value, 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail('beta_invalid_input', 400);
  return result;
}
function requireAvailable() { if (!available()) fail('beta_unavailable', 404); }
function requireActivationLaunch() {
  if (process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED !== 'true') fail('beta_activation_launch_pending', 403);
  // 7B does not authorize launch. Financial/provider evidence and 7C acceptance
  // must be independently reviewed before this additional gate can be opened.
  if (process.env.PRIVATE_BETA_SPEND_LAUNCH_APPROVED !== 'true') fail('beta_spend_launch_pending', 403);
}
function mailKey() {
  const raw = process.env.PRIVATE_BETA_MAIL_KEY || '';
  if (!/^[A-Za-z0-9+/]{43}=$/.test(raw)) fail('beta_mail_configuration', 503);
  return Buffer.from(raw, 'base64');
}
function seal(token, invitationId) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', mailKey(), iv);
  cipher.setAAD(Buffer.from(invitationId));
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}
function unseal(payload, invitationId) {
  const bytes = Buffer.from(payload, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', mailKey(), bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(invitationId));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
}

async function campaign(client, id) {
  const { rows } = await client.query('SELECT * FROM beta_campaigns WHERE id=$1 FOR UPDATE', [id]);
  if (!rows[0]) fail('beta_not_found', 404);
  return rows[0];
}
async function application(client, id) {
  const found = (await client.query('SELECT campaign_id FROM beta_applications WHERE id=$1', [id])).rows[0];
  if (!found) fail('beta_not_found', 404);
  const config = await campaign(client, found.campaign_id);
  const row = (await client.query('SELECT * FROM beta_applications WHERE id=$1 FOR UPDATE', [id])).rows[0];
  return { config, row };
}
async function audit(client, adminId, campaignId, applicationId, action, reason) {
  await client.query(
    'INSERT INTO beta_review_events(id,campaign_id,application_id,admin_id,action,reason) VALUES ($1,$2,$3,$4,$5,$6)',
    [uuid(), campaignId, applicationId, adminId, action, text(reason, 1, 500)],
  );
}
async function occupied(client, campaignId, exceptApplication = null) {
  const result = await client.query(
    `SELECT count(*)::int AS n FROM beta_applications a WHERE a.campaign_id=$1 AND a.id IS DISTINCT FROM $2::uuid
     AND (a.status='active' OR (a.status='approved' AND (a.decision_reserved OR EXISTS (
       SELECT 1 FROM beta_invitations i WHERE i.application_id=a.id
       AND i.revoked_at IS NULL AND i.consumed_at IS NULL AND i.expires_at>clock_timestamp()))))`,
    [campaignId, exceptApplication],
  );
  return result.rows[0].n;
}
async function invite(client, row) {
  await client.query('UPDATE beta_invitations SET revoked_at=clock_timestamp() WHERE application_id=$1 AND consumed_at IS NULL AND revoked_at IS NULL', [row.id]);
  await client.query(`UPDATE beta_invitation_mail SET status='cancelled',encrypted_token=NULL,updated_at=clock_timestamp()
    WHERE invitation_id IN (SELECT id FROM beta_invitations WHERE application_id=$1) AND status<>'sent'`, [row.id]);
  const token = crypto.randomBytes(32).toString('base64url');
  const id = uuid();
  await client.query('INSERT INTO beta_invitations(id,application_id,token_hash) VALUES ($1,$2,$3)', [id, row.id, hash(token)]);
  await client.query('INSERT INTO beta_invitation_mail(invitation_id,encrypted_token) VALUES ($1,$2)', [id, seal(token, id)]);
  return id;
}

async function apply(body) {
  requireAvailable();
  const values = {
    name: text(body.name, 1, 200), email: email(body.email),
    education: text(body.education_level, 1, 30), intended: text(body.intended_use, 10, 2000),
    lang: body.lang === 'ar' ? 'ar' : 'en',
  };
  if (!['school','secondary','university','postgraduate','self_learner'].includes(values.education)) fail('beta_invalid_input', 400);
  return db.transaction(async (client) => {
    const config = await campaign(client, body.campaign_id);
    if (!config.applications_open) fail('beta_applications_closed', 403);
    await client.query(`INSERT INTO beta_applications(id,campaign_id,name,email,education_level,intended_use,lang)
      VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(campaign_id,email) DO NOTHING`,
    [uuid(), config.id, values.name, values.email, values.education, values.intended, values.lang]);
  });
}

async function configure(adminId, id, body) {
  requireAvailable();
  return db.transaction(async (client) => {
    if (!id) {
      id = uuid();
      await client.query('INSERT INTO beta_campaigns(id,name) VALUES ($1,$2)', [id, text(body.name, 1, 120)]);
    }
    const config = await campaign(client, id);
    const capacity = body.capacity ?? config.capacity;
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20 || capacity < await occupied(client, id)) fail('beta_invalid_capacity', 400);
    for (const field of ['applications_open','approvals_open','activation_open','invite_required']) {
      if (body[field] !== undefined && typeof body[field] !== 'boolean') fail('beta_invalid_input', 400);
    }
    if ((body.activation_open ?? config.activation_open) && !(body.invite_required ?? config.invite_required)) {
      fail('beta_invitation_gate_required', 400);
    }
    await client.query(`UPDATE beta_campaigns SET capacity=$2,applications_open=$3,approvals_open=$4,activation_open=$5,invite_required=$6 WHERE id=$1`,
      [id, capacity, body.applications_open ?? config.applications_open, body.approvals_open ?? config.approvals_open,
        body.activation_open ?? config.activation_open, body.invite_required ?? config.invite_required]);
    await audit(client, adminId, id, null, 'configure', body.reason);
    return id;
  });
}

async function review(adminId, id, action, reason, onApprove) {
  requireAvailable();
  return db.transaction(async (client) => {
    const { config, row } = await application(client, id);
    if (row.status === 'active') fail('beta_already_active');
    if (action === 'reject') {
      if (row.status === 'rejected') return null;
      await client.query("UPDATE beta_applications SET status='rejected',decision_reserved=FALSE,onboarding_hash=NULL,onboarding_expires_at=NULL WHERE id=$1", [id]);
      await client.query('UPDATE beta_invitations SET revoked_at=clock_timestamp() WHERE application_id=$1 AND consumed_at IS NULL AND revoked_at IS NULL', [id]);
      await client.query(`UPDATE beta_invitation_mail SET status='cancelled',encrypted_token=NULL WHERE invitation_id IN
        (SELECT id FROM beta_invitations WHERE application_id=$1)`, [id]);
      await audit(client, adminId, config.id, id, action, reason);
      return null;
    }
    if (!config.approvals_open) fail('beta_approvals_closed', 403);
    if (action === 'approve') {
      if (row.status === 'approved' && (row.decision_reserved ||
        (await client.query('SELECT 1 FROM beta_invitations WHERE application_id=$1 LIMIT 1', [id])).rowCount)) return null;
      if (await occupied(client, config.id, id) >= config.capacity) fail('beta_capacity_reached');
      await client.query("UPDATE beta_applications SET status='approved',decision_reserved=TRUE WHERE id=$1", [id]);
      await audit(client, adminId, config.id, id, action, reason);
      return onApprove ? onApprove(client, config, row) : null;
    }
    if (action !== 'resend') fail('beta_invalid_input', 400);
    if (row.status !== 'approved') fail('beta_not_approved');
    if (row.onboarding_hash || row.account_user_id) fail('ea_paid_invitation_conflict');
    const cohort = (await client.query('SELECT beta_spend_runtime_fund() AS data')).rows[0].data.cohort_limit;
    const used = (await client.query(`SELECT count(*)::int AS n FROM beta_applications a WHERE a.id<>$1 AND
      ((a.status='active' AND a.account_user_id IS NULL) OR (a.status='approved' AND EXISTS(SELECT 1 FROM beta_invitations i WHERE i.application_id=a.id
      AND i.revoked_at IS NULL AND i.consumed_at IS NULL AND i.expires_at>clock_timestamp())))`, [id])).rows[0].n;
    if (used >= cohort) fail('beta_spend_checkpoint_required');
    if (await occupied(client, config.id, id) >= config.capacity) fail('beta_capacity_reached');
    const previous = (await client.query(`SELECT issued_at>clock_timestamp()-interval '1 minute' AS recent
      FROM beta_invitations WHERE application_id=$1 ORDER BY issued_at DESC LIMIT 1`, [id])).rows[0];
    if (previous?.recent) fail('beta_resend_too_soon', 429);
    const invitation = await invite(client, row);
    await client.query("UPDATE beta_applications SET status='approved' WHERE id=$1", [id]);
    await audit(client, adminId, config.id, id, previous ? action : 'issue_paid_invitation', reason);
    return invitation;
  });
}

async function invitationByToken(token) {
  requireAvailable();
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) fail('beta_invitation_invalid', 410);
  const found = await db.readQuery(`SELECT i.id FROM beta_invitations i
    JOIN beta_applications a ON a.id=i.application_id JOIN beta_campaigns c ON c.id=a.campaign_id
    WHERE i.token_hash=$1 AND i.consumed_at IS NULL AND i.revoked_at IS NULL
      AND i.expires_at>clock_timestamp() AND a.status='approved' AND c.activation_open AND c.invite_required`, [hash(token)]);
  if (!found.rows[0]) fail('beta_invitation_invalid', 410);
  return found.rows[0].id;
}

async function invitationRequired() {
  // Closing application/activation admission must not reopen public signup.
  return (await db.readQuery('SELECT 1 FROM beta_campaigns WHERE invite_required LIMIT 1')).rowCount > 0;
}

async function activate(invitationId, profile, flowHash) {
  requireAvailable();
  requireActivationLaunch();
  return db.transaction(async (client) => {
    const found = (await client.query('SELECT application_id FROM beta_invitations WHERE id=$1', [invitationId])).rows[0];
    if (!found) fail('beta_invitation_invalid', 410);
    const { config, row } = await application(client, found.application_id);
    await require('./spend').assertActivation(client,config.id);
    requireActivationLaunch();
    if (!config.activation_open || !config.invite_required) fail('beta_activation_closed', 403);
    const invitation = (await client.query(`SELECT * FROM beta_invitations WHERE id=$1 AND consumed_at IS NULL
      AND revoked_at IS NULL AND expires_at>clock_timestamp() FOR UPDATE`, [invitationId])).rows[0];
    if (!invitation || row.status !== 'approved') fail('beta_invitation_invalid', 410);
    if (profile.email !== row.email) fail('beta_identity_mismatch', 403);
    if (await occupied(client, config.id, row.id) >= config.capacity) fail('beta_capacity_reached');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['beta-email:' + row.email]);
    const existing = await client.query(`SELECT 1 FROM auth_identities WHERE (provider='google' AND provider_subject=$1) OR lower(email)=$2
      UNION ALL SELECT 1 FROM students WHERE lower(email)=$2
      UNION ALL SELECT 1 FROM learner_profiles WHERE lower(email)=$2 LIMIT 1`, [profile.subject, row.email]);
    if (existing.rowCount) fail('beta_existing_account', 409);
    // Only a verified OAuth callback whose flow carries this invitation can activate.
    const flow = await client.query(`SELECT 1 FROM oauth_flows WHERE id_hash=$1 AND beta_invitation_id=$2
      AND stage='done' AND expires_at>clock_timestamp() FOR UPDATE`, [flowHash, invitationId]);
    if (!flow.rowCount) fail('flow_expired', 410);
    const learner = (await client.query('SELECT public.edufusion_register_learner($1,$2,$3,NULL,NULL) AS id',
      [row.name, row.email, row.education_level])).rows[0].id;
    if (!await linkIdentity({ role: 'learner', id: learner }, { provider: 'google', ...profile }, client)) fail('google_already_linked');
    const participant = uuid();
    await client.query(`INSERT INTO beta_participants(id,campaign_id,app_user_id,application_id,google_subject,activated_at,expires_at)
      VALUES ($1,$2,$3,$4,$5,statement_timestamp(),statement_timestamp()+($6 * interval '1 second'))`,
    [participant, config.id, learner, row.id, profile.subject, TRIAL_SECONDS]);
    for (const [feature, limits] of Object.entries(policy)) {
      await client.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)', [participant, feature, limits.units]);
    }
    await client.query('UPDATE beta_invitations SET consumed_at=clock_timestamp() WHERE id=$1', [invitationId]);
    await client.query("UPDATE beta_invitation_mail SET encrypted_token=NULL,status='cancelled' WHERE invitation_id=$1 AND status<>'sent'", [invitationId]);
    await client.query("UPDATE beta_applications SET status='active' WHERE id=$1", [row.id]);
    return learner;
  });
}

async function deliver(adminId, invitationId) {
  requireAvailable();
  if (process.env.PRIVATE_BETA_MAIL_ENABLED !== 'true') fail('beta_mail_disabled', 403);
  let origin;
  try {
    const url = new URL(process.env.APP_ORIGIN);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('Invalid mail origin');
    }
    origin = url.origin;
  } catch { fail('beta_mail_configuration', 503); }
  const pending = await db.transaction(async (client) => {
    const result = await client.query(`UPDATE beta_invitation_mail m SET status='sending',updated_at=clock_timestamp()
      FROM beta_invitations i, beta_applications a
      WHERE m.invitation_id=$1 AND i.id=m.invitation_id AND a.id=i.application_id AND m.status='pending'
        AND i.revoked_at IS NULL AND i.consumed_at IS NULL AND i.expires_at>clock_timestamp()
      RETURNING m.encrypted_token,a.email,a.lang,a.campaign_id,a.id AS application_id,i.expires_at`, [invitationId]);
    if (!result.rows[0]) fail('beta_mail_not_pending');
    await audit(client, adminId, result.rows[0].campaign_id, result.rows[0].application_id, 'send', 'Admin requested invitation delivery');
    return result.rows[0];
  });
  try {
    const token = unseal(pending.encrypted_token, invitationId);
    await sendBetaInvitation(pending.email, origin + '/beta/activate#token=' + token, pending.lang, pending.expires_at);
    await db.query("UPDATE beta_invitation_mail SET status='sent',encrypted_token=NULL,updated_at=clock_timestamp() WHERE invitation_id=$1 AND status='sending'", [invitationId]);
  } catch {
    await db.query("UPDATE beta_invitation_mail SET status='uncertain',encrypted_token=NULL,updated_at=clock_timestamp() WHERE invitation_id=$1 AND status='sending'", [invitationId]);
    fail('beta_mail_uncertain', 503);
  }
}

module.exports = { available, apply, configure, review, invitationByToken, invitationRequired, activate, deliver,
  lockApplication: application, occupied, audit };
