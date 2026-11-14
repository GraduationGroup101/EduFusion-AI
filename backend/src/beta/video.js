const { createHmac, createHash } = require('node:crypto');
const db = require('../db');
const ledger = require('./store');
const { policy } = require('./policy');
const { videoEnabled } = require('./access');
const { gatewayHeaders, LECTURESCRIBE_BASE: BASE } = require('../lib/lectureScribe');
const { requestUpstream, readJson } = require('../lib/upstream');
const appStore = require('../db/appStore');
const cache = require('../db/lectureCache');
const { sendError } = require('./questionGenerator');
const spend = require('./spend');
const producer = require('./spend/producer');
const features = ['lecture_source', 'visual_source'];
const nativeJob = operation => 'beta-' + operation.id;
function fail(code) { throw Object.assign(new Error(code), { code }); }
function admission(req, feature, purpose, extra = {}) {
  const key = process.env.PRIVATE_BETA_VIDEO_SIGNING_KEY || '';
  if (Buffer.byteLength(key) < 32) fail('beta_provider_configuration');
  const base = gatewayHeaders(req.user);
  const claim = { v: 1, aud: 'lecturescribe-video', kind: req.betaParticipant ? 'beta' : 'legacy',
    subject: base['X-Gateway-User'], feature, purpose, exp: Math.floor(Date.now() / 1000) + 90, ...extra };
  const data = Buffer.from(JSON.stringify(claim)).toString('base64url');
  return { ...base, 'X-EduFusion-Video-Admission': data + '.' + createHmac('sha256', key).update(data).digest('hex') };
}
function legacyHeaders(req, feature) {
  if (process.env.PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED !== 'true') return gatewayHeaders(req.user);
  if (req.betaParticipant) fail('beta_launch_pending');
  return admission(req, feature, 'legacy');
}
async function contact(req, feature, purpose, path, extra, options = {}) {
  const response = await requestUpstream(null, BASE + '/internal/beta/video' + path, {
    ...options, redirect: 'error', headers: { 'Content-Type': 'application/json', ...admission(req, feature, purpose, extra), ...options.headers },
  }, { timeoutMs: 60000, retries: 0, maxBytes: 256 * 1024 });
  const data = await readJson(response);
  if (!response.ok) fail(response.status === 422 ? 'beta_invalid_source' : 'beta_provider_unavailable');
  return data;
}
function claimFor(operation, participant) {
  return { operation_id: operation.id, video_id: operation.video_id,
    language: operation.source_options?.language ?? 'auto', clean: operation.source_options?.clean ?? true,
    max_seconds: policy[operation.feature].maxSeconds, trial_expires_at: new Date(participant.expires_at).getTime() / 1000 };
}
async function readOperation(participantId, operationId) {
  const result = await db.readQuery('SELECT * FROM beta_operations WHERE participant_id=$1 AND id=$2', [participantId, operationId]);
  const operation = result.rows[0];
  if (!operation || !features.includes(operation.feature)) fail('beta_operation_not_found');
  return operation;
}
const pending = operation => ({ status: 202, body: { code: 'beta_operation_pending', operation_id: operation.id,
  ...(operation.feature === 'lecture_source' ? { job_id: nativeJob(operation), status: 'queued' }
    : { id: operation.id.replaceAll('-', ''), video_id: operation.video_id, status: 'processing' }) } });

