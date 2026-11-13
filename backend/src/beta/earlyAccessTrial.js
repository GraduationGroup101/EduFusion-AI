const { randomUUID } = require('node:crypto');
const db = require('../db');
const invitations = require('./invitations');
const onboarding = require('./earlyAccess');
const activation = require('./spend/activation');
const { policy, TRIAL_SECONDS } = require('./policy');

const campaignId = () => process.env.PRIVATE_BETA_ACCOUNT_TRIAL_CAMPAIGN_ID;
const enabled = () => process.env.PRIVATE_BETA_ACCOUNT_TRIAL_ENABLED === 'true'
  && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(campaignId() || '');
const configured = () => enabled() && onboarding.configured() && activation.configured()
  && process.env.PRIVATE_BETA_MAIL_ENABLED !== 'true';
const fail = (code, statusCode = 409) => { throw Object.assign(new Error(code), { code, statusCode }); };

// Bind the original PR #90 account and its verified identity to the participant.
// Keep expired/revoked participants identifiable for owned receipts and quotas.
async function participantFor(ownerId) {
  if (!enabled()) return null;
  const { rows } = await db.readQuery(`SELECT p.id, p.campaign_id, p.expires_at, p.revoked_at
    FROM beta_participants p JOIN beta_applications a ON a.id=p.application_id
    JOIN auth_identities i ON i.app_user_id=p.app_user_id AND i.provider='google'
      AND i.provider_subject=p.google_subject AND i.email_verified AND i.email=a.email
    WHERE p.app_user_id=$1 AND a.account_user_id=p.app_user_id AND a.campaign_id=p.campaign_id
      AND p.campaign_id=$2 AND a.status='active' AND a.decision_reserved`, [ownerId, campaignId()]);
  return rows[0] || null;
}

async function enroll(adminId, applicationId, reason) {
  if (!configured()) fail('ea_trial_unavailable', 403);
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) fail('beta_invalid_input', 400);
  return db.transaction(async client => {
    const { config, row } = await invitations.lockApplication(client, applicationId);
    if (config.id !== campaignId() || !config.approvals_open || row.status !== 'active' || !row.decision_reserved
      || !row.account_user_id) fail('ea_trial_ineligible');
    const owner = (await client.query(`SELECT u.id, i.provider_subject FROM app_users u
      JOIN auth_identities i ON i.app_user_id=u.id AND i.provider='google' AND i.email_verified
      WHERE u.id=$1 AND u.role='learner' AND u.early_access_only AND NOT u.is_active AND i.email=$2`,
    [row.account_user_id, row.email])).rows[0];
    if (!owner) fail('ea_trial_ineligible');
    const existing = (await client.query(`SELECT id,application_id,app_user_id,campaign_id,google_subject
      FROM beta_participants WHERE application_id=$1 OR app_user_id=$2 OR google_subject=$3`,
    [row.id, owner.id, owner.provider_subject])).rows;
    if (existing.length) {
      if (existing.length === 1 && existing[0].application_id === row.id && String(existing[0].app_user_id) === String(owner.id)
        && existing[0].campaign_id === config.id && existing[0].google_subject === owner.provider_subject) return existing[0].id;
      fail('ea_trial_ineligible');
    }
    if (await invitations.occupied(client, config.id, row.id) >= config.capacity) fail('beta_capacity_reached');
    if ((await client.query('SELECT 1 FROM beta_invitations WHERE application_id=$1 LIMIT 1', [row.id])).rowCount) fail('ea_trial_ineligible');
    try {
      await activation.assertActivation(client, config.id, { accountTrial: { application: row.id, owner: String(owner.id) } });
    } catch {
      fail('ea_trial_financial_hold', 409);
    }
    const participant = randomUUID();
    await client.query(`INSERT INTO beta_participants(id,campaign_id,app_user_id,application_id,google_subject,activated_at,expires_at)
      VALUES ($1,$2,$3,$4,$5,statement_timestamp(),statement_timestamp()+($6 * interval '1 second'))`,
    [participant, config.id, owner.id, row.id, owner.provider_subject, TRIAL_SECONDS]);
    await client.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)',
      [participant, 'general_message', policy.general_message.units]);
    await invitations.audit(client, adminId, config.id, row.id, 'activate_account_trial', reason);
    return participant;
  });
}

// Exact method/path pairs for dashboard bootstrap, account logout and the
// general-chat client. Unknown or newly added routes require explicit review.
function allowsRequest(req) {
  const path = req.originalUrl.split('?')[0].replace(/\/$/, '');
  if (req.method === 'POST') return path === '/api/auth/logout' || path === '/api/chatbot/chat';
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  return ['/api/auth/me', '/api/beta/me', '/api/beta/client/operations'].includes(path)
    || /^\/api\/beta\/operations\/[a-f0-9-]{36}$/.test(path)
    || /^\/api\/beta\/client\/requests\/[A-Za-z0-9_-]{8,100}$/.test(path)
    || /^\/api\/chatbot\/history\/[A-Za-z0-9_-]{1,100}$/.test(path);
}

module.exports = { campaignId, enabled, configured, participantFor, enroll, allowsRequest };
