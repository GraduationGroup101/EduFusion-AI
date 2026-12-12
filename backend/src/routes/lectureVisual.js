// Visual study notes from LectureScribe, for each signed-in student.
//
// LectureScribe makes them from a YouTube lecture: the lecturer's explanation written out, the slides he explained
// on with lettered pins, takeaways and questions, and a PDF. It identifies the student by the gateway key and an
// opaque digest of the account (gatewayHeaders), so each student sees only their own requests and notes.
//
// The reader is LectureScribe's own page, served here under /api/lecture-scribe/visual so that it runs on this
// origin with the student's session cookie: its HTML points at the files under /front/ and the API under
// /visual-notes/ through this prefix (LectureScribe reads the prefix from <meta name="vn-base">).
const express = require('express');
const { authenticate } = require('../middleware/auth');
const { aiLimiter, learnerBudget } = require('../middleware/limits');
const lectureBudget = learnerBudget('lecture');
const { text, object, choice, badRequest } = require('../lib/validation');
const { requestUpstream, readJson, upstreamStatus, sendError } = require('../lib/upstream');
const { LECTURESCRIBE_BASE: BASE, videoId, gatewayHeaders } = require('../lib/lectureScribe');
const betaVideo = require('../beta/video');
const freeTier = require('../freeTier');

const router = express.Router();
const PREFIX = '/api/lecture-scribe/visual';
const REQUEST_ID = /^[a-f0-9]{32}$/;
const JOB_ID = /^[a-f0-9]{32}$/;
const ASSET = /^[A-Za-z0-9_.-]{1,120}$/;
// Only the reader's own files: its page, scripts and styles, the vendored libraries and fonts, and the logo.
const FRONT_FILE = /^(?:visual-notes\/(?:reader\.(?:html|js|css)|i18n\.js)|styles\.css|logo\.svg|vendor\/(?:fonts|katex|mermaid)\/[A-Za-z0-9_./-]{1,160})$/;
const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'];
const MB = 1024 * 1024;

router.use(authenticate);
// Free tier: Visual Notes are closed. Status and the (empty) list answer
// locally; nothing else, including reader assets and PDF exports, is relayed.
router.use((req, res, next) => {
  if (!freeTier.closed(req)) return next();
  if (req.method === 'GET' && req.path === '/status') return res.json({ enabled: false, worker_online: false, pdf: false });
  if (req.method === 'GET' && req.path === '/requests') return res.json({ requests: [] });
  return freeTier.deny(res);
});

const headers = (req, extra = {}) => ({ ...gatewayHeaders(req.user), ...extra });
const upstream = (req, path, options = {}, limits = {}) =>
  requestUpstream(req, `${BASE}${path}`, { ...options, headers: { ...headers(req, options.headers),
    ...(options.method === 'POST' && process.env.PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED === 'true'
      ? betaVideo.legacyHeaders(req, 'visual_source') : {}) } }, { timeoutMs: 30000, ...limits });

// LectureScribe's JSON answer, relayed with its status; its outages and credential problems become generic errors.
const relayJson = async (res, response) => {
  if (response.status >= 500 || [401, 403].includes(response.status)) {
    return res.status(response.status >= 500 ? 503 : upstreamStatus(response.status))
      .json({ error: 'Visual notes are temporarily unavailable. Please try again.' });
  }
  const body = await readJson(response);
  if (!response.ok) {
    const message = [body?.detail, body?.error].find((value) => typeof value === 'string' && value.trim());
    return res.status(response.status).json({ error: message ? message.slice(0, 300) : 'Visual notes could not do this.' });
  }
  return res.status(response.status).json(body);
};

// A file relayed as it came (a PDF, an image, a script), with its type and download name only.
const relayFile = async (res, response, cache = 'private, no-store') => {
  if (!response.ok) return res.status(response.status === 404 ? 404 : 502).json({ error: 'File not available' });
  res.status(200);
  for (const name of ['content-type', 'content-disposition']) {
    const value = response.headers.get(name);
    if (value) res.set(name, value);
  }
  res.set('Cache-Control', cache);
  return res.send(Buffer.from(await response.arrayBuffer()));
};

