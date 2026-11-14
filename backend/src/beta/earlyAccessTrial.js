const { randomUUID } = require('node:crypto');
const db = require('../db');
const invitations = require('./invitations');
const onboarding = require('./earlyAccess');
const activation = require('./spend/activation');
const { policy, TRIAL_SECONDS } = require('./policy');

const campaignId = () => process.env.PRIVATE_BETA_ACCOUNT_TRIAL_CAMPAIGN_ID;
const enabled = () => process.env.PRIVATE_BETA_ACCOUNT_TRIAL_ENABLED === 'true'
  && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(campaignId() || '');
const configured = () => enabled() && onboarding.configured() && activation.configured({ accountTrial: true })
  && process.env.PRIVATE_BETA_MAIL_ENABLED !== 'true';
const allowsBoundary = boundary => configured() && activation.boundaries().includes(boundary);

// Bind the original PR #90 account and its verified identity to the participant.
// Keep expired/revoked participants identifiable for owned receipts and quotas.
async function participantFor(ownerId, client) {
  if (!enabled()) return null;
  const query = client ? client.query.bind(client) : db.readQuery;
  const { rows } = await query(`SELECT p.id, p.campaign_id, p.expires_at, p.revoked_at
    FROM beta_participants p JOIN beta_applications a ON a.id=p.application_id
    JOIN auth_identities i ON i.app_user_id=p.app_user_id AND i.provider='google'
      AND i.provider_subject=p.google_subject AND i.email_verified AND i.email=a.email
    WHERE p.app_user_id=$1 AND a.account_user_id=p.app_user_id AND a.campaign_id=p.campaign_id
      AND p.campaign_id=$2 AND a.status='active' AND a.decision_reserved AND a.onboarding_authorized_by IS NOT NULL`, [ownerId, campaignId()]);
  return rows[0] || null;
}

async function enrollVerified(ownerId, profile) {
  if (!configured()) return null;
  return db.transaction(async client => {
    const { rows } = await client.query(`SELECT id FROM beta_applications
      WHERE account_user_id=$1 AND campaign_id=$2 AND email=$3`, [ownerId, campaignId(), profile.email]);
    if (!rows[0]) return null;
    const { config, row } = await invitations.lockApplication(client, rows[0].id);
    if (config.id !== campaignId() || !config.approvals_open || row.status !== 'active' || !row.decision_reserved
      || !row.onboarding_authorized_by || String(row.account_user_id) !== String(ownerId) || row.email !== profile.email) return null;
    const owner = (await client.query(`SELECT u.id, i.provider_subject FROM app_users u
      JOIN auth_identities i ON i.app_user_id=u.id AND i.provider='google' AND i.email_verified
      WHERE u.id=$1 AND u.role='learner' AND u.early_access_only AND NOT u.is_active AND i.email=$2 AND i.provider_subject=$3`,
    [ownerId, profile.email, profile.subject])).rows[0];
    if (!owner) return null;
    const existing = (await client.query(`SELECT id,application_id,app_user_id,campaign_id,google_subject
      FROM beta_participants WHERE application_id=$1 OR app_user_id=$2 OR google_subject=$3`,
    [row.id, owner.id, owner.provider_subject])).rows;
    if (existing.length) {
      if (existing.length === 1 && existing[0].application_id === row.id && String(existing[0].app_user_id) === String(owner.id)
        && existing[0].campaign_id === config.id && existing[0].google_subject === owner.provider_subject) return existing[0].id;
      return null;
    }
    if (await invitations.occupied(client, config.id, row.id) >= config.capacity) return null;
    if ((await client.query('SELECT 1 FROM beta_invitations WHERE application_id=$1 LIMIT 1', [row.id])).rowCount) return null;
    try {
      if (allowsBoundary('question_generator')) {
        const spend = require('./spend');
        const producer = require('./spend/producer');
        const user = { id:owner.id,role:'learner' };
        for (const boundary of ['question_generator','scribe_video']) {
          await producer.assertReady(boundary, await spend.profile(client,boundary), user);
        }
      }
      await activation.assertActivation(client, config.id, { accountTrial: { application: row.id, owner: String(owner.id) } });
    } catch {
      // An unavailable spending gate leaves the verified account at account-only scope.
      return null;
    }
    const participant = randomUUID();
    await client.query(`INSERT INTO beta_participants(id,campaign_id,app_user_id,application_id,google_subject,activated_at,expires_at)
      VALUES ($1,$2,$3,$4,$5,statement_timestamp(),statement_timestamp()+($6 * interval '1 second'))`,
    [participant, config.id, owner.id, row.id, owner.provider_subject, TRIAL_SECONDS]);
    for (const [feature, allowance] of Object.entries(policy)) {
      await client.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)',
        [participant, feature, allowance.units]);
    }
    await invitations.audit(client, row.onboarding_authorized_by, config.id, row.id, 'activate_account_trial',
      'Verified Google sign-in enrolled the previously authorized Early Access account');
    return participant;
  });
}

