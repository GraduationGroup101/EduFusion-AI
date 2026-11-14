const db = require('../db');
const ledger = require('./store');
const admission = require('./lectureAdmission');
const { material, digest, fail } = require('./lectureSource');
const { lectureToolsEnabled } = require('./access');
const tools = require('../lectureTools');
const appStore = require('../db/appStore');
const { ownerKey } = require('../lib/owner');
const features = ['lecture_message', 'lecture_quiz'];
const session = source => 'lecture:' + source.jobId;
const pending = operation => ({ status: 202, body: { code: 'beta_operation_pending', operation_id: operation.id } });

async function history(req, source = null) {
  source ||= await material(req, req.lectureJobId);
  return (await appStore.getHistory(req.user, session(source))).filter(message =>
    message.beta_source_operation_id === source.id && message.beta_source_digest === source.sourceDigest);
}
async function quizzes(req, source = null) {
  source ||= await material(req, req.lectureJobId);
  return (await db.readQuery(`SELECT q.id,q.language,q.questions,q.created_at FROM edufusion_lecture_quizzes q
    JOIN beta_operations o ON o.id=q.id AND o.participant_id=$1 AND o.source_operation_id=$2
    JOIN beta_operation_results r ON r.operation_id=o.id AND r.participant_id=o.participant_id
    WHERE o.feature='lecture_quiz' AND o.status='committed' AND r.http_status=201
      AND r.context->>'source_digest'=$3 AND q.owner_key=$4 AND q.job_id=$5 ORDER BY q.created_at DESC`,
  [req.betaParticipant.id, source.id, source.sourceDigest, ownerKey(req.user), source.jobId])).rows;
}
async function readResult(req, operationId) {
  const row = (await db.readQuery(`SELECT o.*,r.http_status,r.body,r.context FROM beta_operations o
    LEFT JOIN beta_operation_results r ON r.operation_id=o.id AND r.participant_id=o.participant_id
    WHERE o.participant_id=$1 AND o.id=$2`, [req.betaParticipant.id, operationId])).rows[0];
  if (!row || !features.includes(row.feature)) fail('beta_operation_not_found');
  if (!row.body) return row.status === 'released'
    ? { status: 409, body: { code: 'beta_operation_released', operation_id: row.id } } : pending(row);
  if (row.http_status >= 400) return { status: row.http_status, body: row.body };
  const source = await material(req, 'beta-' + row.source_operation_id);
  if (source.sourceDigest !== row.context.source_digest) fail('beta_source_changed');
  // A receipt cannot resurrect a deleted conversation or bypass source ownership.
  const exists = row.feature === 'lecture_message'
    ? (await history(req, source)).some(message => message.role === 'assistant' && message.beta_operation_id === row.id)
    : (await quizzes(req, source)).some(quiz => quiz.id === row.id);
  if (!exists) {await require('./operator/holds').incident('operation',operationId,'artifact_unavailable');fail('beta_result_unavailable');}
  return { status: row.http_status, body: row.body };
}
function reply(value) {
  if (typeof value?.answer !== 'string' || !value.answer.trim() || value.answer.length > 6000
      || !Array.isArray(value.sources) || value.sources.length > 4
      || value.sources.some(source => typeof source !== 'string' || source.length > 400)
      || value.covered !== undefined && typeof value.covered !== 'boolean') fail('beta_invalid_provider_output');
  return { answer: value.answer, sources: value.sources,
    ...(typeof value.covered === 'boolean' ? { covered: value.covered } : {}) };
}
function questions(value, wanted) {
  if (!Array.isArray(value) || value.length !== wanted.mcq + wanted.tf + wanted.essay) fail('beta_invalid_provider_output');
  const parsed = tools.quiz.safeParse({ questions: value.map(({ id: _id, ...question }) => question) });
  if (!parsed.success) fail('beta_invalid_provider_output');
  for (const type of ['mcq', 'tf', 'essay']) {
    if (parsed.data.questions.filter(question => question.type === type).length !== wanted[type]) fail('beta_invalid_provider_output');
  }
  for (const question of parsed.data.questions) {
    if (question.type === 'essay' ? question.choices.length || question.answer_index !== null || !question.answer.trim()
      : question.choices.length !== (question.type === 'mcq' ? 4 : 2) || question.answer_index === null
        || question.answer_index >= question.choices.length) fail('beta_invalid_provider_output');
  }
  return tools.validateQuiz(parsed.data, wanted).questions;
}
async function execute(req, feature, input) {
  if (!lectureToolsEnabled()) fail('beta_launch_pending');
  const source = await material(req, req.lectureJobId);
  const questionCount = feature === 'lecture_quiz' ? input.wanted.mcq + input.wanted.tf + input.wanted.essay : undefined;
  if (questionCount !== undefined && (questionCount < 1 || questionCount > 10)) fail('beta_invalid_question_count');
  if (req.user.early_access_trial) {
    if (!require('../lib/chatbotIdentity').enabled()) fail('beta_launch_pending');
    const boundary = require('./spend/contracts').boundaries[feature];
    const pricing = await require('./spend').profile({query:db.readQuery}, boundary);
    await require('./spend/producer').assertReady(boundary, pricing, req.user);
  }
  const { operation } = await ledger.reserve({ participantId: req.betaParticipant.id, feature,
    key: req.get('Idempotency-Key'), sourceOperationId: source.id, questionCount,
    requestHash: digest(JSON.stringify([feature, source.id, source.sourceDigest, input])) });
  if (operation.status !== 'reserved') return readResult(req, operation.id);
  let dispatched;
  try { dispatched = await ledger.transition({ participantId: req.betaParticipant.id, operationId: operation.id, action: 'dispatch' }); }
  catch (error) {
    if (error.code === 'beta_operation_conflict') return readResult(req, operation.id);
    throw error;
  }
  if (!dispatched.changed) return readResult(req, operation.id);
  let work;
  try {
    const call = { title: source.title, transcript: source.transcript, ...input,
      ...(feature === 'lecture_message' ? { history: await history(req, source) } : {}) };
    work = admission.issue(req, operation, source, call);
    if (!tools.enabled()) fail('beta_provider_configuration');
    const value = feature === 'lecture_message' ? reply(await tools.answer({ ...call, request: work }))
      : questions(await tools.generateQuestions({ ...call, request: work }), input.wanted);
    const body = feature === 'lecture_message' ? { ...value, session_id: session(source) }
      : { quiz: { id: operation.id, language: input.language, questions: value, created_at: new Date(operation.created_at).toISOString() } };
    const receipt = { status: feature === 'lecture_message' ? 200 : 201, body,
      context: { source_operation_id: source.id, source_digest: source.sourceDigest, job_id: source.jobId } };
    await ledger.transition({ participantId: req.betaParticipant.id, operationId: operation.id, action: 'commit', receipt,
      persist: async client => {
        const current = await material(req, source.jobId, client);
        if (current.sourceDigest !== source.sourceDigest) fail('beta_source_changed');
        if (feature === 'lecture_message') await appStore.appendExchangeInTransaction(client, req.user, session(source), input.question, value,
          { persistent: true, betaMetadata: { beta_operation_id: operation.id, beta_source_operation_id: source.id, beta_source_digest: source.sourceDigest } });
        else await client.query(`INSERT INTO edufusion_lecture_quizzes(id,owner_key,job_id,language,questions,created_at)
          VALUES ($1,$2,$3,$4,$5::jsonb,$6)`, [operation.id, ownerKey(req.user), source.jobId, input.language,
          JSON.stringify(value), body.quiz.created_at]);
      } });
  } catch (error) {
    await require('./operator/holds').incident('operation',operation.id,'provider_failure');
    // Only a boundary that has not sent paid work proves a safe release. A
    // timeout, invalid output or failed persistence after send stays fenced.
    const noWork = !admission.sent(work) || error.betaConfirmedNoWork;
    try {
      await ledger.transition({ participantId: req.betaParticipant.id, operationId: operation.id,
        action: noWork ? 'releaseConfirmedFailure' : 'uncertain',
        ...(noWork ? { receipt: { status: 503, body: { code: 'beta_provider_unavailable', operation_id: operation.id, retryable: false } } } : {}) });
    } catch { /* A committed receipt or dispatched fence survives lost acknowledgements. */ }
  }
  return readResult(req, operation.id);
}
const send = (res, result) => !res.destroyed && !res.headersSent && res.status(result.status).json(result.body);
function sendError(res, error) {
  const status = { beta_source_required: 404, beta_source_changed: 409, beta_result_unavailable: 410,
    beta_provider_admission_required: 403, beta_study_not_ready: 409, beta_study_binding_conflict: 409,
    beta_study_worker_fenced: 409, beta_study_result_unavailable: 503 }[error.code];
  if (status) return res.status(status).json({ code: error.code, error: 'Lecture access could not be verified' });
  return require('./questionGenerator').sendError(res, error);
}
module.exports = { execute, readResult, history, quizzes, features, send, sendError };
