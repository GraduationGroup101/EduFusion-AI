const { randomUUID } = require('node:crypto');
const db = require('../db');
const ledger = require('./store');
const learning = require('./studyLearning');
const { material, fail } = require('./lectureSource');
const { fingerprint } = require('../lectureStudy/validation');
const { studyEnabled } = require('./access');
const studyDb = require('../lectureStudy/database');
async function workerOnline() {
  return (await studyDb.query("SELECT EXISTS(SELECT 1 FROM beta_study_workers WHERE heartbeat_at>clock_timestamp()-interval '90 seconds') AS online")).rows[0].online;
}
const key = req => {
  const value = req.get('Idempotency-Key');
  if (!/^[A-Za-z0-9_-]{8,100}$/.test(value || '')) fail('beta_invalid_operation');
  return value;
};
async function active(client, participantId) {
  if (!studyEnabled() || !studyDb.enabled() || !process.env.LEARNING_DATABASE_URL) fail('beta_launch_pending');
  const row = (await client.query(`SELECT p.*,c.work_enabled,u.is_active,u.early_access_only,u.role,p.expires_at>clock_timestamp() AS live
    FROM beta_participants p JOIN beta_campaigns c ON c.id=p.campaign_id JOIN app_users u ON u.id=p.app_user_id
    WHERE p.id=$1 FOR UPDATE OF p FOR SHARE OF c`, [participantId])).rows[0];
  if (!row || row.revoked_at || row.role !== 'learner') fail('beta_revoked');
  const trial = require('./earlyAccessTrial');
  const scoped = row.early_access_only && !row.is_active && trial.allowsBoundary('study_prepare')
    && (await trial.participantFor(row.app_user_id, client))?.id === participantId;
  if (!scoped && (!row.is_active || row.early_access_only)) fail('beta_revoked');
  if (!row.live) fail('beta_trial_expired');
  if (!row.work_enabled) fail('beta_work_paused');
  await require('./operator/holds').assertUnheld(participantId,client);
  return row;
}
async function binding(req, id, client, removed = false) {
  const result = await (client ? client.query.bind(client) : db.readQuery)(`SELECT * FROM beta_study_bindings WHERE participant_id=$1
    AND ($2::uuid IS NULL OR id=$2) ${removed ? '' : 'AND removed_at IS NULL'} ${client ? 'FOR UPDATE' : ''}`, [req.betaParticipant.id, id || null]);
  const row = result.rows[0];
  if (!row) fail('beta_operation_not_found');
  const source = await material(req, 'beta-' + row.source_operation_id, client);
  if (source.sourceDigest !== row.source_digest) fail('beta_source_changed');
  return { binding: row, source };
}
const sourceContext = (row, source) => ({ id: row.id, version: 1, title: source.title, language: source.language,
  youtube_url: 'https://www.youtube.com/watch?v=' + source.videoId, transcript: source.transcript, raw_transcript: null, sections: [] });
const workById = async (req, id) => {
  const row = (await db.readQuery('SELECT * FROM beta_study_work WHERE participant_id=$1 AND id=$2', [req.betaParticipant.id, id])).rows[0];
  if (!row) fail('beta_operation_not_found');
  const { binding: bound } = await binding(req, row.binding_id);
  if (row.kind !== 'prepare' && (row.epoch !== bound.epoch || row.kind === 'chat' && row.chat_epoch !== bound.chat_epoch)) fail('beta_result_unavailable');
  return row;
};
const jobView = work => ({ id: work.id, lecture_id: work.binding_id, kind: work.kind,
  status: work.state === 'published' ? 'completed' : ['uncertain','terminal'].includes(work.state) ? 'failed' : work.state === 'running' ? 'running' : 'queued',
  stage: work.state === 'published' ? 'completed' : work.state === 'uncertain' ? 'reconciliation_required' : work.state === 'terminal' ? 'reconciled_failure' : work.state,
  result: work.state === 'published' ? work.receipt.body.job.result : null,
  error: work.state === 'uncertain' ? 'The operation requires reconciliation; it will not run again automatically.' : null,
  created_at: new Date(work.created_at).toISOString(), updated_at: new Date(work.updated_at).toISOString() });
