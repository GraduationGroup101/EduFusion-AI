const { randomUUID } = require('node:crypto');
const db = require('../lectureStudy/database');
const { fingerprint, grade } = require('../lectureStudy/validation');
const { ownerKey } = require('../lib/owner');
const { fail } = require('./lectureSource');
const json = JSON.stringify;
async function unheld(client,id){
  if((await client.query('SELECT 1 FROM beta_operator_study_fences WHERE work_id=$1',[id])).rowCount)fail('beta_operator_held');
}
async function capacity(client, additionalBytes) {
  const bytes = Number((await client.query('SELECT pg_database_size(current_database())::float AS bytes')).rows[0].bytes);
  if (bytes + additionalBytes >= Number(process.env.LECTURE_STUDY_MAX_DB_MB || 500) * 1024 * 1024 * 0.9) fail('beta_study_storage_full');
}
function manifest(work, binding, source, user) {
  return { id: work.id, participant_id: work.participant_id, binding_id: binding.id,
    source_operation_id: binding.source_operation_id, source_digest: binding.source_digest,
    owner_key: ownerKey(user), source_hash: fingerprint(source), kind: work.kind,
    payload: work.payload, epoch: work.epoch, chat_epoch: work.chat_epoch };
}
async function ensure(work, binding, source, user) {
  const expected = manifest(work, binding, source, user);
  await db.transaction(async client => {
    await unheld(client,work.id);
    // Preserve the learning service's existing headroom guard. Existing
    // publications remain recoverable/readable when new writes are refused.
    if (!(await client.query('SELECT 1 FROM beta_study_jobs WHERE id=$1', [work.id])).rowCount) await capacity(client, Buffer.byteLength(json(source)) + Buffer.byteLength(json(expected)));
    await client.query(`INSERT INTO beta_study_lectures(id,participant_id,source_operation_id,source_digest,owner_key,source)
      VALUES ($1,$2,$3,$4,$5,$6::jsonb) ON CONFLICT(id) DO NOTHING`,
    [binding.id, work.participant_id, binding.source_operation_id, binding.source_digest, ownerKey(user), json(source)]);
    const lecture = (await client.query('SELECT * FROM beta_study_lectures WHERE id=$1', [binding.id])).rows[0];
    if (lecture.participant_id !== work.participant_id || lecture.owner_key !== ownerKey(user)
        || lecture.source_operation_id !== binding.source_operation_id || lecture.source_digest !== binding.source_digest
        || fingerprint(lecture.source) !== expected.source_hash) fail('beta_study_binding_conflict');
    await client.query(`INSERT INTO beta_study_jobs(id,lecture_id,manifest,manifest_digest) VALUES ($1,$2,$3::jsonb,$4)
      ON CONFLICT(id) DO NOTHING`, [work.id, binding.id, json(expected), fingerprint(expected)]);
    const job = (await client.query('SELECT manifest,manifest_digest FROM beta_study_jobs WHERE id=$1', [work.id])).rows[0];
    if (job.manifest_digest !== fingerprint(expected) || fingerprint(job.manifest) !== fingerprint(expected)) fail('beta_study_binding_conflict');
  });
}
async function fence(work) {
  return db.transaction(async client => {
    const job = (await client.query('SELECT * FROM beta_study_jobs WHERE id=$1 FOR UPDATE', [work.id])).rows[0];
    await unheld(client,work.id);
    if (!job || ['staged','published'].includes(job.state)) fail('beta_study_worker_fenced');
    if (job.started_at && job.token !== work.token) fail('beta_study_worker_fenced');
    await client.query("UPDATE beta_study_jobs SET state='running',token=$2,lease_until=clock_timestamp()+interval '5 minutes' WHERE id=$1", [work.id, work.token]);
  });
}
async function admit(work, sequence) {
  await unheld(db,work.id);
  const result = await db.query(`UPDATE beta_study_jobs SET started_at=COALESCE(started_at,clock_timestamp()),inference_count=$3
    WHERE id=$1 AND token=$2 AND state='running' AND lease_until>clock_timestamp() AND inference_count=$3-1`, [work.id, work.token, sequence]);
  if (!result.rowCount) fail('beta_study_worker_fenced');
}
async function renew(work) {
  await unheld(db,work.id);
  const row = await db.query("UPDATE beta_study_jobs SET lease_until=clock_timestamp()+interval '5 minutes' WHERE id=$1 AND token=$2 AND state='running'", [work.id, work.token]);
  if (!row.rowCount) fail('beta_study_worker_fenced');
}
async function stage(work, result) {
  if (Buffer.byteLength(json(result)) > 10 * 1024 * 1024) fail('beta_invalid_provider_output');
  return db.transaction(async client => {
    const job = (await client.query('SELECT * FROM beta_study_jobs WHERE id=$1 FOR UPDATE', [work.id])).rows[0];
    await unheld(client,work.id);
    if (!job || job.token !== work.token) fail('beta_study_worker_fenced');
    const previous = (await client.query('SELECT * FROM beta_study_publications WHERE id=$1', [work.id])).rows[0];
    if (previous) {
      if (previous.token !== work.token || previous.digest !== fingerprint(result)) fail('beta_study_binding_conflict');
      return previous;
    }
    if (!job.started_at || job.state !== 'running' || !(await client.query('SELECT $1::timestamptz>clock_timestamp() AS live', [job.lease_until])).rows[0].live) fail('beta_study_worker_fenced');
    await capacity(client, Buffer.byteLength(json(result)));
    await client.query('INSERT INTO beta_study_publications(id,token,result,digest) VALUES ($1,$2,$3::jsonb,$4)', [work.id, work.token, json(result), fingerprint(result)]);
    await client.query("UPDATE beta_study_jobs SET state='staged' WHERE id=$1", [work.id]);
    return { id: work.id, token: work.token, result, digest: fingerprint(result) };
  });
}
async function publication(work, verifyToken = true) {
  const row = (await db.query('SELECT * FROM beta_study_publications WHERE id=$1', [work.id])).rows[0];
  if (row && (verifyToken && row.token !== work.token || fingerprint(row.result) !== row.digest)) fail('beta_study_binding_conflict');
  return row || null;
}
async function published(work) {
  const row = await publication(work);
  if (work.state !== 'published' || !row || row.digest !== work.result_digest) fail('beta_study_result_unavailable');
  return row.result;
}
async function acknowledge(work) {
  await db.transaction(async client => {
    const row = await client.query('UPDATE beta_study_publications SET acknowledged_at=COALESCE(acknowledged_at,clock_timestamp()) WHERE id=$1 AND token=$2 AND digest=$3', [work.id, work.token, work.result_digest]);
    if (!row.rowCount) fail('beta_study_binding_conflict');
    await client.query("UPDATE beta_study_jobs SET state='published' WHERE id=$1 AND token=$2", [work.id, work.token]);
  });
}
async function submitAttempt(req, binding, quiz, key, answers) {
  const result = grade(quiz.questions, answers);
  return db.transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['beta-study-attempt:' + binding.participant_id]);
    const previous = (await client.query('SELECT * FROM beta_study_attempts WHERE participant_id=$1 AND request_key=$2', [binding.participant_id, key])).rows[0];
    if (previous) {
      if (previous.quiz_id !== quiz.id || previous.epoch !== binding.epoch || fingerprint(previous.answers) !== fingerprint(answers)) fail('beta_idempotency_conflict');
      return previous;
    }
    return (await client.query(`INSERT INTO beta_study_attempts(id,participant_id,quiz_id,epoch,request_key,answers,feedback,score,total)
      VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9) RETURNING *`,
    [randomUUID(), req.betaParticipant.id, quiz.id, binding.epoch, key, json(answers), json(result.feedback), result.score, result.total])).rows[0];
  });
}
const attempts = binding => db.query('SELECT * FROM beta_study_attempts WHERE participant_id=$1 AND epoch=$2 ORDER BY created_at DESC LIMIT 20', [binding.participant_id, binding.epoch]).then(result => result.rows);
module.exports = { manifest, ensure, fence, admit, renew, stage, publication, published, acknowledge, submitAttempt, attempts };
