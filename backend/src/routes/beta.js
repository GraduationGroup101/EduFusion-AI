const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate, requireRole } = require('../middleware/auth');
const { PostgresRateLimitStore } = require('../lib/rateLimitStore');
const db = require('../db');
const invitations = require('../beta/invitations');
const earlyAccess = require('../beta/earlyAccess');
const earlyAccessTrial = require('../beta/earlyAccessTrial');
const { resolveSession, revokeSession, clearSessionCookie } = require('../lib/session');
const activation = require('../beta/spend/activation');
const { findParticipant } = require('../beta/store');
const betaGenerator = require('../beta/questionGenerator');
const betaChatbot = require('../beta/chatbot');
const betaVideo = require('../beta/video');
const betaTools = require('../beta/lectureTools');

const publicRouter = express.Router();
const adminRouter = express.Router();
const wrap = (handler) => async (req, res) => {
  try { await handler(req, res); }
  catch (error) {
    const status = error.statusCode || 503;
    const safeCode = ['beta_mail_uncertain', 'beta_mail_configuration'].includes(error.code) ? error.code : 'beta_unavailable';
    res.status(status).json({ code: status < 500 ? error.code : safeCode, error: 'Beta request could not be completed' });
  }
};
const available = (_req, res, next) => invitations.available() ? next() : res.status(404).json({ code: 'beta_unavailable' });
const ajax = (req, res, next) => req.get('x-requested-with') ? next() : res.status(403).json({ code: 'csrf_rejected' });
function id(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)) {
    throw Object.assign(new Error('Invalid ID'), { statusCode: 400, code: 'beta_invalid_input' });
  }
  return value;
}
const limiter = (prefix, limit, keyGenerator) => rateLimit({
  windowMs: 60 * 60 * 1000, limit, keyGenerator, store: new PostgresRateLimitStore(prefix),
  standardHeaders: true, legacyHeaders: false, passOnStoreError: false,
  message: { code: 'beta_rate_limited' },
});
publicRouter.get('/campaign', wrap(async (_req, res) => {
  if (!invitations.available()) return res.json({ enabled: false, campaigns: [] });
  const result = await db.readQuery('SELECT id,name FROM beta_campaigns WHERE applications_open ORDER BY created_at DESC');
  res.json({ enabled: true, campaigns: result.rows, ...(activation.legacyConfigured()?{activation_available:true}:{}) });
}));
publicRouter.post('/applications', available, ajax, limiter('beta-application-ip', 10),
  limiter('beta-application-email', 3, req => String(req.body?.email || '').trim().toLowerCase().slice(0, 254)),
  wrap(async (req, res) => {
    id(req.body?.campaign_id);
    await invitations.apply(req.body);
    res.status(202).json({ accepted: true });
  }));
publicRouter.get('/onboarding/account', wrap(async (req, res) => {
  const session = await resolveSession(req, res, { scope: 'early_access' });
  if (!session) return res.status(401).json({ code: 'unauthenticated' });
  const participant = await earlyAccessTrial.participantFor(session.user.id);
  res.json({ account: { display_name: session.user.display_name, access: 'account_only', ...(participant ? { trial_enrolled: true } : {}) } });
}));
publicRouter.post('/onboarding/logout', ajax, wrap(async (req, res) => {
  const session = await resolveSession(req, res, { scope: 'early_access', touch: false });
  if (session) await revokeSession(session.session.id);
  clearSessionCookie(res, 'early_access');
  res.sendStatus(204);
}));
publicRouter.get('/me', authenticate, wrap(async (req, res) => {
  const participant = await findParticipant(req.user);
  res.set('Cache-Control','no-store');
  res.json({ participant: participant || null, ai_access: participant ? 'awaiting_launch' : 'existing_account',
    ...(participant?{client:await require('../beta/client').snapshot(participant, { accountTrial: req.user.early_access_trial === true })}:{}) });
}));
for(const route of ['client/operations','client/requests/:key'])publicRouter.get('/'+route,authenticate,wrap(async(req,res)=>{
  res.set('Cache-Control','no-store');
  const participant=await findParticipant(req.user);
  if(!participant)return res.status(404).json({code:'beta_operation_not_found'});
  try{res.json(route.includes('requests')?{operation:await require('../beta/client').request(participant,req.params.key,req.query.kind)}:
    await require('../beta/client').operations(participant,req.query.cursor??null));}
  catch(error){const code=['beta_invalid_input','beta_operation_not_found'].includes(error.code)?error.code:'beta_client_unavailable';res.status(code==='beta_invalid_input'?400:code==='beta_operation_not_found'?404:503).json({code});}
}));
publicRouter.get('/operations/:id', authenticate, async (req, res) => {
  try {
    const participant = await findParticipant(req.user);
    if (!participant) return res.status(404).json({ code: 'beta_operation_not_found' });
    const operationId = id(req.params.id);
    const recovered=(await db.readQuery('SELECT body FROM beta_operator_recovered_artifacts WHERE participant_id=$1 AND action_id=$2',[participant.id,operationId])).rows[0];
    if(recovered){
      const saved=await require('../oralExam/store').get(req.user,recovered.body.session_id);
      if(['ready','active'].includes(saved.status))return res.status(409).json({code:'beta_result_pending'});
      return res.json(recovered.body);
    }
    const row = (await db.readQuery('SELECT feature FROM beta_operations WHERE participant_id=$1 AND id=$2', [participant.id, operationId])).rows[0];
    req.betaParticipant = participant;
    if(row?.feature==='oral_session'){
      // Validate the native owner as well as the quota owner after restores.
      const binding=(await db.readQuery('SELECT session_id FROM beta_oral_sessions WHERE operation_id=$1 AND participant_id=$2',[operationId,participant.id])).rows[0];
      if(binding){try{await require('../oralExam/store').get(req.user,binding.session_id);}catch(error){if(error.statusCode===404)return res.status(404).json({code:'beta_operation_not_found'});throw error;}}
      const operation=(await db.readQuery('SELECT status FROM beta_operations WHERE id=$1 AND participant_id=$2',[operationId,participant.id])).rows[0];
      if(['committed','released'].includes(operation.status)){
        const receipt=(await db.readQuery('SELECT http_status,body FROM beta_operation_results WHERE operation_id=$1 AND participant_id=$2',[operationId,participant.id])).rows[0];
        if(receipt)return res.status(receipt.http_status).json(receipt.body);
      }
      return res.status(202).json({code:'beta_operation_pending',operation_id:operationId,session_id:operationId});
    }
    if ((await db.readQuery('SELECT 1 FROM beta_study_work WHERE participant_id=$1 AND id=$2', [participant.id, operationId])).rowCount) {
      const result = await require('../beta/study').readOperation(req, operationId);
      return res.status(result.status).json(result.body);
    }
    const result = betaTools.features.includes(row?.feature) ? await betaTools.readResult(req, operationId) : betaVideo.features.includes(row?.feature) ? await betaVideo.readResult(req, operationId) : betaChatbot.features.includes(row?.feature)
      ? await betaChatbot.readResult(req, operationId) : await betaGenerator.readResult(participant.id, operationId);
    return res.status(result.status).json(result.body);
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ code: 'beta_invalid_input' });
    return error.code?.startsWith('beta_') ? betaTools.sendError(res, error) : betaChatbot.sendError(req, res, error);
  }
});