async function recover(req, operation) {
  if (operation.status === 'committed') {
    const row = (await db.readQuery('SELECT http_status,body FROM beta_operation_results WHERE participant_id=$1 AND operation_id=$2', [req.betaParticipant.id, operation.id])).rows[0];
    if (!row) fail('beta_provider_unavailable');
    if (operation.feature === 'visual_source' && row.http_status<400) {
      try {
        // Rebuild a lost reader from published notes under the same stable ID.
        // This operation assembles existing artifacts; it never invokes AI.
        await contact(req, operation.feature, 'read', '/operations/' + operation.id, claimFor(operation, req.betaParticipant));
      } catch { /* Previously published links remain available during an outage. */ }
    }
    return { status: row.http_status, body: row.body };
  }
  if (operation.status === 'released') return { status: 409, body: { code: 'beta_operation_released', operation_id: operation.id } };
  let data;
  try { data = await contact(req, operation.feature, 'read', '/operations/' + operation.id, claimFor(operation, req.betaParticipant)); }
  catch { await require('./operator/holds').incident('operation',operation.id,'provider_failure');return pending(operation); }
  if (data.protocol !== 1 || data.operation_id !== operation.id || data.feature !== operation.feature || data.video_id !== operation.video_id
      || !Number.isFinite(data.duration_seconds) || data.duration_seconds <= 0 || data.duration_seconds > policy[operation.feature].maxSeconds) return pending(operation);
  if (data.status !== 'done' || !data.job || typeof data.job !== 'object') return pending(operation);
  let body;
  if (operation.feature === 'lecture_source') {
    if (data.job.video_id !== operation.video_id || data.job.status !== 'completed'
        || !['formatted', 'fast'].includes(data.job.mode)) return pending(operation);
    // Fetch only from the operation/owner-bound endpoint. No new processing.
    for (const kind of ['raw', 'cleaned']) {
      const response = await requestUpstream(null, BASE + '/internal/beta/video/operations/' + operation.id + '/transcript?kind=' + kind,
        { headers: admission(req, operation.feature, 'read', claimFor(operation, req.betaParticipant)), redirect: 'error' },
        { timeoutMs: 30000, retries: 0, maxBytes: 1024 * 1024 });
      if (!response.ok) return pending(operation);
      const content = await response.text();
      if (!content.trim()) return pending(operation);
      await cache.saveTranscript(nativeJob(operation), kind, content, { videoId: operation.video_id, language: operation.source_options.language,
        mode: data.job.mode, formatVersion: 'beta-video-v1', title: String(data.job.title || '').slice(0, 200),
        detectedLanguage: typeof data.job.detected_language === 'string' ? data.job.detected_language.slice(0, 20) : null });
    }
    body = { job_id: nativeJob(operation), status: 'completed', stage: 'completed', progress_percent: 100,
      video_id: operation.video_id, youtube_url: 'https://www.youtube.com/watch?v=' + operation.video_id,
      language: operation.source_options.language, mode: data.job.mode,
      result: { has_raw: true, has_cleaned: true }, operation_id: operation.id };
    await appStore.saveJob(req.user, { ...body, request: { youtube_url: body.youtube_url, language: body.language, clean: operation.source_options.clean } });
  } else {
    if (typeof data.job.id !== 'string' || !/^[a-f0-9]{32}$/.test(data.job.id) || data.job.video_id !== operation.video_id) return pending(operation);
    if (req.user.early_access_trial && data.job.id !== operation.id.replaceAll('-', '')) return pending(operation);
    body = { id: operation.id.replaceAll('-', ''), video_id: operation.video_id, status: 'done',
      job: { id: data.job.id, video_id: operation.video_id, status: data.job.status }, operation_id: operation.id };
  }
  try {
    await ledger.transition({ participantId: req.betaParticipant.id, operationId: operation.id, action: 'commit',
      receipt: { status: 200, body, context: { kind: 'video', video_id: operation.video_id, feature: operation.feature } } });
  } catch {
    const row = (await db.readQuery('SELECT http_status,body FROM beta_operation_results WHERE participant_id=$1 AND operation_id=$2', [req.betaParticipant.id, operation.id])).rows[0];
    if (row) return { status: row.http_status, body: row.body };
    return pending(operation);
  }
  return { status: 200, body };
}

