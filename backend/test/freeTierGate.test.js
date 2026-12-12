// The monthly free tier's paid-closed boundary, exercised through the real app.
//
// Every provider is replaced by a recording global.fetch mock; nothing leaves
// the machine. Every approval, price and provider name below is a SYNTHETIC
// TEST FIXTURE, not a real rate. Google is a stub (setGoogleClientFactory) and
// the email/PIN sign-up mail goes to an in-memory sender.
require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { before, after, beforeEach, test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.DEMO_ADMIN_PASSWORD = 'test-admin-password';
process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
process.env.APP_ORIGIN = 'http://localhost:3000';
process.env.CHATBOT_API_URL = 'https://chatbot.test';
process.env.QUESTION_GENERATOR_API_URL = 'https://quiz.test';
process.env.LECTURESCRIBE_API_URL = 'https://lecturescribe.test';
process.env.EDUPREDICT_API_URL = 'https://edupredict.test';
process.env.ORAL_EXAM_ENABLED = 'true';
for (const key of ['ORAL_EXAM_API_KEY', 'ELEVENLABS_API_KEY', 'ELEVENLABS_EN_VOICE_ID', 'ELEVENLABS_AR_VOICE_ID']) process.env[key] = 'test-only';
const db = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { seed } = require('../scripts/seed');
const { registerStudentWithEnrollment } = require('../src/db/queries');
const { createSession } = require('../src/lib/session');
const { linkIdentity } = require('../src/db/identities');
const { setGoogleClientFactory } = require('../src/lib/googleOAuth');
const { setMailSender } = require('../src/lib/mailer');
const appStore = require('../src/db/appStore');
const lectureCache = require('../src/db/lectureCache');
const freeTier = require('../src/freeTier');
const realtime = require('../src/oralExam/realtime');
const app = require('../src/app');

const original = { query: db.pool.query, connect: db.pool.connect, fetch: global.fetch };
let database;
let tail = Promise.resolve();
const normalize = (result) => ({ rows: result.rows || [], rowCount: result.affectedRows || result.rows?.length || 0 });
const execute = async (sql, params = []) => (!params.length && sql.split(';').length > 2
  ? normalize((await database.exec(sql)).at(-1)) : normalize(await database.query(sql, params)));
const one = async (sql, params = []) => (await database.query(sql, params)).rows[0];

// Every call that would leave the machine is recorded and answered locally.
const upstream = [];
const providerCalls = () => upstream.map((call) => call.url);
const fakeProvider = async (input, options = {}) => {
  const url = String(input);
  if (url.startsWith('http://127.0.0.1')) return original.fetch(input, options);
  upstream.push({ url, method: options.method || 'GET' });
  if (url.startsWith('https://chatbot.test')) return new Response(JSON.stringify({ answer: 'Synthetic chatbot answer.' }));
  if (url.startsWith('https://quiz.test')) return new Response(JSON.stringify({ success: true, questions: 'Q1. Synthetic?' }));
  if (url.startsWith('https://lecturescribe.test') && url.endsWith('/jobs') && options.method === 'POST') {
    return new Response(JSON.stringify({ job_id: `synthetic-job-${upstream.length}`, status: 'queued' }), { status: 202 });
  }
  if (url.startsWith('https://lecturescribe.test')) return new Response(JSON.stringify({ status: 'queued', new_notes: true }));
  return new Response('{}', { status: 503 });
};

// Google sign-in stub: each authorization code maps to the claims it returns.
const issued = new Map();
setGoogleClientFactory(() => ({
  getToken: async ({ code }) => ({ tokens: { id_token: code } }),
  verifyIdToken: async ({ idToken }) => ({ getPayload: () => issued.get(idToken) }),
}));
const cookies = (response) => (response.headers['set-cookie'] || []).map((value) => value.split(';')[0]);
const sessionCookie = (response) => cookies(response).find((value) => value.startsWith('ef_session=')) || '';
const as = (cookie) => ({ Cookie: cookie, 'X-Requested-With': 'test' });
const startFlow = async (intent) => {
  const response = await request(app).post('/api/auth/google/start').set(as('')).send({ intent });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  const url = new URL(response.body.url);
  return { flowCookie: cookies(response).find((value) => value.startsWith('ef_oauth=')),
    state: url.searchParams.get('state'), nonce: url.searchParams.get('nonce') };
};
let codes = 0;
const googleCallback = (flow, claims) => {
  const code = `synthetic-code-${++codes}`;
  issued.set(code, { email_verified: true, nonce: flow.nonce, ...claims });
  return request(app).get(`/api/auth/google/callback?code=${code}&state=${encodeURIComponent(flow.state)}`).set('Cookie', flow.flowCookie);
};

const headersFor = async (user) => {
  let cookie;
  await createSession({ headers: {}, get: () => undefined }, { cookie: (name, value) => { cookie = `${name}=${value}`; } }, user);
  return as(cookie);
};
const registerLearner = async (email) => (await one(
  "SELECT public.edufusion_register_learner('Synthetic Learner', $1, 'university', NULL, NULL) AS id", [email])).id;
const verifiedLearner = async (email) => {
  const id = await registerLearner(email);
  await linkIdentity({ role: 'learner', id }, { provider: 'google', subject: `synthetic-${randomUUID()}`, email });
  return id;
};
const studentProfile = (id) => ({
  id_student: id, course_presentation_id: 1, pin: 'synthetic-pin-123', student_name: 'Synthetic Student',
  gender: 'F', disability: 'N', age_band: '0-35', highest_education: 'A Level or Equivalent', imd_band: '50-60%',
  region: 'Unknown', num_of_prev_attempts: 0, studied_credits: 60, date_registration: 0,
});

const accounts = {};
const H = {};
const VIDEO = 'dQw4w9WgXcQ';
const quiz = (headers) => request(app).post('/api/question-generator/generate').set(headers)
  .attach('file', Buffer.from('Routers forward packets between networks.'), 'notes.txt')
  .field('num_mcq', '1').field('num_tf', '0').field('num_essay', '0');

before(async () => {
  database = new PGlite();
  db.pool.query = execute;
  db.pool.connect = async () => {
    const previous = tail; let release;
    tail = new Promise((resolve) => { release = resolve; });
    await previous;
    return { query: execute, release };
  };
  global.fetch = fakeProvider;
  await migrate();
  await seed();

  // Created before the rollout cutoff: never in the cohort.
  accounts.preLearner = await verifiedLearner('pre-cutoff@learner.test');
  await one("SELECT public.free_tier_set_rollout(now())");

  // Created after the cutoff but outside the public-learner cohort.
  await registerStudentWithEnrollment(studentProfile(601));
  accounts.admin = (await one("SELECT id FROM app_users WHERE username='demo-admin'")).id;
  accounts.pilot = await verifiedLearner('pilot@learner.test');
  const campaign = randomUUID();
  await one("INSERT INTO beta_campaigns(id, name) VALUES ($1, 'Synthetic pilot') RETURNING id", [campaign]);
  await one(`INSERT INTO beta_participants(id, campaign_id, app_user_id, expires_at)
    VALUES ($1, $2, $3, now() + interval '7 days') RETURNING id`, [randomUUID(), campaign, accounts.pilot]);
  accounts.earlyAccess = (await one("SELECT public.edufusion_register_early_access_learner('Synthetic EA', 'ea@learner.test', 'university') AS id")).id;
  await one(`INSERT INTO beta_applications(id, campaign_id, name, email, education_level, intended_use, lang, status,
      decision_reserved, onboarding_authorized_by, account_user_id)
    VALUES ($1, $2, 'Synthetic EA', 'ea@learner.test', 'university', 'Synthetic intended use text', 'en', 'active', TRUE, $3, $4) RETURNING id`,
  [randomUUID(), campaign, accounts.admin, accounts.earlyAccess]);
  await linkIdentity({ role: 'learner', id: accounts.earlyAccess }, { provider: 'google', subject: 'synthetic-ea', email: 'ea@learner.test' });
  // A later conversion to a full account must not pull it into the cohort.
  await one('UPDATE app_users SET early_access_only = FALSE, is_active = TRUE WHERE id = $1 RETURNING id', [accounts.earlyAccess]);
  // A new learner with no verified identity: no entitlement and no legacy.
  accounts.pending = await registerLearner('unverified@learner.test');

  H.preLearner = await headersFor({ role: 'learner', id: accounts.preLearner });
  H.student = await headersFor({ role: 'student', id_student: 601 });
  H.admin = await headersFor({ role: 'admin', id: accounts.admin });
  H.pilot = await headersFor({ role: 'learner', id: accounts.pilot });
  H.earlyAccess = await headersFor({ role: 'learner', id: accounts.earlyAccess });
  H.pending = await headersFor({ role: 'learner', id: accounts.pending });
});

after(async () => {
  global.fetch = original.fetch;
  db.pool.query = original.query; db.pool.connect = original.connect;
  await database.close(); await db.pool.end();
});

beforeEach(async () => {
  upstream.length = 0;
  await database.query('DELETE FROM auth_rate_limits');
});

test('a new learner who signs up with verified Google is assigned at signup and stays assigned on relogin', async () => {
  process.env.GOOGLE_SIGNUP_ENABLED = 'true';
  try {
    const flow = await startFlow('signup');
    const callback = await googleCallback(flow, { sub: 'synthetic-new-sub', email: 'new@learner.test', name: 'New Learner' });
    assert.equal(callback.headers.location, '/auth/google/complete');
    const created = await request(app).post('/api/auth/google/complete-signup').set(as(flow.flowCookie))
      .send({ display_name: 'New Learner', education_level: 'secondary', age_band: 'under_18' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    accounts.cohort = created.body.user.id;
    // Assigned by the signup itself, before any other authenticated request.
    const row = await one('SELECT app_user_id, account_created_at FROM free_tier_assignments WHERE app_user_id = $1', [accounts.cohort]);
    assert.ok(row, 'the signup classified the account');
    assert.equal(Number(row.app_user_id), accounts.cohort);

    const relogin = await googleCallback(await startFlow('login'), { sub: 'synthetic-new-sub', email: 'new@learner.test' });
    assert.equal(relogin.headers.location, '/dashboard');
    H.cohort = as(sessionCookie(relogin));
    assert.equal((await request(app).get('/api/auth/me').set(H.cohort)).body.user.role, 'learner');
    assert.equal((await one('SELECT count(*)::int AS n FROM free_tier_assignments WHERE app_user_id = $1', [accounts.cohort])).n, 1);
    H.cohortSignup = as(sessionCookie(created));
    assert.deepEqual(providerCalls(), []);
  } finally { delete process.env.GOOGLE_SIGNUP_ENABLED; }
});

test('GET /api/usage/free is authenticated, owner-scoped and carries amounts only', async () => {
  assert.equal((await request(app).get('/api/usage/free')).status, 401);
  const usage = await request(app).get(`/api/usage/free?user=${accounts.preLearner}&app_user_id=${accounts.preLearner}`).set(H.cohort);
  assert.equal(usage.status, 200);
  assert.deepEqual(Object.keys(usage.body).sort(), ['available', 'features', 'period_start', 'renews_at', 'status']);
  assert.equal(usage.body.status, 'assigned');
  assert.equal(usage.body.available, false);
  assert.match(usage.body.period_start, /^\d{4}-\d{2}-01T00:00:00Z$/);
  assert.match(usage.body.renews_at, /^\d{4}-\d{2}-01T00:00:00Z$/);
  for (const feature of usage.body.features) {
    assert.deepEqual(Object.keys(feature).sort(), ['available', 'feature', 'limit', 'pending', 'used']);
    assert.equal(feature.limit, 0, feature.feature);
    assert.equal(feature.available, false, feature.feature);
  }
  assert.ok(usage.body.features.some((feature) => feature.feature === 'file_quiz'));
  assert.doesNotMatch(JSON.stringify(usage.body), /usd|micro|price|cost|rate|provider|profile|user|secret|key|_id/i);
  // Non-cohort accounts get an explicit not_applicable and nothing else.
  for (const who of ['preLearner', 'student', 'admin', 'pilot', 'earlyAccess']) {
    const other = await request(app).get('/api/usage/free').set(H[who]);
    assert.equal(other.status, 200, who);
    assert.deepEqual(other.body, { status: 'not_applicable' }, who);
  }
  const pending = await request(app).get('/api/usage/free').set(H.pending);
  assert.equal(pending.body.status, 'pending');
  assert.equal(pending.body.available, false);
  assert.deepEqual(pending.body.features, []);
  assert.deepEqual(providerCalls(), []);
});

// Every mounted route that could create paid work or contact a provider.
const costlyRoutes = (jobId) => {
  const id = randomUUID();
  const rid = 'a'.repeat(32);
  return [
    // Central deny (authenticate): POST/PUT/PATCH under the AI prefixes.
    ['post', '/api/chatbot/chat', { question: 'Explain routing', session_id: 'free' }, 'free_feature_unavailable'],
    ['post', '/api/chatbot/chat', { question: 'What is my risk?', mode: 'documents', document_ids: [] }, 'free_feature_unavailable'],
    ['post', '/api/chatbot/documents?filename=notes.txt', Buffer.from('synthetic document'), 'free_feature_unavailable'],
    ['post', `/api/chatbot/documents/from-lecture/${jobId}`, {}, 'free_feature_unavailable'],
    ['post', '/api/chatbot/shared/documents?filename=x.txt', Buffer.from('x'), 'free_feature_unavailable'],
    ['multipart', '/api/question-generator/generate', null, 'free_feature_unavailable'],
    ['post', '/api/lecture-scribe/jobs', { youtube_url: `https://www.youtube.com/watch?v=${VIDEO}`, language: 'en' }, 'free_feature_unavailable'],
    ['post', '/api/lecture-scribe/jobs', { youtube_url: 'https://youtu.be/aaaaaaaaaaa', clean: false }, 'free_feature_unavailable'],
    ['post', `/api/lecture-scribe/jobs/${jobId}/chat`, { question: 'Summarise' }, 'free_feature_unavailable'],
    ['post', `/api/lecture-scribe/jobs/${jobId}/quizzes`, { mcq: 2 }, 'free_feature_unavailable'],
    ['post', '/api/lecture-scribe/visual/requests', { youtube_url: `https://www.youtube.com/watch?v=${VIDEO}` }, 'free_feature_unavailable'],
    ['post', `/api/lecture-scribe/visual/requests/${rid}/retry`, {}, 'free_feature_unavailable'],
    ['post', `/api/lecture-scribe/visual/requests/${rid}/cancel`, {}, 'free_feature_unavailable'],
    ['post', '/api/lecture-scribe/visual/open', { video_id: VIDEO }, 'free_feature_unavailable'],
    ['post', '/api/lecture-study/lectures', { title: 'x', source: { kind: 'text', text: 'Packets travel. '.repeat(20) } }, 'free_feature_unavailable'],
    ['post', '/api/lecture-study/import', { job_id: jobId }, 'free_feature_unavailable'],
    ['post', `/api/lecture-study/lectures/${id}/messages`, { question: 'Why?' }, 'free_feature_unavailable'],
    ['post', `/api/lecture-study/lectures/${id}/quizzes`, { mcq: 1 }, 'free_feature_unavailable'],
    ['post', `/api/lecture-study/jobs/${id}/retry`, {}, 'free_feature_unavailable'],
    ['post', '/api/oral-exam/sessions', { language: 'en', source: { kind: 'text', title: 'N', text: 'Packets and routers. '.repeat(10) } }, 'free_feature_unavailable'],
    ['post', `/api/oral-exam/sessions/${id}/start`, {}, 'free_feature_unavailable'],
    ['post', `/api/oral-exam/sessions/${id}/end`, {}, 'free_feature_unavailable'],
    ['post', `/api/oral-exam/sessions/${id}/evaluation`, {}, 'free_feature_unavailable'],
    // Deny by default: a write route nobody listed is closed too.
    ['put', '/api/lecture-study/not-a-listed-route', {}, 'free_feature_unavailable'],
    ['patch', '/api/question-generator/not-a-listed-route', {}, 'free_feature_unavailable'],
    // GET/DELETE paths that would otherwise reach a provider or wake one.
    ['get', '/api/chatbot/health', null, 'free_feature_unavailable'],
    ['get', '/api/chatbot/documents', null, 'free_feature_unavailable'],
    ['get', `/api/chatbot/documents/${id}/content`, null, 'free_feature_unavailable'],
    ['get', '/api/chatbot/shared/documents', null, 'free_feature_unavailable'],
    ['delete', `/api/chatbot/documents/${id}`, null, 'free_feature_unavailable'],
    ['get', '/api/question-generator/health', null, 'free_feature_unavailable'],
    ['get', '/api/lecture-scribe/health', null, 'free_feature_unavailable'],
    ['get', '/api/lecture-scribe/visual/visual-notes/health', null, 'free_feature_unavailable'],
    ['get', `/api/lecture-scribe/visual/visual-notes/jobs/${rid}`, null, 'free_feature_unavailable'],
    ['get', `/api/lecture-scribe/visual/visual-notes/jobs/${rid}/notes`, null, 'free_feature_unavailable'],
    ['get', `/api/lecture-scribe/visual/visual-notes/jobs/${rid}/export.pdf`, null, 'free_feature_unavailable'],
    ['get', `/api/lecture-scribe/visual/reader?job=${rid}`, null, 'free_feature_unavailable'],
    ['get', '/api/lecture-scribe/visual/front/styles.css', null, 'free_feature_unavailable'],
    // Answered locally, without a provider (asserted below).
    ['get', '/api/lecture-scribe/jobs', null, 200],
    ['get', `/api/lecture-scribe/jobs/${jobId}`, null, 200],
    ['get', `/api/lecture-scribe/jobs/${jobId}/transcript?kind=raw`, null, 404],
    ['get', '/api/oral-exam/materials', null, 200],
    ['get', '/api/services/warm-up', null, 200],
    ['get', '/api/lecture-scribe/visual/requests', null, 200],
  ];
};
const send = (headers, [method, url, body]) => {
  if (method === 'multipart') return request(app).post(url).set(headers)
    .attach('file', Buffer.from('Routers forward packets.'), 'notes.txt').field('num_mcq', '1').field('num_tf', '0').field('num_essay', '0');
  const call = request(app)[method](url).set(headers);
  if (Buffer.isBuffer(body)) return call.set('Content-Type', 'application/octet-stream').send(body);
  return body ? call.send(body) : call;
};
const assertClosed = async (headers, label) => {
  // Daily learner budgets are not what is under test here.
  await database.query('DELETE FROM auth_rate_limits');
  // An unfinished job of this account: listing or opening it must not poll the provider.
  const jobId = `synthetic-pending-${randomUUID()}`;
  await appStore.saveJob({ role: 'learner', id: accounts.cohort }, { job_id: jobId, status: 'queued', video_id: 'bbbbbbbbbbb',
    language: 'auto', mode: 'formatted', request: { youtube_url: 'https://www.youtube.com/watch?v=bbbbbbbbbbb', clean: true, language: 'auto' },
    submitted_at: Math.floor(Date.now() / 1000) });
  for (const route of costlyRoutes(jobId)) {
    const response = await send(headers, route);
    const expected = route[3];
    if (typeof expected === 'string') {
      assert.equal(response.status, 403, `${label}: ${route[0]} ${route[1]} -> ${response.status} ${JSON.stringify(response.body)}`);
      assert.equal(response.body.code, expected, `${label}: ${route[0]} ${route[1]}`);
    } else assert.equal(response.status, expected, `${label}: ${route[0]} ${route[1]} -> ${response.status} ${JSON.stringify(response.body)}`);
    assert.deepEqual(providerCalls(), [], `${label}: ${route[0]} ${route[1]} reached a provider`);
  }
  const warm = await request(app).get('/api/services/warm-up').set(headers);
  assert.deepEqual(warm.body.started, []);
  assert.deepEqual((await request(app).get('/api/lecture-scribe/visual/requests').set(headers)).body, { requests: [] });
  // Status and capability reporting agree with the gate, without a provider.
  assert.deepEqual((await request(app).get('/api/lecture-scribe/tools/status').set(headers)).body, { enabled: false });
  assert.equal((await request(app).get('/api/lecture-scribe/visual/status').set(headers)).body.enabled, false);
  assert.equal((await request(app).get('/api/lecture-study/status').set(headers)).body.enabled, false);
  assert.equal((await request(app).get('/api/oral-exam/status').set(headers)).body.enabled, false);
  // The Oral Exam socket refuses the cohort at authentication.
  await assert.rejects(realtime.authenticate({ headers: { cookie: headers.Cookie } }), { code: 'free_feature_unavailable' });
  assert.deepEqual(providerCalls(), [], `${label}: a status or socket check reached a provider`);
  // Nothing was dispatched or reserved.
  assert.equal((await one('SELECT count(*)::int AS n FROM free_tier_operations')).n, 0);
};

test('every costly mounted route makes no provider call for the cohort under the default closed configuration', async () => {
  assert.deepEqual(await one('SELECT paused FROM free_tier_fund'), { paused: true });
  assert.equal((await one('SELECT count(*)::int AS n FROM free_tier_profiles')).n, 0);
  await assertClosed(H.cohort, 'relogin session');
  await assertClosed(H.cohortSignup, 'signup session');
});

test('a synthetic approved profile and an unpaused fund in the database still open nothing', async () => {
  await one("SELECT public.free_tier_set_paused(false, 'synthetic test window')");
  for (const feature of ['file_quiz', 'transcript', 'lecture_chat', 'lecture_quiz']) {
    await one(`SELECT public.free_tier_approve_profile($1, 'synthetic_provider', 100000, 2, 100000000,
      'SYNTHETIC-TEST-FIXTURE-NOT-A-REAL-RATE', 'synthetic-test-operator', clock_timestamp() + interval '7 days') AS id`, [feature]);
  }
  try {
    // The database alone would now report an allowance...
    const raw = (await one('SELECT public.free_tier_usage($1) AS u', [accounts.cohort])).u;
    assert.equal(raw.features.find((feature) => feature.feature === 'file_quiz').limit, 4);
    // ...but no adapter is verified in code, so the API reports zero and dispatches nothing.
    assert.deepEqual(freeTier.VERIFIED_ADAPTERS, {});
    const usage = (await request(app).get('/api/usage/free').set(H.cohort)).body;
    assert.ok(usage.features.every((feature) => feature.limit === 0 && feature.available === false));
    assert.equal(usage.available, false);
    await assertClosed(H.cohort, 'synthetic approval');
  } finally {
    await one("SELECT public.free_tier_set_paused(true, 'synthetic test closed')");
    await database.query('SELECT public.free_tier_revoke_profile(id) FROM free_tier_profiles WHERE revoked_at IS NULL');
  }
});

test('useful non-billed paths keep working for the cohort', async () => {
  const cohort = { role: 'learner', id: accounts.cohort };
  // Chat history is read and deleted locally, without the chatbot service.
  await appStore.appendExchange(cohort, 'free-history', 'Earlier question', { answer: 'Earlier answer' }, { scope: 'academic' });
  const history = await request(app).get('/api/chatbot/history/free-history').set(H.cohort);
  assert.equal(history.status, 200);
  assert.equal(history.body.messages.length, 2);
  // With the canonical chatbot identity service configured, the cohort still
  // never provisions a workspace there: history stays local and chat is denied.
  process.env.CHATBOT_IDENTITY_MODE = 'rs256';
  try {
    const canonical = await request(app).get('/api/chatbot/history/free-history').set(H.cohort);
    assert.equal(canonical.status, 200, JSON.stringify(canonical.body));
    assert.equal(canonical.body.messages.length, 2);
    const asked = await request(app).post('/api/chatbot/chat').set(H.cohort).send({ question: 'Explain routing', session_id: 'free-history' });
    assert.equal(asked.status, 403); assert.equal(asked.body.code, 'free_feature_unavailable');
  } finally { delete process.env.CHATBOT_IDENTITY_MODE; }
  assert.equal((await request(app).delete('/api/chatbot/history/free-history').set(H.cohort)).status, 200);

  // An owned, completed saved lecture is returned again; its stored transcript is readable.
  const jobId = `synthetic-done-${randomUUID()}`;
  await appStore.saveJob(cohort, { job_id: jobId, status: 'completed', video_id: VIDEO, language: 'auto', mode: 'formatted',
    request: { youtube_url: `https://www.youtube.com/watch?v=${VIDEO}`, clean: true, language: 'auto' }, submitted_at: 1, finished_at: 2 });
  await lectureCache.saveTranscript(jobId, 'cleaned', 'Synthetic stored transcript. '.repeat(10), { videoId: VIDEO, language: 'auto', mode: 'formatted', formatVersion: 'synthetic-1' });
  const again = await request(app).post('/api/lecture-scribe/jobs').set(H.cohort).send({ youtube_url: `https://youtu.be/${VIDEO}` });
  assert.equal(again.status, 200, JSON.stringify(again.body));
  assert.equal(again.body.job_id, jobId);
  const listed = await request(app).get('/api/lecture-scribe/jobs').set(H.cohort);
  assert.ok(listed.body.jobs.some((job) => job.job_id === jobId));
  const transcript = await request(app).get(`/api/lecture-scribe/jobs/${jobId}/transcript`).set(H.cohort);
  assert.equal(transcript.status, 200);
  assert.match(transcript.text, /Synthetic stored transcript/);
  assert.equal((await request(app).get(`/api/lecture-scribe/jobs/${jobId}/chat`).set(H.cohort)).status, 503); // tools are off on this server
  // Somebody else's stored copy is not this account's: it stays closed.
  const foreign = `synthetic-foreign-${randomUUID()}`;
  await appStore.saveJob({ role: 'learner', id: accounts.preLearner }, { job_id: foreign, status: 'completed', video_id: 'ccccccccccc',
    language: 'auto', mode: 'formatted', request: { youtube_url: 'https://www.youtube.com/watch?v=ccccccccccc', clean: true, language: 'auto' } });
  await lectureCache.saveTranscript(foreign, 'cleaned', 'Foreign transcript. '.repeat(10), { videoId: 'ccccccccccc', language: 'auto', mode: 'formatted', formatVersion: 'synthetic-1' });
  const borrowed = await request(app).post('/api/lecture-scribe/jobs').set(H.cohort).send({ youtube_url: 'https://www.youtube.com/watch?v=ccccccccccc' });
  assert.equal(borrowed.body.code, 'free_feature_unavailable');

  // Local extraction of an uploaded document.
  const extracted = await request(app).post('/api/oral-exam/materials/extract').set(H.cohort)
    .attach('file', Buffer.from('Packets and routers connect computers across a network. '.repeat(4)), 'notes.txt');
  assert.equal(extracted.status, 200, JSON.stringify(extracted.body));
  assert.match(JSON.stringify(extracted.body.material), /Packets and routers/);
  // Grading a saved quiz passes the gate (the learning database is not configured in this suite).
  const attempt = await request(app).post(`/api/lecture-study/quizzes/${randomUUID()}/attempts`).set(H.cohort).send({ answers: {} });
  assert.notEqual(attempt.body.code, 'free_feature_unavailable');
  // Existing oral sessions remain listable and deletable.
  assert.equal((await request(app).get('/api/oral-exam/sessions').set(H.cohort)).status, 200);
  assert.deepEqual(providerCalls(), []);
});

test('a new learner without a verified identity is denied, never routed to legacy', async () => {
  for (const route of [['multipart', '/api/question-generator/generate'], ['post', '/api/chatbot/chat', { question: 'Explain routing' }],
    ['post', '/api/lecture-scribe/jobs', { youtube_url: 'https://www.youtube.com/watch?v=ddddddddddd' }], ['get', '/api/chatbot/health']]) {
    const response = await send(H.pending, route);
    assert.equal(response.status, 403, route[1]);
    assert.equal(response.body.code, 'free_feature_unavailable', route[1]);
  }
  assert.equal((await one('SELECT count(*)::int AS n FROM free_tier_assignments WHERE app_user_id = $1', [accounts.pending])).n, 0);
  assert.deepEqual(providerCalls(), []);
});

test('accounts outside the cohort keep their existing behaviour', async () => {
  for (const who of ['preLearner', 'student', 'admin', 'earlyAccess']) {
    upstream.length = 0;
    const generated = await quiz(H[who]);
    assert.equal(generated.status, 200, `${who}: ${JSON.stringify(generated.body)}`);
    assert.ok(providerCalls().some((url) => url.startsWith('https://quiz.test')), `${who} reached the existing provider path`);
  }
  upstream.length = 0;
  const chat = await request(app).post('/api/chatbot/chat').set(H.preLearner).send({ question: 'Explain routing' });
  assert.equal(chat.status, 200); assert.equal(chat.body.answer, 'Synthetic chatbot answer.');
  // A pilot participant keeps its own (closed-launch) pilot contract, not the free tier's.
  const pilot = await quiz(H.pilot);
  assert.equal(pilot.status, 403); assert.equal(pilot.body.code, 'beta_launch_pending');
  for (const id of [accounts.preLearner, accounts.admin, accounts.pilot, accounts.earlyAccess]) {
    assert.equal((await one('SELECT public.free_tier_classify($1) AS s', [id])).s, 'not_applicable');
  }
  assert.equal((await one('SELECT count(*)::int AS n FROM free_tier_assignments WHERE app_user_id = ANY($1::bigint[])',
    [[accounts.preLearner, accounts.admin, accounts.pilot, accounts.earlyAccess]])).n, 0);
  assert.equal((await request(app).get('/api/lecture-scribe/tools/status').set(H.preLearner)).body.enabled, false);
  assert.equal((await request(app).get('/api/oral-exam/status').set(H.preLearner)).body.enabled, true);
});

test('email/PIN sign-up creates an institutional student outside the cohort', async () => {
  const outbox = [];
  setMailSender(async (message) => { outbox.push(message); });
  process.env.PIN_SIGNUP_ENABLED = 'true';
  const ajax = { 'X-Requested-With': 'test' };
  try {
    const assignments = (await one('SELECT count(*)::int AS n FROM free_tier_assignments')).n;
    const sent = await request(app).post('/api/auth/signup/email').set(ajax).send({ email: 'pin@student.test' });
    assert.equal(sent.status, 200);
    const browser = cookies(sent).find((value) => value.startsWith('ef_signup='));
    const code = outbox.at(-1).subject.match(/\d{6}/)[0];
    assert.equal((await request(app).post('/api/auth/signup/verify').set({ ...ajax, Cookie: browser }).send({ code })).status, 200);
    const created = await request(app).post('/api/auth/register-student').set({ ...ajax, Cookie: browser }).send(studentProfile(602));
    assert.equal(created.status, 201);
    const headers = as(sessionCookie(created));
    assert.deepEqual((await request(app).get('/api/usage/free').set(headers)).body, { status: 'not_applicable' });
    upstream.length = 0;
    assert.equal((await quiz(headers)).status, 200);
    assert.ok(providerCalls().some((url) => url.startsWith('https://quiz.test')));
    assert.equal((await one('SELECT count(*)::int AS n FROM free_tier_assignments')).n, assignments);
  } finally { delete process.env.PIN_SIGNUP_ENABLED; setMailSender(null); }
});

test('a classification failure fails closed for a learner; a missing 039 function means not deployed', async () => {
  const wrapped = db.pool.query;
  try {
    db.pool.query = async (sql, params) => {
      if (/free_tier_classify/.test(sql)) throw Object.assign(new Error('synthetic outage'), { code: '57P01' });
      return wrapped(sql, params);
    };
    const failed = await quiz(H.cohort);
    assert.equal(failed.status, 503); assert.equal(failed.body.code, 'free_tier_unavailable');
    const legacy = await quiz(H.preLearner);
    assert.equal(legacy.status, 503); assert.equal(legacy.body.code, 'free_tier_unavailable');
    assert.deepEqual(providerCalls(), []);
    // A missing classify function while the free-tier tables exist fails closed.
    let tablesPresent = true;
    db.pool.query = async (sql, params) => {
      if (/free_tier_classify/.test(sql)) throw Object.assign(new Error('function public.free_tier_classify(bigint) does not exist'), { code: '42883' });
      if (/to_regclass\('public\.free_tier_assignments'\)/.test(sql)) return { rows: [{ absent: !tablesPresent }], rowCount: 1 };
      return wrapped(sql, params);
    };
    assert.equal((await quiz(H.cohort)).body.code, 'free_tier_unavailable');
    assert.deepEqual(providerCalls(), []);
    // Migration 039 not applied at all: no cutoff can exist, legacy behaviour stays.
    tablesPresent = false;
    assert.equal((await quiz(H.preLearner)).status, 200);
    assert.ok(providerCalls().some((url) => url.startsWith('https://quiz.test')));
  } finally { db.pool.query = wrapped; }
});

test('staff accounts never run the classification query, so its failure cannot lock them out', async () => {
  const wrapped = db.pool.query;
  let classifyCalls = 0;
  try {
    db.pool.query = async (sql, params) => {
      if (/free_tier_classify/.test(sql)) { classifyCalls += 1; throw Object.assign(new Error('permission denied for function free_tier_classify'), { code: '42501' }); }
      return wrapped(sql, params);
    };
    upstream.length = 0;
    const staff = await quiz(H.admin);
    assert.equal(staff.status, 200, JSON.stringify(staff.body));
    assert.equal(classifyCalls, 0);
    assert.ok(providerCalls().some((url) => url.startsWith('https://quiz.test')));
    assert.equal(await freeTier.classify({ id: accounts.admin, role: 'advisor' }), 'not_applicable');
    assert.equal(classifyCalls, 0);
    upstream.length = 0;
    const learner = await quiz(H.cohort);
    assert.equal(learner.status, 503); assert.equal(learner.body.code, 'free_tier_unavailable');
    assert.deepEqual(providerCalls(), []);
    // A caller with no role (the realtime sweep) still classifies.
    await assert.rejects(freeTier.classify({ id: accounts.cohort }), { code: 'free_tier_unavailable' });
  } finally { db.pool.query = wrapped; }
});

test('unknown feature labels never select inherited adapters',()=>{
  for(const feature of ['constructor','toString','__proto__']){
    assert.deepEqual(freeTier.effective({feature,limit:20}),{feature,limit:0,used:0,pending:0,available:false});
  }
});