adminRouter.use(authenticate, requireRole(['admin']), available);
adminRouter.get('/campaigns', wrap(async (_req, res) => {
  const { rows } = await db.readQuery(
    'SELECT id,name,capacity,applications_open,approvals_open,activation_open,invite_required FROM beta_campaigns ORDER BY created_at DESC',
  );
  res.set('Cache-Control', 'no-store');
  res.json({
    campaigns: rows,
    activation_configured: activation.legacyConfigured(),
    mail_enabled: process.env.PRIVATE_BETA_MAIL_ENABLED === 'true',
    account_onboarding_configured: earlyAccess.configured(),
    ...(earlyAccessTrial.configured() ? { account_trial_campaign: earlyAccessTrial.campaignId() } : {}),
  });
}));
adminRouter.post('/campaigns', wrap(async (req, res) => {
  res.status(201).json({ id: await invitations.configure(req.user.id, null, req.body) });
}));
adminRouter.patch('/campaigns/:id', wrap(async (req, res) => {
  res.json({ id: await invitations.configure(req.user.id, id(req.params.id), req.body) });
}));
adminRouter.get('/applications', wrap(async (req, res) => {
  const offset = Number(req.query.offset || 0);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) {
    return res.status(400).json({ code: 'beta_invalid_input' });
  }
  const result = await db.readQuery(`SELECT a.id,a.campaign_id,a.name,a.email,a.education_level,a.intended_use,a.lang,a.status,a.created_at,
    i.id AS invitation_id,i.expires_at,i.revoked_at,i.consumed_at,m.status AS delivery_status,
    CASE WHEN a.account_user_id IS NOT NULL THEN 'activated'
      WHEN a.onboarding_hash IS NOT NULL AND a.onboarding_expires_at > clock_timestamp() THEN 'authorized'
      WHEN a.onboarding_hash IS NOT NULL THEN 'expired' ELSE 'none' END AS account_status,
    a.onboarding_expires_at,
    CASE WHEN a.account_user_id IS NOT NULL AND p.id IS NOT NULL THEN
      CASE WHEN p.revoked_at IS NOT NULL THEN 'revoked' WHEN p.expires_at<=clock_timestamp() THEN 'expired' ELSE 'enrolled' END
    END AS trial_status,
    (a.decision_reserved AND i.id IS NULL AND a.status='approved') AS can_authorize_account
    FROM beta_applications a
    LEFT JOIN LATERAL (SELECT * FROM beta_invitations WHERE application_id=a.id ORDER BY issued_at DESC LIMIT 1) i ON true
    LEFT JOIN beta_invitation_mail m ON m.invitation_id=i.id
    LEFT JOIN beta_participants p ON p.application_id=a.id AND p.app_user_id=a.account_user_id
    WHERE a.campaign_id=$1 ORDER BY a.created_at DESC,a.id LIMIT 50 OFFSET $2`, [id(req.query.campaign_id), offset]);
  res.set('Cache-Control', 'no-store');
  res.json({ applications: result.rows, offset });
}));
for (const action of ['approve', 'reject', 'resend']) {
  adminRouter.post('/applications/:id/' + action, wrap(async (req, res) => {
    res.json({ invitation_id: await invitations.review(req.user.id, id(req.params.id), action, req.body?.reason) });
  }));
}
adminRouter.post('/applications/:id/authorize-account', ajax, wrap(async (req, res) => {
  res.status(201).json(await earlyAccess.authorize(req.user.id, id(req.params.id), req.body?.reason, req.body?.previous_expiry));
}));
adminRouter.post('/applications/:id/enroll-account-trial', ajax, wrap(async (req, res) => {
  res.json({ participant_id: await earlyAccessTrial.enroll(req.user.id, id(req.params.id), req.body?.reason) });
}));
adminRouter.post('/invitations/:id/send', wrap(async (req, res) => {
  await invitations.deliver(req.user.id, id(req.params.id));
  res.json({ sent: true });
}));

module.exports = { publicRouter, adminRouter };