async function submit(req, feature, videoId, options) {
  if (!videoEnabled()) fail('beta_launch_pending');
  if (req.user.early_access_trial) {
    const boundary = require('./spend/contracts').boundaries[feature];
    const pricing = await spend.profile({query: db.readQuery}, boundary);
    await producer.assertReady(boundary, pricing, req.user);
  }
  // Inspect before quota reservation or any paid provider/worker operation.
  const metadata = await contact(req, feature, 'inspect', '/inspect', { video_id: videoId,
    max_seconds: policy[feature].maxSeconds, trial_expires_at: new Date(req.betaParticipant.expires_at).getTime() / 1000 }, { method: 'POST', body: '{}' });
  if (metadata.protocol !== 1 || metadata.authority !== 'youtube-extractor-v1' || metadata.live_status !== 'not_live'
      || metadata.video_id !== videoId || !Number.isFinite(metadata.duration_seconds) || metadata.duration_seconds <= 0
      || metadata.duration_seconds > policy[feature].maxSeconds) fail('beta_invalid_source');
  const { operation } = await ledger.reserve({ participantId: req.betaParticipant.id, feature, videoId,
    durationSeconds: metadata.duration_seconds, sourceOptions: options, key: req.get('Idempotency-Key'),
    requestHash: createHash('sha256').update(JSON.stringify([videoId, options.language, options.clean])).digest('hex') });
  if (operation.status !== 'reserved') return recover(req, operation);
  if (!videoEnabled()) fail('beta_launch_pending');
  let dispatch;
  try { dispatch = await ledger.transition({ participantId: req.betaParticipant.id, operationId: operation.id, action: 'dispatch' }); }
  catch (error) {
    if (error.code === 'beta_operation_conflict') return recover(req, await readOperation(req.betaParticipant.id, operation.id));
    throw error;
  }
  if (!dispatch.changed) return recover(req, dispatch.operation);
  try {
    if (!videoEnabled()) return pending(operation);
    const claim = claimFor(operation, req.betaParticipant);
    const trial = req.user.early_access_trial;
    const grant = await spend.take(req.betaParticipant.id, operation.id, trial
      ? producer.dispatch(req.betaParticipant.id, require('../lectureStudy/validation').fingerprint({claim,options})) : {});
    await contact(req, feature, 'admit', trial ? producer.paths[require('./spend/contracts').boundaries[feature]].slice('/internal/beta/video'.length) : '/operations',
      trial ? { ...claim, participant_id:req.betaParticipant.id, account_trial:true,
        ...(feature==='visual_source'?{kind:'trial_visual'}:{}) } : claim,
      { method: 'POST', body: JSON.stringify(options), ...(trial ? {headers: producer.header(grant)} : {}) });
  } catch {
    try { await ledger.transition({ participantId: req.betaParticipant.id, operationId: operation.id, action: 'uncertain' }); }
    catch { /* A durable dispatch remains fenced even if acknowledgement is lost. */ }
  }
  return recover(req, await readOperation(req.betaParticipant.id, operation.id));
}

async function readResult(req, operationId) { return recover(req, await readOperation(req.betaParticipant.id, operationId)); }
async function list(req, feature) {
  const row = (await db.readQuery("SELECT * FROM beta_operations WHERE participant_id=$1 AND feature=$2 AND status <> 'released'", [req.betaParticipant.id, feature])).rows[0];
  return row ? [await recover(req, row)] : [];
}
const send = (res, result) => !res.destroyed && !res.headersSent && res.status(result.status).json(result.body);
module.exports = { submit, readResult, list, readOperation, recover, legacyHeaders, features, send,
  // Server-only recovery readers: fixed owned GET endpoints, no admission,
  // duration inspection, inference, requeue or quota settlement.
  lookup: (req,operation) => contact(req,operation.feature,'read','/operations/'+operation.id,claimFor(operation,req.betaParticipant)),
  async transcript(req,operation,kind){
    if(!['raw','cleaned'].includes(kind))fail('beta_invalid_operation');
    const response=await requestUpstream(null,BASE+'/internal/beta/video/operations/'+operation.id+'/transcript?kind='+kind,
      {headers:admission(req,operation.feature,'read',claimFor(operation,req.betaParticipant)),redirect:'error'},
      {timeoutMs:30000,retries:0,maxBytes:1024*1024});
    if(!response.ok)fail('beta_artifact_unavailable');
    const text=await response.text();if(!text.trim())fail('beta_artifact_unavailable');return text;
  },
  sendError(res, error) {
    if (error.code === 'beta_invalid_source') return res.status(400).json({ code: error.code, error: 'A verified non-live video within the duration limit is required' });
    return sendError(res, error);
  },
  async classify(req) { req.betaParticipant ||= await ledger.findParticipant(req.user); return req.betaParticipant; } };
