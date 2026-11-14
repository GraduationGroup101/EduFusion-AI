const { findParticipant } = require('./store');
const { enabled } = require('./policy');

function questionGeneratorEnabled() {
  return enabled() && process.env.PRIVATE_BETA_AI_ENABLED === 'true'
    && process.env.PRIVATE_BETA_QUESTION_GENERATOR_ENABLED === 'true';
}
function chatbotEnabled() {
  return enabled() && process.env.PRIVATE_BETA_AI_ENABLED === 'true'
    && process.env.PRIVATE_BETA_CHATBOT_ENABLED === 'true';
}
function videoEnabled() {
  return enabled() && process.env.PRIVATE_BETA_AI_ENABLED === 'true'
    && process.env.PRIVATE_BETA_VIDEO_ENABLED === 'true'
    && process.env.PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED === 'true';
}
function lectureToolsEnabled() {
  return enabled() && process.env.PRIVATE_BETA_AI_ENABLED === 'true'
    && process.env.PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED === 'true'
    && process.env.PRIVATE_BETA_LECTURE_TOOLS_ENABLED === 'true';
}

function studyEnabled() {
  return enabled() && process.env.PRIVATE_BETA_AI_ENABLED === 'true'
    && process.env.PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED === 'true'
    && process.env.PRIVATE_BETA_STUDY_ENABLED === 'true';
}

// Keep scoped trial sessions on the same participant-owned adapters as other
// metered learners. Ordinary accounts retain their established authorization.
async function assertBetaLaunchReady(user, req) {
  const participant = await findParticipant(user);
  if (user?.early_access_trial) {
    const trial = require('./earlyAccessTrial');
    const path = req?.originalUrl?.split('?')[0].replace(/\/$/, '');
    if (participant && ((req?.method === 'POST' && trial.allowsRequest(req)
      && (path !== '/api/chatbot/chat' || trial.allowsBoundary((req.body?.mode ?? 'general') === 'general' ? 'general_chat' : 'document_chat')))
      || (req?.method === 'WS' && path === '/api/oral-exam/realtime' && trial.allowsBoundary('oral_session')))) return participant;
    throw Object.assign(new Error('Beta AI access is awaiting launch'), { statusCode: 403, code: 'beta_launch_pending' });
  }
  if (participant) {
    if(require('./spend/pilot').enabled() && (isAIWrite(req) || req?.method==='WS')
      && !(req.method==='POST' && /^\/api\/chatbot\/chat\/?(?:\?.*)?$/.test(req.originalUrl)
        && (req.body.mode ?? 'general')==='general')) {
      throw Object.assign(new Error('beta_launch_pending'),{code:'beta_launch_pending'});
    }
    if(req?.method==='POST'&&/^\/api\/oral-exam\/sessions\/[a-f0-9-]{36}\/(end|evaluation)\/?(?:\?.*)?$/i.test(req.originalUrl))return participant;
    if (require('./oral').enabled() && ((req?.method==='WS'&&req.originalUrl==='/api/oral-exam/realtime') ||
      req?.method==='POST'&&/^\/api\/oral-exam\/sessions(?:\/[a-f0-9-]{36}\/(start|end|evaluation))?\/?(?:\?.*)?$/i.test(req.originalUrl))) return participant;
    // Grading a saved quiz is deterministic, including after trial expiry.
    if (req?.method === 'POST' && /^\/api\/lecture-study\/quizzes\/[a-f0-9-]{36}\/attempts\/?(?:\?.*)?$/i.test(req.originalUrl)) return participant;
    if (studyEnabled() && req?.method === 'POST' && /^\/api\/lecture-study\/(lectures|import|lectures\/[a-f0-9-]{36}\/(messages|quizzes)|jobs\/[a-f0-9-]{36}\/retry)\/?(?:\?.*)?$/i.test(req.originalUrl)) return participant;
    if (questionGeneratorEnabled() && req?.method === 'POST'
        && /^\/api\/question-generator\/generate\/?(?:\?.*)?$/i.test(req.originalUrl)) return participant;
    if (chatbotEnabled() && req?.method === 'POST'
        && /^\/api\/chatbot\/(chat|documents(?:\/from-lecture\/[a-zA-Z0-9_-]{1,100})?)\/?(?:\?.*)?$/i.test(req.originalUrl)) return participant;
    if (videoEnabled() && req?.method === 'POST'
        && /^\/api\/lecture-scribe\/(jobs|visual\/(requests(?:\/[a-f0-9]{32}\/retry)?|open))\/?(?:\?.*)?$/i.test(req.originalUrl)) return participant;
    if (lectureToolsEnabled() && req?.method === 'POST'
        && /^\/api\/lecture-scribe\/jobs\/beta-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\/(chat|quizzes)\/?(?:\?.*)?$/i.test(req.originalUrl)) return participant;
    throw Object.assign(new Error('Beta AI access is awaiting launch'), {
      statusCode: 403, code: 'beta_launch_pending',
    });
  }
  return null;
}

function isAIWrite(req) {
  return ['POST', 'PUT', 'PATCH'].includes(req.method)
    && /^\/api\/(chatbot|lecture-scribe|lecture-study|oral-exam|question-generator)(\/|\?|$)/i.test(req.originalUrl);
}

module.exports = { assertBetaLaunchReady, isAIWrite, questionGeneratorEnabled, chatbotEnabled, videoEnabled, lectureToolsEnabled, studyEnabled };
