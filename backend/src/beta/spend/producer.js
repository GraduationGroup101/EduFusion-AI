const { requestUpstream, readJson } = require('../../lib/upstream');
const { providerHeaders } = require('../../lib/providerAuth');
const { LECTURESCRIBE_BASE, gatewayHeaders } = require('../../lib/lectureScribe');
const { fingerprint } = require('../../lectureStudy/validation');
const fail = () => { throw Object.assign(new Error('beta_spend_producer_unverified'), { code:'beta_spend_producer_unverified' }); };
const quizBase = () => (process.env.QUESTION_GENERATOR_API_URL || '').replace(/\/+$/, '');
const quizPath = '/internal/beta/generate';
const videoPath = '/internal/beta/video/trial/operations';
const chatbotBoundaries = ['document_ingest','document_chat','lecture_chat'];
const isChatbotBoundary = boundary => chatbotBoundaries.includes(boundary)
  || boundary === 'general_chat' && require('./postgres').enabled();
const paths = Object.freeze({question_generator:quizPath,lecture_quiz:quizPath+'/lecture',
  scribe_video:videoPath,visual_video:videoPath+'/visual'});
const available = async (boundary, pricing, user) => {
  try { await assertReady(boundary, pricing, user); return true; }
  catch (error) { if (error.code === 'beta_spend_producer_unverified') return false; throw error; }
};

// Old producer images can still serve ordinary learners. Trial writes use a
// separate path whose contract requires independent consumption before work.
async function assertReady(boundary, pricing, user) {
  const revision = pricing.profile?.producer_revision;
  const database = require('./postgres').enabled();
  const matches = readiness => readiness?.boundary === boundary && readiness.revision === revision
    && readiness.profile_id === pricing.id && (database
      ? readiness.protocol === 2 && readiness.database_consume === true
      : readiness.protocol === 1 && readiness.witness_consume === true);
  if (!/^[a-f0-9]{40}$/.test(revision || '')) fail();
  try {
    if (isChatbotBoundary(boundary)) {
      const readiness = await require('../../lib/chatbotIdentity').trialReady(user,boundary);
      if (!matches(readiness)) fail();
      return;
    }
    const quiz = ['question_generator','lecture_quiz'].includes(boundary);
    const path = paths[boundary];
    if (!path) fail();
    const url = new URL((quiz ? quizBase() : LECTURESCRIBE_BASE) + path + '/ready');
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash
      || url.pathname !== path + '/ready') fail();
    const headers = quiz ? providerHeaders('quiz',user) : gatewayHeaders(user);
    const response = await requestUpstream(null,url.href,{headers,redirect:'error'},{timeoutMs:3000,maxBytes:4096});
    if (!response.ok) fail();
    const readiness = await readJson(response);
    if (!matches(readiness)) fail();
  } catch { fail(); }
}

function dispatch(participant, payloadDigest) {
  return {producerPermit:true,context:{subject:fingerprint(participant),payload_digest:payloadDigest}};
}

function header(permit) {
  return { 'X-EduFusion-Financial-Permit': Buffer.from(JSON.stringify(permit)).toString('base64url') };
}

module.exports = { assertReady, available, dispatch, header, quizPath, paths, chatbotBoundaries, isChatbotBoundary };
