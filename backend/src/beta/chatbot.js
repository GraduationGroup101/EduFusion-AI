const { createHash } = require('node:crypto');
const db = require('../db');
const store = require('./store');
const identity = require('../lib/chatbotIdentity');
const { chatbotEnabled } = require('./access');
const { failure, normalize } = require('../lib/chatbotErrors');
const generator = require('./questionGenerator');

const features = ['general_message', 'document_message', 'document_ingest'];
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const detached = (req, operationId) => ({ user: req.user, betaParticipant:req.betaParticipant, chatbotRequestId: operationId,
  chatbotDeadline: Date.now() + 75000 });
const send = (res, result) => {
  if (!res.destroyed && !res.headersSent) return res.status(result.status).json(result.body);
};
const fail = code => { throw Object.assign(new Error(code), { code }); };
const turnHash = turn => hash([turn.question, turn.answer, turn.sources, turn.mode, turn.created_at]);

// The service's safe_history checks transitive source lineage. Checking only
// the response's immediate source IDs would miss revoked conversational context.
async function authorizeReceipt(req, receipt, reader=identity.request) {
  const context = receipt.context;
  const probe = detached(req);
  if (context.kind === 'chat') {
    const data = await reader(probe, '/api/conversations/' + context.conversation);
    if (!Array.isArray(data?.turns) || !data.turns.some(turn =>
      turnHash(turn) === context.turn)) throw failure('source_changed');
  } else if (context.kind === 'document') {
    const data = await reader(probe, '/api/documents/' + context.document);
    if (data?.id !== context.document) throw failure('source_changed');
  } else if (context.kind !== 'no_source') throw failure('source_changed');
}

async function readResult(req, operationId) {
  const result = await db.readQuery(`SELECT o.status,o.feature,r.http_status,r.body,r.context
    FROM beta_operations o LEFT JOIN beta_operation_results r
    ON r.operation_id=o.id AND r.participant_id=o.participant_id
    WHERE o.participant_id=$1 AND o.id=$2`, [req.betaParticipant.id, operationId]);
  const operation = result.rows[0];
  if (!operation || !features.includes(operation.feature)) fail('beta_operation_not_found');
  if (operation.body && ['committed', 'released'].includes(operation.status)) {
    if (operation.status === 'committed' && operation.http_status < 400) {
      try{await authorizeReceipt(req,operation);}catch(error){await require('./operator/holds').incident('operation',operationId,'artifact_unavailable');throw error;}
    }
    return { status: operation.http_status, body: operation.body };
  }
  return { status: operation.status === 'released' ? 409 : 202, body: {
    code: operation.status === 'released' ? 'beta_operation_released' : 'beta_operation_pending',
    operation_id: operationId, status: operation.status,
  } };
}

async function execute(req, { feature, payload, run, providerPayload }) {
  if (!chatbotEnabled()) fail('beta_launch_pending');
  if (!identity.enabled()) throw failure('chatbot_configuration_error');
  const participantId = req.betaParticipant.id;
  const boundary = require('./spend/contracts').boundaries[feature];
  if (req.user.early_access_trial && (boundary !== 'general_chat' || require('./spend/postgres').enabled())) {
    const spend = require('./spend');
    await require('./spend/producer').assertReady(boundary, await spend.profile({query:db.readQuery}, boundary), req.user);
  }
  const { operation } = await store.reserve({ participantId, feature,
    key: req.get('Idempotency-Key'), requestHash: hash(payload) });
  req.betaOperationId = operation.id;
  if (operation.status !== 'reserved') return readResult(req, operation.id);
  if (!chatbotEnabled()) fail('beta_launch_pending');
  let dispatch;
  try { dispatch = await store.transition({ participantId, operationId: operation.id, action: 'dispatch' }); }
  catch (error) {
    if (error.code === 'beta_operation_conflict') return readResult(req, operation.id);
    throw error;
  }
  if (!dispatch.changed) return readResult(req, operation.id);
  if (!chatbotEnabled()) {
    await store.transition({ participantId, operationId: operation.id, action: 'releaseConfirmedFailure',
      receipt: { status: 403, body: { code: 'beta_launch_pending', operation_id: operation.id } } });
    fail('beta_launch_pending');
  }
  let receipt;
  try {
    const pilot=require('./spend/pilot').enabled() || req.user.early_access_trial;
    const work=detached(req,operation.id);
    const permit=await require('./spend').take(participantId, operation.id, pilot ? {
      producerPermit:true,context:{subject:identity.claims(req.user).sub,
        payload_digest:require('../lectureStudy/validation').fingerprint(providerPayload)},
    }:{});
    if(pilot)work.betaFinancialPermit=permit;
    receipt = await run(work);
  } catch (error) {
    await require('./operator/holds').incident('operation',operation.id,'provider_failure');
    if (error.betaConfirmedNoWork) {
      const safe = normalize(error);
      receipt = { status: safe.statusCode, body: { code: safe.code, error: safe.message,
        retryable: false, operation_id: operation.id } };
      try {
        await store.transition({ participantId, operationId: operation.id, action: 'releaseConfirmedFailure', receipt });
      } catch { /* Recover a lost acknowledgement or leave the credit held. */ }
      return readResult(req, operation.id);
    }
    try { await store.transition({ participantId, operationId: operation.id, action: 'uncertain' }); }
    catch { /* Keep the durable dispatched fence if persistence is unavailable. */ }
    return readResult(req, operation.id);
  }
  try {
    await store.transition({ participantId, operationId: operation.id, action: 'commit', receipt });
  } catch {
    try { await store.transition({ participantId, operationId: operation.id, action: 'uncertain' }); }
    catch { /* May already be committed; read the durable receipt below. */ }
  }
  return readResult(req, operation.id);
}

