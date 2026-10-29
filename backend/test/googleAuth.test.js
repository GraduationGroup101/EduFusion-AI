require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { before, after, beforeEach, test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.DEMO_ADMIN_PASSWORD = 'test-admin-password';
process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
process.env.APP_ORIGIN = 'http://localhost:3000';
const { pool } = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { seed } = require('../scripts/seed');
const { registerStudentWithEnrollment } = require('../src/db/queries');
const { setGoogleClientFactory } = require('../src/lib/googleOAuth');
const { setMailSender } = require('../src/lib/mailer');
const app = require('../src/app');

let database;
const originalQuery = pool.query;
const originalConnect = pool.connect;
let transactionTail = Promise.resolve();
const normalize = (result) => ({ rows: result.rows || [], rowCount: result.rows?.length || result.affectedRows || 0 });
const execute = async (sql, params) => {
  if (!params?.length && sql.split(';').length > 2) return normalize((await database.exec(sql)).at(-1));
  return normalize(await database.query(sql, params));
};

// Google is replaced by a stub: each authorization code maps to the ID token
// claims the test wants Google to return.
const issued = new Map();
let googleDown = false;
setGoogleClientFactory(() => ({
  getToken: async ({ code }) => {
    if (googleDown) throw new Error('Google unavailable');
    return { tokens: { id_token: code } };
  },
  verifyIdToken: async ({ idToken, audience }) => {
    assert.equal(audience, process.env.GOOGLE_CLIENT_ID);
    const claims = issued.get(idToken);
    if (!claims) throw new Error('Invalid token');
    return { getPayload: () => claims };
  },
}));

const cookieOf = (response) => (response.headers['set-cookie'] || []).map((value) => value.split(';')[0]).join('; ');
const sessionCookie = (response) => (response.headers['set-cookie'] || []).map((value) => value.split(';')[0]).find((value) => value.startsWith('ef_session=')) || '';
const login = async (username, password) => cookieOf(await request(app).post('/api/auth/login').send({ username, password }));
const as = (cookie) => ({ Cookie: cookie, 'X-Requested-With': 'test' });
const profile = (id) => ({
  id_student: id, course_presentation_id: 1, pin: 'google-pin-123', student_name: 'Google Student',
  gender: 'F', disability: 'N', age_band: '0-35', highest_education: 'A Level or Equivalent', imd_band: '50-60%',
  region: 'Unknown', num_of_prev_attempts: 0, studied_credits: 60, date_registration: 0,
});

// Starts a flow like the page does and returns what the browser would hold.
const start = async (intent, { cookie = '', returnTo } = {}) => {
  const response = await request(app).post('/api/auth/google/start').set(as(cookie)).send({ intent, returnTo });
  if (response.status !== 200) return { response };
  const url = new URL(response.body.url);
  const flowCookie = (response.headers['set-cookie'] || []).map((value) => value.split(';')[0]).find((value) => value.startsWith('ef_oauth='));
  return { response, url, flowCookie, state: url.searchParams.get('state'), nonce: url.searchParams.get('nonce') };
};

let codes = 0;
const callback = (flow, claims = {}, { cookie = '', state = flow.state } = {}) => {
  const code = `code-${++codes}`;
  issued.set(code, { sub: 'google-sub-1', email: 'Student@Example.edu', email_verified: true, name: 'Google Student', nonce: flow.nonce, ...claims });
  return request(app).get(`/api/auth/google/callback?code=${code}&state=${encodeURIComponent(state)}`)
    .set('Cookie', [flow.flowCookie, cookie].filter(Boolean).join('; '));
};

before(async () => {
  database = new PGlite();
  pool.query = execute;
  pool.connect = async () => {
    const previous = transactionTail;
    let release;
    transactionTail = new Promise((resolve) => { release = resolve; });
    await previous;
    return { query: execute, release };
  };
  await migrate();
  await seed();
  await registerStudentWithEnrollment(profile(501));
});

beforeEach(() => {
  delete process.env.GOOGLE_SIGNUP_ENABLED;
  delete process.env.PIN_SIGNUP_ENABLED;
  delete process.env.GOOGLE_ALLOWED_DOMAINS;
  googleDown = false;
});

after(async () => {
  pool.query = originalQuery;
  pool.connect = originalConnect;
  await database.close();
  await pool.end();
});

test('providers report Google and the authorization URL uses PKCE, state and nonce', async () => {
  assert.deepEqual((await request(app).get('/api/auth/providers')).body, { google: true, google_signup: false, pin_signup: false });
  const flow = await start('login');
  assert.equal(flow.url.origin + flow.url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.equal(flow.url.searchParams.get('redirect_uri'), 'http://localhost:3000/api/auth/google/callback');
  assert.equal(flow.url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(flow.url.searchParams.get('scope'), 'openid email profile');
  assert.ok(flow.state && flow.nonce && flow.flowCookie);
  assert.match(flow.response.headers['set-cookie'][0], /HttpOnly/);
  const stored = (await database.query('SELECT state_hash, id_hash FROM oauth_flows')).rows;
  assert.ok(stored.every((row) => row.state_hash !== flow.state && !flow.flowCookie.includes(row.id_hash)));
});

test('starting a flow requires the same-origin header and a known intent', async () => {
  assert.equal((await request(app).post('/api/auth/google/start').send({ intent: 'login' })).status, 403);
  assert.equal((await start('takeover')).response.status, 400);
  assert.equal((await start('link')).response.status, 401);
  assert.equal((await start('signup')).response.body.code, 'signup_disabled');
});

test('an unlinked Google account cannot sign in and is never matched by email', async () => {
  await database.query("UPDATE students SET email='student@example.edu' WHERE id_student=501");
  const response = await callback(await start('login'));
  assert.equal(response.status, 303);
  assert.equal(response.headers.location, '/login?google_error=google_not_linked');
  assert.equal(sessionCookie(response), '');
});

test('a signed-in student links Google, then signs in with it and can reset the PIN', async () => {
  const pinSession = await login('501', 'google-pin-123');
  const linked = await callback(await start('link', { cookie: pinSession }), {}, { cookie: pinSession });
  assert.equal(linked.headers.location, '/dashboard/account?linked=google');
  const me = await request(app).get('/api/auth/me').set(as(pinSession));
  assert.deepEqual(me.body.linked_providers.map((item) => [item.provider, item.email]), [['google', 'student@example.edu']]);

  const signedIn = await callback(await start('login', { returnTo: '/dashboard/oral-exam' }));
  assert.equal(signedIn.headers.location, '/dashboard/oral-exam');
  const googleSession = sessionCookie(signedIn);
  assert.ok(googleSession);
  const profileResponse = await request(app).get('/api/auth/me').set(as(googleSession));
  assert.equal(profileResponse.body.user.id_student, 501);
  assert.equal(profileResponse.body.session.auth_method, 'google');
  assert.equal(profileResponse.body.session.recently_verified, true);

  // A fresh Google sign-in proves identity, so a forgotten PIN can be replaced.
  const changed = await request(app).post('/api/auth/change-credential').set(as(googleSession)).send({ new_secret: 'new-google-pin' });
  assert.equal(changed.status, 200);
  assert.equal((await request(app).get('/api/auth/me').set(as(pinSession))).status, 401);
  assert.equal((await request(app).post('/api/auth/login').send({ username: '501', password: 'new-google-pin' })).status, 200);
  await request(app).post('/api/auth/change-credential').set(as(googleSession)).send({ new_secret: 'google-pin-123' });
});

test('callbacks are single-use and bound to the browser, state and nonce', async () => {
  const flow = await start('login');
  assert.equal((await callback(flow)).status, 303);
  assert.equal((await callback(flow)).headers.location, '/login?google_error=flow_expired');

  const stolen = await start('login');
  assert.equal((await callback({ ...stolen, flowCookie: '' })).headers.location, '/login?google_error=flow_expired');
  assert.equal((await callback(await start('login'), {}, { state: 'forged-state' })).headers.location, '/login?google_error=flow_expired');
  assert.equal((await callback(await start('login'), { nonce: 'replayed-nonce' })).headers.location, '/login?google_error=flow_expired');
  assert.equal((await callback(await start('login'), { email_verified: false })).headers.location, '/login?google_error=email_unverified');
  googleDown = true;
  assert.equal((await callback(await start('login'))).headers.location, '/login?google_error=google_unavailable');
});

test('allowed domains are enforced from the verified claims', async () => {
  process.env.GOOGLE_ALLOWED_DOMAINS = 'example.edu';
  const flow = await start('login');
  assert.equal(flow.url.searchParams.get('hd'), 'example.edu');
  assert.equal((await callback(flow, { hd: undefined })).headers.location, '/login?google_error=domain_not_allowed');
  assert.equal((await callback(await start('login'), { hd: 'example.edu' })).status, 303);
  assert.notEqual((await callback(await start('login'), { hd: 'example.edu' })).headers.location, '/login?google_error=domain_not_allowed');
});

test('one Google account links to one EduFusion account; unsafe return paths are ignored', async () => {
  const admin = await login('demo-admin', 'test-admin-password');
  const response = await callback(await start('link', { cookie: admin }), {}, { cookie: admin });
  assert.equal(response.headers.location, '/dashboard/account?google_error=google_already_linked');
  const external = await callback(await start('login', { returnTo: '//evil.example/steal' }));
  assert.equal(external.headers.location, '/dashboard');
});

test('a disabled account cannot sign in with Google; unlinking stops Google sign-in', async () => {
  await database.query('UPDATE students SET is_active=false WHERE id_student=501');
  try {
    assert.equal((await callback(await start('login'))).headers.location, '/login?google_error=account_disabled');
  } finally { await database.query('UPDATE students SET is_active=true WHERE id_student=501'); }
  const session = await login('501', 'google-pin-123');
  assert.equal((await request(app).delete('/api/auth/google/link').set(as(session))).status, 200);
  assert.equal((await callback(await start('login'))).headers.location, '/login?google_error=google_not_linked');
});

test('a new Google account becomes a public learner who signs in with Google only', async () => {
  assert.equal((await callback(await start('login'), { sub: 'new-sub' })).headers.location, '/login?google_error=google_not_linked');
  process.env.GOOGLE_SIGNUP_ENABLED = 'true';
  // Only student-ID sign-up needs the academic course list.
  assert.equal((await request(app).get('/api/auth/registration-courses')).body.registration_enabled, false);
  const students = (await database.query('SELECT count(*)::int AS n FROM students')).rows[0].n;
  const flow = await start('signup');
  const response = await callback(flow, { sub: 'new-sub', email: 'new@example.edu', name: 'New Learner' });
  assert.equal(response.headers.location, '/auth/google/complete');
  assert.equal(sessionCookie(response), '');

  const browser = flow.flowCookie;
  assert.deepEqual((await request(app).get('/api/auth/google/pending').set('Cookie', browser)).body, { email: 'new@example.edu', name: 'New Learner' });
  const complete = (body) => request(app).post('/api/auth/google/complete-signup').set(as(browser)).send(body);
  const learner = { display_name: 'New Learner', education_level: 'secondary', age_band: 'under_18' };
  assert.equal((await request(app).post('/api/auth/google/complete-signup').set('Cookie', browser).send(learner)).status, 403);
  assert.equal((await complete({ ...learner, education_level: undefined })).status, 400);
  const created = await complete(learner);
  assert.equal(created.status, 201);
  assert.equal(created.body.user.role, 'learner');
  assert.equal((await database.query('SELECT count(*)::int AS n FROM students')).rows[0].n, students);
  const session = sessionCookie(created);
  const me = (await request(app).get('/api/auth/me').set(as(session))).body;
  assert.equal(me.session.auth_method, 'google');
  assert.deepEqual(me.user, { id: created.body.user.id, username: created.body.user.username, display_name: 'New Learner', role: 'learner' });
  assert.deepEqual(me.linked_providers.map((provider) => provider.provider), ['google']);
  assert.equal((await complete(learner)).status, 410);

  // No password sign-in, no password, and Google cannot be unlinked.
  for (const password of ['!', 'any-password-123']) {
    const attempt = await request(app).post('/api/auth/login').send({ username: created.body.user.username, password });
    assert.equal(attempt.status, 401);
  }
  const change = await request(app).post('/api/auth/change-credential').set(as(session)).send({ new_secret: 'a-new-password-123' });
  assert.equal(change.status, 403); assert.equal(change.body.code, 'google_only_account');
  assert.equal((await database.query('SELECT password_hash FROM app_users WHERE id=$1', [created.body.user.id])).rows[0].password_hash, '!');
  const unlink = await request(app).delete('/api/auth/google/link').set(as(session));
  assert.equal(unlink.status, 403); assert.equal(unlink.body.code, 'google_only_account');

  const again = await callback(await start('signup'), { sub: 'new-sub', email: 'new@example.edu' });
  assert.equal(again.headers.location, '/dashboard');
  assert.equal((await request(app).get('/api/auth/me').set(as(sessionCookie(again)))).body.user.role, 'learner');
});

test('password registration stays closed even when Google sign-up is enabled', async () => {
  process.env.GOOGLE_SIGNUP_ENABLED = 'true';
  assert.equal((await request(app).post('/api/auth/register-student').send(profile(510))).status, 403);
});

test('student-ID sign-up needs an emailed code, verifies it once and links the email to one account', async () => {
  const outbox = [];
  setMailSender(async (message) => { outbox.push(message); });
  const code = () => outbox.at(-1).subject.match(/\d{6}/)?.[0];
  const ajax = { 'X-Requested-With': 'test' };
  const flowCookie = (response) => (response.headers['set-cookie'] || []).map((value) => value.split(';')[0]).find((value) => value.startsWith('ef_signup=')) || '';
  try {
    assert.equal((await request(app).post('/api/auth/signup/email').set(ajax).send({ email: 'pin@example.edu' })).body.code, 'registration_closed');
    process.env.PIN_SIGNUP_ENABLED = 'true';
    assert.equal((await request(app).get('/api/auth/providers')).body.pin_signup, true);
    assert.equal((await request(app).post('/api/auth/signup/email').send({ email: 'pin@example.edu' })).body.code, 'csrf_rejected');
    assert.equal((await request(app).post('/api/auth/signup/email').set(ajax).send({ email: 'not-an-email' })).body.code, 'invalid_email');

    // Without a verified email, the account cannot be created at all.
    assert.equal((await request(app).post('/api/auth/register-student').set(ajax).send(profile(520))).body.code, 'email_unverified');

    const sent = await request(app).post('/api/auth/signup/email').set(ajax).send({ email: ' PIN@Example.edu ', lang: 'ar' });
    assert.equal(sent.status, 200);
    assert.equal(sent.body.email, 'pin@example.edu');
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0].to, 'pin@example.edu');
    assert.match(outbox[0].subject, /^\d{6} رمز التحقق/);
    const browser = flowCookie(sent);
    const stored = (await database.query("SELECT code_hash FROM email_verifications WHERE email='pin@example.edu'")).rows[0];
    assert.doesNotMatch(stored.code_hash, new RegExp(code()));
    assert.equal((await request(app).post('/api/auth/signup/email').set(ajax).send({ email: 'pin@example.edu' })).body.code, 'resend_too_soon');

    const verify = (value) => request(app).post('/api/auth/signup/verify').set({ ...ajax, Cookie: browser }).send({ code: value });
    const wrong = await verify(code() === '000000' ? '111111' : '000000');
    assert.equal(wrong.body.code, 'wrong_code');
    assert.equal(wrong.body.attempts_left, 4);
    assert.deepEqual((await verify(code())).body, { verified: true, email: 'pin@example.edu' });
    assert.equal((await verify(code())).body.code, 'code_expired');
    assert.deepEqual((await request(app).get('/api/auth/signup/pending').set('Cookie', browser)).body, { email: 'pin@example.edu' });

    const register = (body) => request(app).post('/api/auth/register-student').set({ ...ajax, Cookie: browser }).send(body);
    assert.equal((await register({ ...profile(520), pin: '123' })).status, 400);
    const created = await register({ ...profile(520), email: 'someone-else@example.edu' });
    assert.equal(created.status, 201);
    assert.equal(created.body.user.id_student, 520);
    const session = sessionCookie(created);
    assert.equal((await request(app).get('/api/auth/me').set(as(session))).body.linked_providers[0].email, 'pin@example.edu');
    assert.equal((await database.query('SELECT email FROM students WHERE id_student=520')).rows[0].email, 'pin@example.edu');
    assert.equal((await register(profile(521))).body.code, 'email_unverified');
    assert.equal((await request(app).post('/api/auth/login').send({ username: '520', password: 'google-pin-123' })).status, 200);

    // A registered address gets a notice, never a code, and the answer looks the same.
    await database.query("UPDATE email_verifications SET created_at = NOW() - INTERVAL '2 minutes'");
    const again = await request(app).post('/api/auth/signup/email').set(ajax).send({ email: 'pin@example.edu' });
    assert.equal(again.status, 200);
    assert.doesNotMatch(outbox.at(-1).subject, /\d{6}/);
    assert.match(outbox.at(-1).text, /already belongs to an account/);

    // Five wrong guesses end the code.
    const fresh = await request(app).post('/api/auth/signup/email').set(ajax).send({ email: 'guess@example.edu' });
    const guess = (value) => request(app).post('/api/auth/signup/verify').set({ ...ajax, Cookie: flowCookie(fresh) }).send({ code: value });
    const right = code();
    for (let i = 0; i < 5; i += 1) await guess(right === '999999' ? '888888' : '999999');
    assert.equal((await guess(right)).body.code, 'code_expired');
  } finally {
    setMailSender(null);
  }
});
