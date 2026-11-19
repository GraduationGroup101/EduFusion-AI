const { randomUUID } = require('node:crypto');
const db = require('../db');
const ledger = require('./store');
const study = require('./study');
const local = require('./studyLearning');
const { studyEnabled } = require('./access');
const { fail } = require('./lectureSource');
const { fingerprint } = require('../lectureStudy/validation');
const contracts = require('../lectureStudy/contracts');
const budget = { prepare: 90, chat: 3, quiz: 10 };
async function requestFor(work, client) {
  const query = client ? client.query.bind(client) : db.readQuery;
  const participant = (await query('SELECT * FROM beta_participants WHERE id=$1', [work.participant_id])).rows[0];
  if (!participant) fail('beta_operation_not_found');
  const user = (await query('SELECT id,role,is_active,early_access_only FROM app_users WHERE id=$1', [participant.app_user_id])).rows[0];
  if (!user) fail('beta_revoked');
  return { user, betaParticipant: participant };
}
async function claim(input) {
  if (input.kind === 'prepare' && !input.started_at) await require('./spend').prepare({participantId:input.participant_id,operationId:input.id,kind:'study',boundary:'study_prepare'});
  if (input.operation_id) {
    const operation = (await db.readQuery('SELECT status FROM beta_operations WHERE id=$1 AND participant_id=$2', [input.operation_id, input.participant_id])).rows[0];
    if (!operation) fail('beta_study_binding_conflict');
    if (operation.status === 'reserved') await ledger.transition({ participantId: input.participant_id, operationId: input.id, action: 'dispatch', costBoundary: 'study_' + input.kind });
  }
  return db.transaction(async client => {
    await study.active(client, input.participant_id);
    const work = (await client.query('SELECT *,lease_until<=clock_timestamp() AS expired FROM beta_study_work WHERE id=$1 FOR UPDATE', [input.id])).rows[0];
    if (!work || !['queued','running'].includes(work.state) || work.state === 'running' && (!work.expired || work.started_at)) return null;
    const req = await requestFor(work, client);
    const { binding } = await study.binding(req, work.binding_id, client);
    if (work.kind !== 'prepare' && (work.epoch !== binding.epoch || work.kind === 'chat' && work.chat_epoch !== binding.chat_epoch)) fail('beta_result_unavailable');
    if (work.operation_id && !(await client.query("SELECT 1 FROM beta_operations WHERE id=$1 AND participant_id=$2 AND status='dispatched' AND source_operation_id=$3", [work.id, work.participant_id, binding.source_operation_id])).rowCount) fail('beta_study_worker_fenced');
    if (work.kind === 'prepare') await require('./spend').admit(client, { participantId: work.participant_id, operationId: work.id, kind: 'study', boundary: 'study_prepare' });
    return (await client.query("UPDATE beta_study_work SET state='running',token=$2,lease_until=clock_timestamp()+interval '5 minutes',updated_at=clock_timestamp() WHERE id=$1 RETURNING *", [work.id, randomUUID()])).rows[0];
  });
}
async function guard(work, sequence) {
  return db.transaction(async client => {
    await study.active(client, work.participant_id);
    const current = (await client.query("SELECT * FROM beta_study_work WHERE id=$1 AND token=$2 AND state='running' AND lease_until>clock_timestamp() FOR UPDATE", [work.id, work.token])).rows[0];
    if (!current) fail('beta_study_worker_fenced');
    const req = await requestFor(current, client);
    const { binding } = await study.binding(req, current.binding_id, client);
    if (current.kind !== 'prepare' && (binding.epoch !== current.epoch || current.kind === 'chat' && binding.chat_epoch !== current.chat_epoch)) fail('beta_result_unavailable');
    if (current.operation_id && !(await client.query("SELECT 1 FROM beta_operations WHERE id=$1 AND participant_id=$2 AND feature=$3 AND source_operation_id=$4 AND status='dispatched'", [current.id, current.participant_id, current.kind === 'chat' ? 'lecture_message' : 'lecture_quiz', binding.source_operation_id])).rowCount) fail('beta_study_worker_fenced');
    if (sequence !== undefined) {
      await require('./spend').assertLive(work.participant_id, work.id, client);
      if (!Number.isInteger(sequence) || sequence !== current.inference_count + 1 || sequence > budget[current.kind]) fail('beta_study_worker_fenced');
      await client.query('UPDATE beta_study_work SET started_at=COALESCE(started_at,clock_timestamp()),inference_count=inference_count+1,updated_at=clock_timestamp() WHERE id=$1', [work.id]);
    }
  });
}
async function renew(work) {
  const row = await db.query("UPDATE beta_study_work SET lease_until=clock_timestamp()+interval '5 minutes' WHERE id=$1 AND token=$2 AND state='running' AND lease_until>clock_timestamp()", [work.id, work.token]);
  if (!row.rowCount) fail('beta_study_worker_fenced');
  await local.renew(work);
}
async function admit(work, admission) {
  await guard(work, admission.sequence);
  await local.admit(work, admission.sequence);
  // Both durable fences precede IPC acknowledgement; a secondary outage or
  // independently restored database cannot silently authorize another run.
  await guard(work);
  const trial = (await db.readQuery(`SELECT 1 FROM beta_participants p JOIN beta_applications a ON a.id=p.application_id
    WHERE p.id=$1 AND a.account_user_id=p.app_user_id`, [work.participant_id])).rowCount > 0;
  if (trial && !require('./spend/postgres').enabled()) require('./spend/witness').producerConfig('study_'+work.kind);
  const callId = randomUUID();
  const grant = await require('./spend').take(work.participant_id,work.id,{key:'inference:'+admission.sequence,kind:'inference',callId,
    producerPermit:trial,context:{sequence:admission.sequence,purpose:admission.purpose,worker_token:work.token}});
  if (trial && grant?.protocol !== 'postgresql') await require('./spend/witness').consume(grant);
  if (trial && grant?.protocol === 'postgresql' && grant.call_id !== callId) fail('beta_spend_binding');
  await guard(work);
}
async function context(work, settlement = false) {
  const req = await requestFor(work);
  const { binding, source } = await study.binding(req, work.binding_id, null, settlement);
  const lecture = study.sourceContext(binding, source);
  await local.ensure(work, binding, lecture, req.user);
  let chunks = [], history = [];
  if (work.kind !== 'prepare') {
    const prepared = (await db.readQuery("SELECT * FROM beta_study_work WHERE binding_id=$1 AND kind='prepare' AND state='published'", [binding.id])).rows[0];
    if (!prepared) fail('beta_study_not_ready');
    const content = await local.published(prepared);
    chunks = content.chunks;
    lecture.sections = content.sections;
    if (!settlement) history = (await study.messages(req, binding.id)).slice(-5).map(({ question, answer }) => ({ question, answer }));
  }
  return { lecture, chunks, history, payload: work.payload, kind: work.kind,
    beta_policy: { operation_id: work.id, kind: work.kind } };
}
function validated(work, result, input) {
  if (!result || typeof result !== 'object') fail('beta_invalid_provider_output');
  let value;
  if (work.kind === 'prepare') {
    contracts.preparation(result);
    if (result.sections.length > result.chunks.length || result.concepts.length > 200) fail('beta_invalid_provider_output');
    value = { summary: result.summary, concepts: result.concepts,
      sections: result.sections.map(({ id, title, summary, citations }) => ({ id, title, summary, citations })),
      chunks: result.chunks.map(({ id, text, section, ordinal, embedding }) =>
        ({ id, text, section, ordinal, embedding: embedding || null, embedding_model: embedding ? 'multilingual-e5-small:384:v1' : null })) };
  } else {
    const chunks = work.kind === 'quiz' && work.payload.section ? input.chunks.filter(chunk => chunk.section === work.payload.section) : input.chunks;
    contracts.generated(work.kind, result, chunks, work.payload);
    value = work.kind === 'chat' ? { answer: result.answer, citations: result.citations,
      ...( ['lexical','hybrid'].includes(result.retrieval_mode) ? { retrieval_mode: result.retrieval_mode } : {}) }
      : { questions: result.questions.map(({ id, type, prompt, choices, answer, explanation, concept, citations, rubric }) =>
        ({ id, type, prompt, choices, answer, explanation, concept, citations, rubric })) };
  }
  if (Buffer.byteLength(JSON.stringify(value)) > 10 * 1024 * 1024) fail('beta_invalid_provider_output');
  return value;
}
async function acknowledge(work) {
  await local.acknowledge(work);
  await db.query('UPDATE beta_study_work SET settlement_acked_at=COALESCE(settlement_acked_at,clock_timestamp()) WHERE id=$1 AND state=\'published\' AND result_digest=$2', [work.id, work.result_digest]);
}
async function settle(work, publication) {
  if (work.state === 'published') return acknowledge(work);
  if (!work.started_at || publication.token !== work.token) fail('beta_study_worker_fenced');
  const input = await context(work, true);
  const result = validated(work, publication.result, input);
  if (fingerprint(result) !== publication.digest) fail('beta_study_binding_conflict');
  const stamp = new Date(work.created_at).toISOString();
  const receipt = { status: 200, body: { job: { id: work.id, lecture_id: work.binding_id, kind: work.kind,
    status: 'completed', stage: 'completed', result: work.kind === 'prepare' ? { lecture_id: work.binding_id }
      : work.kind === 'quiz' ? { quiz_id: work.id } : result, error: null, created_at: stamp, updated_at: stamp } },
  context: { kind: 'study', lecture_id: work.binding_id, result_digest: publication.digest } };
  const persist = async client => {
    await require('./operator/holds').assertUnheld(work.participant_id,client);
    const req = await requestFor(work, client);
    await study.binding(req, work.binding_id, client, true);
    const row = await client.query("UPDATE beta_study_work SET state='published',result_digest=$3,receipt=$4::jsonb,updated_at=clock_timestamp() WHERE id=$1 AND token=$2 AND state IN ('running','uncertain') AND started_at IS NOT NULL", [work.id, work.token, publication.digest, JSON.stringify(receipt)]);
    if (!row.rowCount && !(await client.query("SELECT 1 FROM beta_study_work WHERE id=$1 AND token=$2 AND state='published' AND result_digest=$3 AND receipt=$4::jsonb", [work.id, work.token, publication.digest, JSON.stringify(receipt)])).rowCount) fail('beta_study_worker_fenced');
  };
  if (work.operation_id) await ledger.transition({ participantId: work.participant_id, operationId: work.id, action: 'commit', receipt, persist });
  else await db.transaction(async client => { await persist(client); await require('./spend').observe(work.id, 'completed', client); });
  const current = (await db.readQuery('SELECT * FROM beta_study_work WHERE id=$1', [work.id])).rows[0];
  await acknowledge(current);
}
async function failed(work, error) {
  await require('./operator/holds').incident(work.operation_id?'operation':'study_prepare',work.id,'provider_failure');
  // Never reclaim a job after even one inference permit. A stopped Python
  // process cannot prove that its last provider request incurred no work.
  const conflict = ['beta_study_worker_fenced','beta_study_binding_conflict','beta_source_changed'].includes(error?.code);
  await db.query(`UPDATE beta_study_work SET state=CASE WHEN started_at IS NULL AND NOT $3::boolean THEN 'queued' ELSE 'uncertain' END,
    lease_until=clock_timestamp(),updated_at=clock_timestamp() WHERE id=$1 AND token=$2 AND state='running'`, [work.id, work.token, conflict]);
}
async function publicationGuard(work) {
  // Completion of already-admitted work is recoverable after gate closure,
  // expiry or deletion. Visibility epochs still hide deleted private results.
  await db.transaction(async client => {
    await require('./operator/holds').assertUnheld(work.participant_id,client);
    if (!(await client.query("SELECT 1 FROM beta_study_work WHERE id=$1 AND token=$2 AND state='running' AND started_at IS NOT NULL AND lease_until>clock_timestamp() FOR UPDATE", [work.id, work.token])).rowCount) fail('beta_study_worker_fenced');
    const req = await requestFor(work, client);
    await study.binding(req, work.binding_id, client, true);
  });
}
async function reconcile(input) {
  const work = (await db.readQuery('SELECT * FROM beta_study_work WHERE id=$1', [input.id])).rows[0];
  if (!work) return false;
  if (work.state === 'terminal') return true;
  if (work.state === 'published') { await acknowledge(work); return true; }
  const publication = await local.publication(work, false);
  if (publication) {
    // The primary snapshot may precede a concurrent dispatch/commit. Re-read
    // after observing the secondary publication before comparing its token.
    const current = (await db.readQuery('SELECT * FROM beta_study_work WHERE id=$1', [work.id])).rows[0];
    if (current.token !== publication.token) fail('beta_study_worker_fenced');
    await settle(current, publication); return true;
  }
  await db.query("UPDATE beta_study_work SET state='uncertain',updated_at=clock_timestamp() WHERE id=$1 AND state='running' AND started_at IS NOT NULL AND lease_until<=clock_timestamp()", [work.id]);
  return false;
}
async function execute(input, processor) {
  if (await reconcile(input)) return;
  const work = await claim(input);
  if (!work) return;
  let heartbeat, lost = false;
  try {
    const ctx = await context(work);
    await local.fence(work);
    await guard(work);
    heartbeat = setInterval(() => renew(work).catch(() => { lost = true; processor.stop(); }), 30000);
    const result = await processor.run(ctx, async () => {}, admission => admit(work, admission));
    if (lost) fail('beta_study_worker_fenced');
    await publicationGuard(work);
    const value = validated(work, result, ctx);
    const publication = await local.stage(work, value);
    // Refresh started_at/inference_count written by the per-call admissions.
    await settle((await db.readQuery('SELECT * FROM beta_study_work WHERE id=$1', [work.id])).rows[0], publication);
  } catch (error) { await failed(work, error); }
  finally { if (heartbeat) clearInterval(heartbeat); }
}
async function cycle(processor, mayExecute = () => true) {
  const rows = (await db.readQuery("SELECT * FROM beta_study_work WHERE state IN ('queued','running','uncertain') OR (state='published' AND settlement_acked_at IS NULL) ORDER BY updated_at,id LIMIT 20")).rows;
  for (const work of rows) {
    try {
      if (await reconcile(work)) continue;
      if (processor && mayExecute() && studyEnabled() && work.state !== 'uncertain') await execute(work, processor);
    } catch { /* Keep the durable outbox; an outage is never a paid retry. */ }
    await db.query("UPDATE beta_study_work SET updated_at=clock_timestamp() WHERE id=$1 AND state<>'published'", [work.id]);
  }
}
module.exports = { requestFor, claim, guard, admit, renew, context, validated, settle, reconcile, execute, cycle };