async function readOperation(req, id) {
  const work = await workById(req, id);
  if (work.state === 'terminal') return { status: work.receipt.status, body: work.receipt.body };
  if (work.state === 'published') {
    try{await learning.published(work);}catch(error){await require('./operator/holds').incident(work.operation_id?'operation':'study_prepare',work.id,'artifact_unavailable');throw error;}
    return { status: 200, body: work.receipt.body };
  }
  return { status: 202, body: { job: jobView(work), operation_id: id, code: 'beta_operation_pending' } };
}
async function importSource(req, requested) {
  key(req);
  return db.transaction(async client => {
    await active(client, req.betaParticipant.id);
    const op = (await client.query("SELECT id FROM beta_operations WHERE participant_id=$1 AND feature='lecture_source' AND status='committed'", [req.betaParticipant.id])).rows[0];
    if (!op) fail('beta_source_required');
    const source = await material(req, 'beta-' + op.id, client);
    if (requested.jobId && requested.jobId !== source.jobId || requested.videoId && requested.videoId !== source.videoId
        || requested.language && requested.language !== source.language || requested.enrollmentId != null) fail('beta_source_required');
    if (req.user.early_access_trial) await require('./spend').profile(client,'study_prepare');
    await client.query(`INSERT INTO beta_study_bindings(participant_id,id,source_operation_id,source_digest)
      VALUES ($1,$2,$3,$4) ON CONFLICT(participant_id) DO NOTHING`, [req.betaParticipant.id, randomUUID(), source.id, source.sourceDigest]);
    const { binding: bound } = await binding(req, null, client, true);
    if (bound.removed_at) await client.query('UPDATE beta_study_bindings SET removed_at=NULL WHERE participant_id=$1', [req.betaParticipant.id]);
    await client.query(`INSERT INTO beta_study_work(id,participant_id,binding_id,kind,payload,epoch,chat_epoch)
      VALUES ($1,$2,$3,'prepare','{}'::jsonb,$4,$5) ON CONFLICT DO NOTHING`, [randomUUID(), req.betaParticipant.id, bound.id, bound.epoch, bound.chat_epoch]);
    return bound.id;
  });
}
async function preparation(req, id, client) {
  const { binding: bound, source } = await binding(req, id, client);
  const query = client ? client.query.bind(client) : db.readQuery;
  const work = (await query("SELECT * FROM beta_study_work WHERE binding_id=$1 AND kind='prepare'", [bound.id])).rows[0];
  if (!work) fail('beta_study_binding_conflict');
  return { binding: bound, source, work, content: work.state === 'published' ? await learning.published(work) : null };
}
async function enqueue(req, id, kind, payload) {
  const prepared = await preparation(req, id);
  if (!prepared.content) fail('beta_study_not_ready');
  if (kind === 'quiz' && (payload.mcq + payload.tf + payload.essay > 10)) fail('beta_invalid_question_count');
  if (kind === 'quiz' && payload.section && !prepared.content.sections.some(section => section.id === payload.section)) fail('beta_invalid_operation');
  const bound = prepared.binding;
  const { operation } = await ledger.reserve({ participantId: req.betaParticipant.id, feature: kind === 'chat' ? 'lecture_message' : 'lecture_quiz',
    key: key(req), sourceOperationId: bound.source_operation_id, ...(kind === 'quiz' ? { questionCount: payload.mcq + payload.tf + payload.essay } : {}),
    requestHash: fingerprint(['study', bound.id, bound.source_digest, bound.epoch, kind === 'chat' ? bound.chat_epoch : null, kind, payload]),
    persist: async (client, operation) => {
      // Uses the same participant transaction as reservation and idempotent replay.
      await active(client, req.betaParticipant.id);
      const { binding: current } = await binding(req, id, client);
      if (current.epoch !== bound.epoch || kind === 'chat' && current.chat_epoch !== bound.chat_epoch) fail('beta_source_changed');
      await client.query(`INSERT INTO beta_study_work(id,participant_id,binding_id,operation_id,kind,payload,epoch,chat_epoch,created_at)
        VALUES ($1,$2,$3,$1,$4,$5::jsonb,$6,$7,$8) ON CONFLICT(id) DO NOTHING`,
      [operation.id, req.betaParticipant.id, id, kind, JSON.stringify(payload), bound.epoch, bound.chat_epoch, operation.created_at]);
    } });
  return readOperation(req, operation.id);
}
async function visibleWork(req, id, kind) {
  const { binding: bound } = await binding(req, id);
  return (await db.readQuery(`SELECT * FROM beta_study_work WHERE binding_id=$1 AND participant_id=$2 AND kind=$3
    AND epoch=$4 AND ($3<>'chat' OR chat_epoch=$5) AND state='published' ORDER BY created_at`, [id, req.betaParticipant.id, kind, bound.epoch, bound.chat_epoch])).rows;
}
async function messages(req, id) {
  const rows = await visibleWork(req, id, 'chat');
  return Promise.all(rows.map(async work => ({ id: work.id, job_id: work.id, lecture_id: id, version: 1,
    question: work.payload.question, ...(await learning.published(work)), status: 'completed', created_at: new Date(work.created_at).toISOString() })));
}
async function quiz(req, id) {
  const work = await workById(req, id);
  if (work.kind !== 'quiz' || work.state !== 'published') fail('beta_operation_not_found');
  return { id: work.id, lecture_id: work.binding_id, version: 1, ...(await learning.published(work)), created_at: new Date(work.created_at).toISOString() };
}
async function lecture(req, id) {
  const { binding: bound, source, work, content } = await preparation(req, id);
  const base = sourceContext(bound, source);
  delete base.transcript; delete base.raw_transcript;
  const pending = (await db.readQuery(`SELECT * FROM beta_study_work WHERE binding_id=$1 AND participant_id=$2
    AND kind<>'prepare' AND epoch=$3 AND (kind<>'chat' OR chat_epoch=$4) AND state<>'published' ORDER BY created_at`,
  [bound.id, req.betaParticipant.id, bound.epoch, bound.chat_epoch])).rows;
  return { ...base, status: content ? 'ready' : ['uncertain','terminal'].includes(work.state) ? 'failed' : 'queued', stage: content ? 'ready' : jobView(work).stage,
    has_transcript: true, summary: content?.summary || null, sections: content?.sections || [], concepts: content?.concepts || [],
    chunks: content?.chunks.map(({ id, text, section, ordinal }) => ({ id, text, section, ordinal })) || [],
    enrollment_id: null, jobs: [...(content ? [] : [jobView(work)]), ...pending.map(jobView)], updated_at: new Date(work.updated_at).toISOString() };
}
async function tombstone(req, id, remove) {
  await db.transaction(async client => {
    const { binding: bound } = await binding(req, id, client);
    await client.query(remove ? 'UPDATE beta_study_bindings SET removed_at=clock_timestamp(),epoch=epoch+1,chat_epoch=chat_epoch+1 WHERE id=$1'
      : 'UPDATE beta_study_bindings SET chat_epoch=chat_epoch+1 WHERE id=$1', [bound.id]);
  });
}
module.exports = { key, active, binding, sourceContext, workById, jobView, readOperation, importSource, preparation,
  enqueue, visibleWork, messages, quiz, lecture, tombstone, workerOnline };