async function chat(req, { question, sessionId, conversation }) {
  const mode = req.body.mode ?? 'general';
  const ids = req.body.document_ids ?? [];
  if (!['general', 'documents'].includes(mode) || !Array.isArray(ids) || ids.length > 20
      || ids.some(id => typeof id !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))
      || (mode === 'general' && ids.length)) throw failure('invalid_request');
  const documentIds = [...new Set(ids.map(id => id.toLowerCase()))].sort();
  require('./spend/pilot').assertFeature(mode === 'general' ? 'general_message' : 'document_message');
  if (!identity.enabled()) throw failure('chatbot_configuration_error');
  if (mode === 'documents') {
    // Cheap authorization only. Never embed or index while checking ownership.
    const available = await identity.request(req, '/api/documents');
    if (!Array.isArray(available?.documents)) throw failure('provider_invalid_response');
    const owned = new Set(available.documents.map(doc => doc.id));
    if (documentIds.some(id => !owned.has(id))) throw failure('not_found');
  }
  return execute(req, { feature: mode === 'general' ? 'general_message' : 'document_message',
    payload: ['chat', question, sessionId, mode, documentIds],
    providerPayload:{ question, conversation_id:conversation, mode, document_ids:documentIds }, run: async work => {
      // The service repeats ownership checks before embedding and rechecks
      // transitive source access before publishing any answer.
      const data = await identity.request(work, '/api/chat/gateway', {
        betaAccounting: true, method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, conversation_id: conversation, mode, document_ids: documentIds }),
      });
      if (typeof data?.answer !== 'string' || !data.answer.trim() || data.answer.length > 60000
          || !['answered', 'no_source'].includes(data.status)
          || !Array.isArray(data.sources) || data.sources.length > 20 || data.sources.some(id => typeof id !== 'string')
          || data.status === 'no_source' && data.sources.length) throw failure('provider_invalid_response');
      // no_source has no persisted turn and contains no document answer.
      // Use owned application text, never trust unproven provider answer text.
      const noSource = data.status === 'no_source' && data.sources.length === 0;
      const body = { answer: noSource ? 'No accessible document evidence was found.' : data.answer,
        sources: data.sources, status: data.status === 'no_source' ? 'no_source' : 'answered', mode, session_id: sessionId };
      let context = { kind: 'no_source' };
      if (!noSource) {
        const history = await identity.request(work, '/api/conversations/' + conversation);
        const turn = history?.turns?.find(turn => turn.question === question && turn.answer === data.answer
          && (mode === 'documents' ? turn.mode === 'documents' : ['general', 'shared'].includes(turn.mode))
          && typeof turn.created_at === 'string' && Number.isFinite(Date.parse(turn.created_at))
          && Array.isArray(turn.sources) && data.sources.every(id => turn.sources.includes(id)));
        if (!turn) throw failure('source_changed');
        context = { kind: 'chat', conversation, turn: turnHash(turn) };
      }
      return { status: 200, body, context };
    } });
}

async function ingest(req, filename, bytes) {
  if (!bytes.length) throw failure('invalid_request');
  const contentHash = createHash('sha256').update(bytes).digest('hex');
  return execute(req, { feature: 'document_ingest', payload: ['ingest', filename, contentHash],
    providerPayload:{filename,content_sha256:contentHash}, run: async work => {
    const data = await identity.request(work, '/api/documents?filename=' + encodeURIComponent(filename), {
      betaAccounting: true, method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes,
    });
    if (typeof data?.id !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(data.id)
        || typeof data.title !== 'string' || data.title.length > 200 || !Number.isInteger(data.chunks) || data.chunks < 1) throw failure('provider_invalid_response');
    const context = { kind: 'document', document: data.id };
    await authorizeReceipt(work, { context });
    return { status: 201, body: { id: data.id, title: data.title, chunks: data.chunks }, context };
  } });
}

module.exports = { chat, ingest, readResult, send, features,
  authorizeRecovery:(req,receipt)=>authorizeReceipt(req,receipt,identity.readExisting),
  sendError: (req, res, error) => {
    if (res.destroyed || res.headersSent) return;
    if (require('./client').errorCode(error)) return generator.sendError(res, error);
    return require('../lib/chatbotErrors').sendFailure(req, res, error);
  } };