const validateLecture = (body) => {
  object(body);
  let url;
  try { url = new URL(text(body.youtube_url, 'YouTube URL', { max: 2048 })); }
  catch { throw badRequest('Enter an HTTPS YouTube URL'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !YOUTUBE_HOSTS.includes(url.hostname)) throw badRequest('Enter an HTTPS YouTube URL');
  const id = videoId(url.href);
  if (!id) throw badRequest('Enter a single YouTube video URL');
  const language = body.language ?? 'auto';
  choice(language, 'lecture language', ['auto', 'ar', 'en']);
  return { id, language };
};

// Whether visual notes are on, and whether the processing worker is working now.
router.get('/status', async (req, res) => {
  try {
    const response = await upstream(req, '/visual-notes/health', {}, { timeoutMs: 15000 });
    if (response.status === 404) return res.json({ enabled: false });
    if (!response.ok) return res.status(503).json({ enabled: false, error: 'Visual notes are temporarily unavailable.' });
    const health = await readJson(response);
    return res.json({ enabled: Boolean(health?.new_notes), worker_online: Boolean(health?.worker?.online), pdf: Boolean(health?.export_pdf) });
  } catch (error) { return sendError(res, error); }
});

// This student's lectures: what is being made and what is ready.
router.get('/requests', async (req, res) => {
  try {
    if (await betaVideo.classify(req)) return res.json({ requests: (await betaVideo.list(req, 'visual_source')).map(result => result.body) });
    return await relayJson(res, await upstream(req, '/visual-notes/requests'));
  }
  catch (error) { return sendError(res, error, 'Unable to load your visual notes'); }
});

router.post('/requests', aiLimiter, lectureBudget, async (req, res) => {
  try {
    const { id, language } = validateLecture(req.body);
    if (req.betaParticipant) return betaVideo.send(res, await betaVideo.submit(req, 'visual_source', id, { language, clean: true }));
    const response = await upstream(req, '/visual-notes/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: `https://www.youtube.com/watch?v=${id}`, language, analysis: 'full' }) });
    return await relayJson(res, response);
  } catch (error) {
    if (req.betaParticipant) return betaVideo.sendError(res, error);
    return sendError(res, error);
  }
});

for (const action of ['cancel', 'retry']) {
  router.post(`/requests/:rid/${action}`, ...(action === 'retry' ? [lectureBudget] : []), async (req, res) => {
    try {
      if (!REQUEST_ID.test(req.params.rid)) return res.status(404).json({ error: 'Request not found' });
      if (await betaVideo.classify(req)) {
        const matches = await betaVideo.list(req, 'visual_source');
        const result = matches.find(result => result.body.id === req.params.rid);
        if (!result) return res.status(404).json({ error: 'Request not found' });
        return betaVideo.send(res, result);
      }
      return await relayJson(res, await upstream(req, `/visual-notes/requests/${req.params.rid}/${action}`, { method: 'POST' }));
    } catch (error) { return sendError(res, error); }
  });
}

// The notes of a finished lecture are assembled as a job of this student's; the reader opens that job.
router.post('/open', learnerBudget('ai'), async (req, res) => {
  try {
    object(req.body);
    const id = text(req.body.video_id, 'Lecture', { max: 11 });
    if (!/^[\w-]{11}$/.test(id)) throw badRequest('Unknown lecture');
    if (await betaVideo.classify(req)) {
      const result = (await betaVideo.list(req, 'visual_source')).find(result => result.body.video_id === id);
      if (!result) return res.status(404).json({ error: 'Notes not found' });
      return betaVideo.send(res, result.body.job ? { status: 200, body: result.body.job } : result);
    }
    return await relayJson(res, await upstream(req, '/visual-notes/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lecture: id }) }));
  } catch (error) { return sendError(res, error); }
});

// ---- the reader, served on this origin

async function ownsTrialReader(req, job) {
  if (!req.user.early_access_trial) return true;
  const { rows } = await require('../db').readQuery(`SELECT 1 FROM beta_operations o
    JOIN beta_operation_results r ON r.operation_id=o.id AND r.participant_id=o.participant_id
    WHERE o.participant_id=$1 AND o.feature='visual_source' AND o.status='committed' AND r.http_status=200
    AND r.body->'job'->>'id'=$2`, [req.user.trialParticipant.id, job]);
  return rows.length > 0;
}

router.get('/reader', async (req, res) => {
  try {
    const job = String(req.query.job || '');
    if (!JOB_ID.test(job) || !await ownsTrialReader(req,job)) return res.status(404).json({ error: 'Notes not found' });
    const response = await upstream(req, '/front/visual-notes/reader.html');
    if (!response.ok) return res.status(503).json({ error: 'Visual notes are temporarily unavailable.' });
    const html = (await response.text())
      .replaceAll('"/front/', `"${PREFIX}/front/`)
      .replace('<head>', `<head>\n    <meta name="vn-base" content="${PREFIX}">`);
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  } catch (error) { return sendError(res, error); }
});

router.get(/^\/front\/(.+)$/, async (req, res) => {
  try {
    const file = req.params[0];
    if (!FRONT_FILE.test(file) || file.includes('..')) return res.status(404).json({ error: 'Not found' });
    const query = new URLSearchParams(req.query).toString();
    const response = await upstream(req, `/front/${file}${query ? `?${query}` : ''}`, {}, { maxBytes: 8 * MB });
    return await relayFile(res, response, 'private, max-age=3600');
  } catch (error) { return sendError(res, error); }
});

router.get('/visual-notes/health', async (req, res) => {
  try { return await relayJson(res, await upstream(req, '/visual-notes/health', {}, { timeoutMs: 15000 })); }
  catch (error) { return sendError(res, error); }
});

router.get('/visual-notes/jobs/:job', async (req, res) => {
  try {
    if (!JOB_ID.test(req.params.job) || !await ownsTrialReader(req,req.params.job)) return res.status(404).json({ error: 'Notes not found' });
    return await relayJson(res, await upstream(req, `/visual-notes/jobs/${req.params.job}`));
  } catch (error) { return sendError(res, error); }
});

router.get('/visual-notes/jobs/:job/notes', async (req, res) => {
  try {
    if (!JOB_ID.test(req.params.job) || !await ownsTrialReader(req,req.params.job)) return res.status(404).json({ error: 'Notes not found' });
    const mode = req.query.mode === 'draft' ? 'draft' : 'final';
    return await relayJson(res, await upstream(req, `/visual-notes/jobs/${req.params.job}/notes?mode=${mode}`, {}, { maxBytes: 16 * MB }));
  } catch (error) { return sendError(res, error); }
});

router.get('/visual-notes/jobs/:job/assets/:name', async (req, res) => {
  try {
    if (!JOB_ID.test(req.params.job) || !ASSET.test(req.params.name) || !await ownsTrialReader(req,req.params.job)) return res.status(404).json({ error: 'Not found' });
    const response = await upstream(req, `/visual-notes/jobs/${req.params.job}/assets/${encodeURIComponent(req.params.name)}`, {}, { maxBytes: 8 * MB });
    return await relayFile(res, response, 'private, max-age=3600');
  } catch (error) { return sendError(res, error); }
});

for (const pdf of ['export.pdf', 'notes.pdf']) {
  router.get(`/visual-notes/jobs/:job/${pdf}`, async (req, res) => {
    try {
      if (!JOB_ID.test(req.params.job) || !await ownsTrialReader(req,req.params.job)) return res.status(404).json({ error: 'Not found' });
      const mode = req.query.mode === 'final' ? 'final' : 'draft';
      // Printing a long lecture takes a while; a PDF with its slides runs to a few megabytes.
      const response = await upstream(req, `/visual-notes/jobs/${req.params.job}/${pdf}?mode=${mode}`, {}, { timeoutMs: 170000, maxBytes: 48 * MB });
      return await relayFile(res, response);
    } catch (error) { return sendError(res, error, 'Unable to prepare the PDF'); }
  });
}

module.exports = router;
