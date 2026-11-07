const { findParticipant } = require('./store');

// Phase 2 has no inference launch path. This guard deliberately has no
// environment override. Phase 3 must replace it with reviewed quota admission.
async function assertBetaLaunchReady(user) {
  if (await findParticipant(user)) {
    throw Object.assign(new Error('Beta AI access is awaiting launch'), {
      statusCode: 403, code: 'beta_launch_pending',
    });
  }
}

function isAIWrite(req) {
  return ['POST', 'PUT', 'PATCH'].includes(req.method)
    && /^\/api\/(chatbot|lecture-scribe|lecture-study|oral-exam|question-generator)(\/|\?|$)/i.test(req.originalUrl);
}

module.exports = { assertBetaLaunchReady, isAIWrite };
