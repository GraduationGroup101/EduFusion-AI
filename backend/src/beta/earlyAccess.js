const { transaction, readQuery } = require('../db');
const { linkIdentity } = require('../db/identities');
const { lockRegistrationEmail } = require('../db/registrationEmail');
const { googleConfig, randomToken, sha256 } = require('../lib/googleOAuth');
const invitations = require('./invitations');
const mailer = require('../lib/mailer');

const configured = () => invitations.available() && googleConfig().enabled
  && process.env.PRIVATE_BETA_ACCOUNT_ONBOARDING_ENABLED === 'true';
const fail = (code, statusCode = 409) => { throw Object.assign(new Error(code), { code, statusCode }); };
const requireOnboarding = () => { if (!configured()) fail('ea_onboarding_unavailable', 404); };

async function authorize(adminId, applicationId, reason, previousExpiry) {
  requireOnboarding();
  return transaction(async (client) => {
    const { config, row } = await invitations.lockApplication(client, applicationId);
    return authorizeLocked(client, config, row, adminId, reason, previousExpiry);
  });
}

async function authorizeLocked(client, config, row, adminId, reason, previousExpiry) {
    const applicationId = row.id;
    if (!config.approvals_open) fail('beta_approvals_closed', 403);
    if (row.status !== 'approved' || !row.decision_reserved) fail('ea_approval_required');
    if (row.onboarding_hash ? typeof previousExpiry !== 'string' ||
      Date.parse(previousExpiry) !== new Date(row.onboarding_expires_at).getTime() : previousExpiry != null) {
      fail('ea_authorization_changed');
    }
    const paid = await client.query('SELECT 1 FROM beta_invitations WHERE application_id=$1 LIMIT 1', [applicationId]);
    if (paid.rowCount) fail('ea_paid_invitation_conflict');
    if (await invitations.occupied(client, config.id, applicationId) >= config.capacity) fail('beta_capacity_reached');
    const token = randomToken();
    const issued = await client.query(`
      UPDATE beta_applications SET onboarding_hash=$2, onboarding_authorized_by=$3,
        onboarding_authorized_at=statement_timestamp(), onboarding_expires_at=statement_timestamp()+interval '72 hours'
      WHERE id=$1 AND (onboarding_authorized_at IS NULL OR onboarding_authorized_at <= statement_timestamp()-interval '1 minute')
      RETURNING onboarding_expires_at`, [applicationId, sha256(token), adminId]);
    if (!issued.rowCount) fail('ea_authorization_too_soon', 429);
    await invitations.audit(client, adminId, config.id, applicationId,
      row.onboarding_hash ? 'replace_account_authorization' : 'authorize_account', reason);
    return { token, expires_at: issued.rows[0].onboarding_expires_at };
}

async function approve(adminId, applicationId, reason) {
  if (process.env.PRIVATE_BETA_ACCOUNT_ONBOARDING_MAIL_ENABLED !== 'true') {
    return { invitation_id: await invitations.review(adminId, applicationId, 'approve', reason) };
  }
  requireOnboarding();
  let origin;
  try {
    const url = new URL(process.env.APP_ORIGIN);
    if (url.protocol !== 'https:' || url.href !== url.origin + '/') throw new Error();
    origin = url.origin;
  } catch { fail('beta_mail_configuration', 503); }
  if (!mailer.accountSetupMailAvailable()) fail('beta_mail_configuration', 503);
  const grant = await invitations.review(adminId, applicationId, 'approve', reason, async (client, config, row) => {
    const issued = await authorizeLocked(client, config, { ...row, status:'approved', decision_reserved:true }, adminId, reason);
    return { ...issued, email:row.email, lang:row.lang };
  });
  if (!grant) return { invitation_id:null };
  try {
    await mailer.sendAccountSetup(grant.email, origin + '/beta/onboard#token=' + grant.token, grant.lang, grant.expires_at);
    return { invitation_id:null, account_setup_delivery:'sent' };
  } catch {
    // SMTP may already have accepted the message. Never replay this delivery.
    return { invitation_id:null, account_setup_delivery:'uncertain' };
  }
}

async function grantByToken(token) {
  requireOnboarding();
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) fail('ea_invalid_link', 410);
  const hash = sha256(token);
  const grant = await readQuery(`SELECT a.id FROM beta_applications a
    JOIN beta_campaigns c ON c.id=a.campaign_id WHERE a.onboarding_hash=$1 AND a.status='approved'
    AND a.decision_reserved AND a.onboarding_expires_at>clock_timestamp() AND c.approvals_open`, [hash]);
  if (!grant.rowCount) fail('ea_invalid_link', 410);
  return hash;
}

async function activate(grantHash, profile, flowHash) {
  requireOnboarding();
  return transaction(async (client) => {
    const found = await client.query('SELECT id FROM beta_applications WHERE onboarding_hash=$1', [grantHash]);
    if (!found.rowCount) fail('ea_invalid_link', 410);
    const { config, row } = await invitations.lockApplication(client, found.rows[0].id);
    await lockRegistrationEmail(client, row.email);
    const flow = await client.query(`SELECT 1 FROM oauth_flows WHERE id_hash=$1 AND onboarding_hash=$2
      AND intent='login' AND stage='done' AND expires_at>clock_timestamp()`, [flowHash, grantHash]);
    if (!flow.rowCount) fail('flow_expired', 410);
    const eligible = await client.query(`SELECT 1 FROM beta_applications WHERE id=$1 AND onboarding_hash=$2
      AND status='approved' AND decision_reserved AND onboarding_expires_at>clock_timestamp()`, [row.id, grantHash]);
    if (!eligible.rowCount || !config.approvals_open) fail('ea_invalid_link', 410);
    if (row.email !== profile.email) fail('ea_email_mismatch', 403);
    if (await invitations.occupied(client, config.id, row.id) >= config.capacity) fail('beta_capacity_reached');
    const existing = await client.query(`SELECT 1 FROM auth_identities WHERE (provider='google' AND provider_subject=$1) OR lower(email)=$2
      UNION ALL SELECT 1 FROM students WHERE lower(email)=$2
      UNION ALL SELECT 1 FROM learner_profiles WHERE lower(email)=$2 LIMIT 1`, [profile.subject, row.email]);
    if (existing.rowCount) fail('ea_existing_account');
    const created = await client.query('SELECT public.edufusion_register_early_access_learner($1,$2,$3) AS id',
      [row.name, row.email, row.education_level]);
    const id = created.rows[0].id;
    if (!await linkIdentity({ role: 'learner', id }, { provider: 'google', ...profile }, client)) fail('ea_existing_account');
    await client.query(`UPDATE beta_applications SET status='active', account_user_id=$2,
      onboarding_hash=NULL,onboarding_expires_at=NULL WHERE id=$1`, [row.id, id]);
    await invitations.audit(client, row.onboarding_authorized_by, config.id, row.id,
      'activate_account', 'Verified Google identity redeemed the account-only authorization');
    return id;
  });
}

async function ownerForLogin(owner, email) {
  const result = await readQuery("SELECT 1 FROM beta_applications WHERE account_user_id=$1 AND email=$2 AND status='active'",
    [owner.id, email]);
  if (!result.rowCount) fail('ea_email_mismatch', 403);
}

module.exports = { configured, authorize, approve, grantByToken, activate, ownerForLogin };
