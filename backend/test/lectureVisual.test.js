const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');

process.env.LECTURESCRIBE_API_URL = 'https://lecturescribe.internal.test';
process.env.LECTURESCRIBE_GATEWAY_KEY = 'synthetic-gateway-key-for-tests-0123456789';

function stub(path, exports) {
  const id = require.resolve(path);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
let signedIn;
stub('../src/middleware/auth', {
  authenticate: (req, res, next) => {
    if (!signedIn) return res.status(401).json({ error: 'Not signed in' });
    req.user = { role: 'student', id_student: 7, is_active: true };
    return next();
  },
  requireRole: () => (req, res, next) => next(),
});
stub('../src/middleware/limits', { aiLimiter: (req, res, next) => next(), learnerBudget: () => (req, res, next) => next() });

const app = express();
app.use(express.json());
app.use('/api/lecture-scribe/visual', require('../src/routes/lectureVisual'));

let calls, answer;
const JOB = 'a'.repeat(32);
beforeEach(() => {
  signedIn = true;
  calls = [];
  answer = () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
  global.fetch = async (url, options = {}) => { calls.push({ url: String(url), options }); return answer(String(url), options); };
});

test('a student must be signed in', async () => {
  signedIn = false;
  await request(app).get('/api/lecture-scribe/visual/requests').expect(401);
  assert.equal(calls.length, 0);
});

test('requests go to LectureScribe with the gateway key and an opaque account digest, never the student id', async () => {
  await request(app).get('/api/lecture-scribe/visual/requests').expect(200);
  const { url, options } = calls[0];
  assert.equal(url, 'https://lecturescribe.internal.test/visual-notes/requests');
  assert.equal(options.headers['X-Gateway-Key'], process.env.LECTURESCRIBE_GATEWAY_KEY);
  assert.match(options.headers['X-Gateway-User'], /^[a-f0-9]{40}$/);
  assert.doesNotMatch(JSON.stringify(options.headers), /"7"|id_student/);
});

test('a new lecture is sent as one canonical video with the paid explanation', async () => {
  await request(app).post('/api/lecture-scribe/visual/requests')
    .send({ youtube_url: 'https://youtu.be/ocqoZyY12GM?t=40', language: 'en' }).expect(200);
  const { url, options } = calls[0];
  assert.equal(url, 'https://lecturescribe.internal.test/visual-notes/requests');
  assert.equal(options.method, 'POST');
  assert.deepEqual(JSON.parse(options.body), { url: 'https://www.youtube.com/watch?v=ocqoZyY12GM', language: 'en', analysis: 'full' });
});

for (const body of [{ youtube_url: 'https://example.com/watch?v=ocqoZyY12GM' }, { youtube_url: 'http://youtu.be/ocqoZyY12GM' },
  { youtube_url: 'https://www.youtube.com/playlist?list=PL1' }, { youtube_url: 'https://youtu.be/ocqoZyY12GM', language: 'fr' }]) {
  test(`an invalid lecture is refused before LectureScribe: ${JSON.stringify(body)}`, async () => {
    await request(app).post('/api/lecture-scribe/visual/requests').send(body).expect(400);
    assert.equal(calls.length, 0);
  });
}

test("LectureScribe's refusal is relayed; its outage and credential problems are not", async () => {
  answer = () => new Response(JSON.stringify({ detail: 'You have 2 lectures in progress; wait for one to finish.' }), { status: 429 });
  const busy = await request(app).post('/api/lecture-scribe/visual/requests').send({ youtube_url: 'https://youtu.be/ocqoZyY12GM' }).expect(429);
  assert.match(busy.body.error, /in progress/);
  answer = () => new Response(JSON.stringify({ detail: 'Invalid gateway credentials' }), { status: 401 });
  const auth = await request(app).get('/api/lecture-scribe/visual/requests').expect(502);
  assert.doesNotMatch(auth.text, /gateway/i);
});

test('the reader page is served on this origin, pointing at this prefix', async () => {
  answer = () => new Response('<!doctype html><html><head>\n<link rel="stylesheet" href="/front/styles.css?v=1">'
    + '<script src="/front/visual-notes/reader.js?v=9"></script></head><body></body></html>', { status: 200 });
  const page = await request(app).get(`/api/lecture-scribe/visual/reader?job=${JOB}&embed=1`).expect(200);
  assert.match(page.headers['content-type'], /text\/html/);
  assert.match(page.text, /<meta name="vn-base" content="\/api\/lecture-scribe\/visual">/);
  assert.match(page.text, /href="\/api\/lecture-scribe\/visual\/front\/styles\.css\?v=1"/);
  assert.doesNotMatch(page.text, /"\/front\//);
  await request(app).get('/api/lecture-scribe/visual/reader?job=../etc').expect(404);
});

test('only the reader\'s own files are relayed', async () => {
  answer = () => new Response('body{}', { status: 200, headers: { 'content-type': 'text/css' } });
  const css = await request(app).get('/api/lecture-scribe/visual/front/visual-notes/reader.css?v=13').expect(200);
  assert.equal(calls[0].url, 'https://lecturescribe.internal.test/front/visual-notes/reader.css?v=13');
  assert.match(css.headers['content-type'], /text\/css/);
  for (const path of ['front/app.js', 'front/index.html', 'front/vendor/../app.js', 'front/visual-notes/try.html']) {
    await request(app).get(`/api/lecture-scribe/visual/${path}`).expect(404);
  }
  assert.equal(calls.length, 1);
});

test('notes, images and the PDF of a job are relayed under the prefix', async () => {
  answer = (url) => url.endsWith('.pdf?mode=draft')
    ? new Response(Buffer.from('%PDF-1.7'), { status: 200, headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="x.pdf"' } })
    : new Response(JSON.stringify({ chapters: [] }), { status: 200 });
  await request(app).get(`/api/lecture-scribe/visual/visual-notes/jobs/${JOB}/notes?mode=draft`).expect(200);
  assert.equal(calls[0].url, `https://lecturescribe.internal.test/visual-notes/jobs/${JOB}/notes?mode=draft`);
  const pdf = await request(app).get(`/api/lecture-scribe/visual/visual-notes/jobs/${JOB}/export.pdf?mode=draft`).expect(200);
  assert.equal(pdf.headers['content-type'], 'application/pdf');
  assert.match(pdf.headers['content-disposition'], /attachment/);
  await request(app).get(`/api/lecture-scribe/visual/visual-notes/jobs/${JOB}/assets/..%2Fsecret`).expect(404);
  await request(app).get('/api/lecture-scribe/visual/visual-notes/jobs/not-a-job/notes').expect(404);
});

test('opening a finished lecture asks LectureScribe for this student\'s notes job', async () => {
  await request(app).post('/api/lecture-scribe/visual/open').send({ video_id: 'ocqoZyY12GM' }).expect(200);
  assert.equal(calls[0].url, 'https://lecturescribe.internal.test/visual-notes/jobs');
  assert.deepEqual(JSON.parse(calls[0].options.body), { lecture: 'ocqoZyY12GM' });
  await request(app).post('/api/lecture-scribe/visual/open').send({ video_id: '../../x' }).expect(400);
});

test('status says when visual notes are switched off on the server', async () => {
  answer = () => new Response('{"detail":"Not Found"}', { status: 404 });
  assert.deepEqual((await request(app).get('/api/lecture-scribe/visual/status').expect(200)).body, { enabled: false });
  answer = () => new Response(JSON.stringify({ new_notes: true, worker: { online: true }, export_pdf: true }), { status: 200 });
  assert.deepEqual((await request(app).get('/api/lecture-scribe/visual/status').expect(200)).body, { enabled: true, worker_online: true, pdf: true });
});
