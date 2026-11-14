const { createHash } = require('node:crypto');
const db = require('../db');
const store = require('./store');
const { questionGeneratorEnabled } = require('./access');
const spend = require('./spend');
const producer = require('./spend/producer');

function fail(code) { throw Object.assign(new Error(code), { code }); }
async function readResult(participantId, operationId) {
  const result = await db.readQuery(
    `SELECT o.status, r.http_status, r.body FROM beta_operations o
     LEFT JOIN beta_operation_results r ON r.participant_id=o.participant_id AND r.operation_id=o.id
     WHERE o.participant_id=$1 AND o.id=$2 AND o.feature='document_generation'`, [participantId, operationId],
  );
  const operation = result.rows[0];
  if (!operation) fail('beta_operation_not_found');
  if (['committed','released'].includes(operation.status) && operation.body) {
    return { status: operation.http_status, body: operation.body };
  }
  return { status: operation.status === 'released' ? 409 : 202, body: {
    code: operation.status === 'released' ? 'beta_operation_released' : 'beta_operation_pending',
    operation_id: operationId, status: operation.status,
  } };
}

async function requestHash(form) {
  const file = form.get('file');
  const fileHash = createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex');
  // Include every provider-relevant field, in a fixed order. Do not persist
  // the uploaded document or rely on a hash supplied by the browser.
  const fields = ['num_mcq', 'num_tf', 'num_essay', 'difficulty', 'language'].map(name => form.get(name));
  return createHash('sha256').update(JSON.stringify([fileHash, file.name, file.type, ...fields])).digest('hex');
}

async function generate(req, form, runProvider) {
  if (!questionGeneratorEnabled()) fail('beta_launch_pending');
  const questionCount = ['num_mcq', 'num_tf', 'num_essay'].reduce((sum, field) => sum + Number(form.get(field)), 0);
  if (questionCount < 1 || questionCount > 10) fail('beta_invalid_question_count');
  const participantId = req.betaParticipant.id;
  const payloadDigest = await requestHash(form);
  if (req.user.early_access_trial) {
    const pricing = await spend.profile({query: db.readQuery}, 'question_generator');
    await producer.assertReady('question_generator', pricing, req.user);
  }
  const { operation } = await store.reserve({
    participantId, feature: 'document_generation', key: req.get('Idempotency-Key'),
    requestHash: payloadDigest, questionCount,
  });
  if (operation.status !== 'reserved') return readResult(participantId, operation.id);
  if (!questionGeneratorEnabled()) fail('beta_launch_pending');
  let dispatch;
  try {
    dispatch = await store.transition({ participantId, operationId: operation.id, action: 'dispatch' });
  } catch (error) {
    if (error.code === 'beta_operation_conflict') return readResult(participantId, operation.id);
    throw error;
  }
  if (!dispatch.changed) return readResult(participantId, operation.id);
  if (!questionGeneratorEnabled()) {
    // No provider call was made by the durable dispatch winner.
    await store.transition({ participantId, operationId: operation.id, action: 'releaseConfirmedFailure' });
    fail('beta_launch_pending');
  }
  try {
    const grant = await spend.take(participantId, operation.id, req.user.early_access_trial
      ? producer.dispatch(participantId, payloadDigest) : {});
    const receipt = await runProvider(req.user.early_access_trial ? grant : null);
    await store.transition({ participantId, operationId: operation.id, action: 'commit', receipt });
    return receipt;
  } catch {
    await require('./operator/holds').incident('operation',operation.id,'provider_failure');
    // Includes timeouts, invalid output and a lost settlement acknowledgement.
    // Never automatically dispatch again or refund an unknown provider outcome.
    try { await store.transition({ participantId, operationId: operation.id, action: 'uncertain' }); }
    catch { /* A committed receipt may already exist; recover it below. */ }
    return readResult(participantId, operation.id);
  }
}

function sendError(res, error) {
  const publicCode=require('./client').errorCode(error);
  if(['beta_budget_exhausted','beta_financially_blocked'].includes(publicCode))return res.status(403).json({code:publicCode,retryable:false,error:'New AI work is unavailable. Existing quota and saved results are preserved.'});
  const statuses = {
    beta_operator_held:403,
    beta_launch_pending: 403, beta_disabled: 403, beta_work_paused: 403,
    beta_trial_expired: 403, beta_revoked: 403, beta_invalid_operation: 400,
    beta_invalid_question_count: 400, beta_idempotency_conflict: 409,
    beta_operation_conflict: 409, beta_operation_not_found: 404, beta_quota_exhausted: 429,
  };
  const status = statuses[error.code] || 503;
  return res.status(status).json({ code: status < 500 ? error.code : 'beta_unavailable',
    error: 'Beta generation could not be completed' });
}

module.exports = { generate, readResult, sendError, requestHash };