// These routes always go through the existing participant-owned adapters.
const lecture = '/api/lecture-scribe/jobs/beta-[a-f0-9-]{36}';
const oral = '/api/oral-exam/sessions/[a-f0-9-]{36}';
const study = '/api/lecture-study';
const id = '[a-f0-9-]{36}';
const lectureRead = new RegExp(`^(?:/api/lecture-scribe/jobs|${lecture}(?:/transcript|/quizzes)?)$`);
const lectureQuiz = new RegExp(`^${lecture}/quizzes$`);
const lectureChat = new RegExp(`^${lecture}/chat$`);
const studyRead = new RegExp(`^${study}/(?:status|lectures(?:/${id}(?:/(?:transcript|messages|quizzes|attempts|recommendations))?)?|(?:jobs|quizzes)/${id})$`);
const studyRecovery = new RegExp(`^${study}/(?:quizzes/${id}/attempts|jobs/${id}/retry)$`);
const studyDelete = new RegExp(`^${study}/lectures/${id}(?:/messages)?$`);
const studyWrite = new RegExp(`^${study}/lectures/${id}/(messages|quizzes)$`);
const visual = '/api/lecture-scribe/visual';
const visualRecovery = new RegExp(`^${visual}/requests/[a-f0-9]{32}/(?:cancel|retry)$`);
const visualRead = new RegExp(`^${visual}/(?:status|requests|reader|front/.+|visual-notes/(?:health|jobs/[a-f0-9]{32}(?:/notes|/assets/[A-Za-z0-9_.-]{1,120}|/(?:export|notes)\\.pdf)?))$`);
const oralRead = new RegExp(`^(?:/api/oral-exam/(?:sessions|status|materials)|${oral})$`);
const oralWrite = new RegExp(`^${oral}/(?:start|end|evaluation)$`);
const history = /^\/api\/chatbot\/history\/[A-Za-z0-9_-]{1,100}$/;
const documents = '/api/chatbot/documents';
const document = new RegExp(`^${documents}/${id}$`);
const documentRead = new RegExp(`^${documents}(?:/${id}/content)?$`);
const importDocument = new RegExp(`^${documents}/from-lecture/beta-${id}$`);
function allowsRequest(req) {
  const path = req.originalUrl.split('?')[0].replace(/\/$/, '');
  if (req.method === 'DELETE') return studyDelete.test(path) || history.test(path)
    || (!require('./spend/pilot').enabled() && (document.test(path) || lectureChat.test(path)));
  if (req.method === 'POST') return path === '/api/auth/logout' || path === '/api/chatbot/chat'
    || (allowsBoundary('document_ingest') && (path === documents || importDocument.test(path)))
    || (allowsBoundary('lecture_chat') && lectureChat.test(path))
    || (allowsBoundary('question_generator') && path === '/api/question-generator/generate')
    || (allowsBoundary('scribe_video') && path === '/api/lecture-scribe/jobs')
    || (allowsBoundary('visual_video') && path === visual+'/requests') || path === visual+'/open' || visualRecovery.test(path)
    || (allowsBoundary('lecture_quiz') && lectureQuiz.test(path))
    || path === '/api/oral-exam/materials/extract'
    || (allowsBoundary('study_prepare') && [study+'/import',study+'/lectures'].includes(path))
    || (studyWrite.test(path) && allowsBoundary(path.endsWith('/messages')?'study_chat':'study_quiz')) || studyRecovery.test(path)
    || (oralWrite.test(path) && path.endsWith('/end'))
    || (allowsBoundary('oral_session') && (path === '/api/oral-exam/sessions' || oralWrite.test(path)));
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  return ['/api/auth/me', '/api/beta/me', '/api/beta/client/operations'].includes(path)
    || /^\/api\/beta\/operations\/[a-f0-9-]{36}$/.test(path)
    || /^\/api\/beta\/client\/requests\/[A-Za-z0-9_-]{8,100}$/.test(path)
    || history.test(path) || (!require('./spend/pilot').enabled() && (documentRead.test(path) || lectureChat.test(path)))
    || lectureRead.test(path) || oralRead.test(path) || studyRead.test(path) || visualRead.test(path);
}

module.exports = { campaignId, enabled, configured, participantFor, enrollVerified, allowsRequest, allowsBoundary };
