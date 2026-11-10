const { createHash } = require('node:crypto');
const db = require('../db');
const { ownerKey } = require('../lib/owner');
const fail = code => { throw Object.assign(new Error(code), { code }); };
const digest = value => createHash('sha256').update(value).digest('hex');

async function material(req, jobId, client) {
  if (!/^beta-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(jobId || '')) fail('beta_source_required');
  const query = client ? client.query.bind(client) : db.readQuery;
  const result = await query(`SELECT o.id,o.video_id,o.source_options,j.job,r.body FROM beta_operations o
    JOIN beta_operation_results r ON r.operation_id=o.id AND r.participant_id=o.participant_id
    JOIN edufusion_lecture_jobs j ON j.job_id=$3 AND j.owner_key=$4
    WHERE o.id=$1 AND o.participant_id=$2 AND o.feature='lecture_source' AND o.status='committed'
      AND r.http_status BETWEEN 200 AND 299 ${client ? 'FOR SHARE OF o,j' : ''}`,
  [jobId.slice(5), req.betaParticipant.id, jobId, ownerKey(req.user)]);
  const source = result.rows[0];
  if (!source || source.body?.status !== 'completed' || source.body.job_id !== jobId
      || source.job.video_id !== source.video_id || source.job.status !== 'completed') fail('beta_source_required');
  const rows = await query(`SELECT kind,content FROM edufusion_lecture_transcripts WHERE job_id=$1
    ${client ? 'FOR SHARE' : ''}`, [jobId]);
  const transcript = rows.rows.find(row => row.kind === 'cleaned')?.content || rows.rows.find(row => row.kind === 'raw')?.content;
  if (typeof transcript !== 'string' || transcript.trim().length < 100) fail('beta_source_required');
  return { id: source.id, jobId, videoId: source.video_id, language: source.source_options?.language || 'auto', transcript, sourceDigest: digest(transcript),
    title: String(source.job.title || source.job.youtube_url || 'Lecture transcript').slice(0, 200) };
}
module.exports = { material, digest, fail };
