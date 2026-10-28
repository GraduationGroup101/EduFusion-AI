require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
const request = require('supertest');
process.env.NODE_ENV = 'test';
process.env.DEMO_ADMIN_PASSWORD = 'test-admin-password';
process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'synthetic-secret';
process.env.GOOGLE_SIGNUP_ENABLED = 'true';
process.env.APP_ORIGIN = 'http://localhost:3000';
const { pool } = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { seed } = require('../scripts/seed');
const { registerStudentWithEnrollment } = require('../src/db/queries');
const { setGoogleClientFactory } = require('../src/lib/googleOAuth');
const { linkIdentity } = require('../src/db/identities');
const app = require('../src/app');
let database;
const originalQuery = pool.query;
const originalConnect = pool.connect;
const normalize = (result) => ({ rows: result.rows || [], rowCount: result.rows?.length || result.affectedRows || 0 });
const execute = async (sql, params) => (!params?.length && sql.split(';').length > 2
  ? normalize((await database.exec(sql)).at(-1)) : normalize(await database.query(sql, params)));
const profile = (id) => ({ id_student: id, course_presentation_id: 1, pin: 'synthetic-pin-123', student_name: 'New Student',
  email: 'new@example.edu', gender: 'F', region: 'Unknown', highest_education: 'A Level or Equivalent', imd_band: '50-60%',
  age_band: '0-35', disability: 'N', num_of_prev_attempts: 0, studied_credits: 60, date_registration: 0 });
const headers = (cookie = '') => ({ 'X-Requested-With': 'test', Cookie: cookie });
const claims = new Map();
setGoogleClientFactory(() => ({ getToken: async ({ code }) => ({ tokens: { id_token: code } }),
  verifyIdToken: async ({ idToken }) => ({ getPayload: () => claims.get(idToken) }) }));
const begin = async (intent, subject) => {
  const started = await request(app).post('/api/auth/google/start').set(headers()).send({ intent });
  assert.equal(started.status, 200);
  const url = new URL(started.body.url);
  const cookie = started.headers['set-cookie'].map((value) => value.split(';')[0]).find((value) => value.startsWith('ef_oauth='));
  const code = `code-${claims.size}`;
  claims.set(code, { sub: subject, email: 'new@example.edu', email_verified: true, nonce: url.searchParams.get('nonce'), name: 'New Student' });
  const callback = await request(app).get(`/api/auth/google/callback?code=${code}&state=${url.searchParams.get('state')}`).set('Cookie', cookie);
  return { cookie, callback };
};

before(async () => {
  database = new PGlite();
  pool.query = execute;
  pool.connect = async () => ({ query: execute, release() {} });
  await database.exec('CREATE ROLE edufusion_backend_runtime NOLOGIN; CREATE ROLE unrelated_runtime NOLOGIN;');
  await migrate();
  await seed();
  await registerStudentWithEnrollment(profile(501));
  // Match the protected staging read/auth grants, not the migration owner's
  // privileges used by older tests. No academic INSERT or sequence grant.
  await database.exec(`GRANT SELECT ON course_presentations, academic_clocks, assessments, enrollments TO edufusion_backend_runtime;
    GRANT SELECT (id_student, student_name, email, pin_hash, pin_format, is_active, created_at) ON students TO edufusion_backend_runtime;
    SET ROLE edufusion_backend_runtime;`);
});
after(async () => { pool.query = originalQuery; pool.connect = originalConnect; await database.close(); await pool.end(); });

test('runtime remains unable to insert academic rows, change grades or use the enrollment sequence directly', async () => {
  assert.equal((await database.query('SELECT current_user')).rows[0].current_user, 'edufusion_backend_runtime');
  for (const sql of [
    "INSERT INTO students(id_student,student_name,pin_hash) VALUES(800,'forbidden','forbidden')",
    'INSERT INTO enrollments(id_student,course_presentation_id) VALUES(501,1)',
    "UPDATE enrollments SET final_result='Pass' WHERE id_student=501",
    'DELETE FROM students WHERE id_student=501',
    "SELECT nextval('enrollments_id_seq')",
  ]) await assert.rejects(database.query(sql), { code: '42501' });
});

test('unlinked Google sign-in stays blocked even with a matching existing student email', async () => {
  const { callback } = await begin('login', 'unlinked-subject');
  assert.equal(callback.status, 303);
  assert.equal(callback.headers.location, '/login?google_error=google_not_linked');
  assert.equal((await database.query('SELECT count(*)::int AS n FROM auth_identities')).rows[0].n, 0);
});

test('restricted runtime completes verified Google signup and signs in the new account without broad grants', async () => {
  const flow = await begin('signup', 'new-student-subject');
  assert.equal(flow.callback.headers.location, '/auth/google/complete');
  const created = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(profile(502));
  assert.equal(created.status, 201);
  assert.equal(created.body.user.id_student, 502);
  assert.ok(created.headers['set-cookie'].some((value) => value.startsWith('ef_session=')));
  const enrollment = (await database.query('SELECT final_result,date_unregistration FROM enrollments WHERE id_student=502')).rows[0];
  assert.deepEqual(enrollment, { final_result: 'Registered', date_unregistration: null });
  const identity = (await database.query('SELECT student_id,email_verified FROM auth_identities WHERE provider_subject=$1', ['new-student-subject'])).rows[0];
  assert.equal(identity.student_id, 502); assert.equal(identity.email_verified, true);
  const replay = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(profile(503));
  assert.equal(replay.status, 410);
  const login = await begin('login', 'new-student-subject');
  assert.equal(login.callback.headers.location, '/dashboard');
  assert.equal((await database.query("SELECT has_table_privilege(current_user,'students','INSERT') AS students,has_table_privilege(current_user,'enrollments','INSERT') AS enrollments")).rows[0].students, false);
});

test('a database permission failure returns 503, preserves the flow and creates no partial account', async () => {
  const flow = await begin('signup', 'temporarily-denied-subject');
  const signature = 'public.edufusion_register_student(INTEGER,INTEGER,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,INTEGER,INTEGER,TEXT,INTEGER)';
  await database.exec(`RESET ROLE; REVOKE EXECUTE ON FUNCTION ${signature} FROM edufusion_backend_runtime; SET ROLE edufusion_backend_runtime;`);
  try {
    const response = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(profile(506));
    assert.equal(response.status, 503); assert.equal(response.body.code, 'unavailable');
    assert.equal((await database.query('SELECT count(*)::int AS n FROM students WHERE id_student=506')).rows[0].n, 0);
    assert.equal((await database.query('SELECT count(*)::int AS n FROM enrollments WHERE id_student=506')).rows[0].n, 0);
    assert.equal((await request(app).get('/api/auth/google/pending').set('Cookie', flow.cookie)).status, 200);
  } finally {
    await database.exec(`RESET ROLE; GRANT EXECUTE ON FUNCTION ${signature} TO edufusion_backend_runtime; SET ROLE edufusion_backend_runtime;`);
  }
  const retried = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(profile(506));
  assert.equal(retried.status, 201);
});

test('an existing student ID cannot be overwritten or linked during signup', async () => {
  const original = (await database.query('SELECT pin_hash,email FROM students WHERE id_student=501')).rows[0];
  const flow = await begin('signup', 'existing-id-subject');
  const response = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(profile(501));
  assert.equal(response.status, 409); assert.equal(response.body.code, 'student_exists');
  assert.deepEqual((await database.query('SELECT pin_hash,email FROM students WHERE id_student=501')).rows[0], original);
  assert.equal((await database.query('SELECT count(*)::int AS n FROM auth_identities WHERE provider_subject=$1', ['existing-id-subject'])).rows[0].n, 0);
});

test('identity collision rolls back student, enrollment and flow consumption together', async () => {
  const flow = await begin('signup', 'racing-subject');
  await linkIdentity({ role: 'student', id_student: 501 }, { provider: 'google', subject: 'racing-subject', email: 'new@example.edu' });
  const response = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(profile(504));
  assert.equal(response.status, 409); assert.equal(response.body.code, 'google_already_linked');
  assert.equal((await database.query('SELECT count(*)::int AS n FROM students WHERE id_student=504')).rows[0].n, 0);
  assert.equal((await database.query('SELECT count(*)::int AS n FROM enrollments WHERE id_student=504')).rows[0].n, 0);
  assert.equal((await request(app).get('/api/auth/google/pending').set('Cookie', flow.cookie)).status, 200);
});

test('registration operation is not executable by PUBLIC or unrelated roles', async () => {
  await database.exec('SET ROLE unrelated_runtime');
  try {
    await assert.rejects(database.query(`SELECT * FROM public.edufusion_register_student(
      901,1,'Name',NULL,'hash','bcrypt','F','Unknown','A Level or Equivalent','50-60%','0-35',0,60,'N',0)`), { code: '42501' });
  } finally { await database.exec('SET ROLE edufusion_backend_runtime'); }
});

test('function rejects unavailable courses and does not expose grade or account-status parameters', async () => {
  const hash = (await database.query('SELECT pin_hash FROM students WHERE id_student=501')).rows[0].pin_hash;
  await assert.rejects(database.query(`SELECT * FROM public.edufusion_register_student(
    905,99999,'Name',NULL,$1,'bcrypt','F','Unknown','A Level or Equivalent','50-60%','0-35',0,60,'N',0)`, [hash]), { code: '22023' });
  assert.equal((await database.query('SELECT count(*)::int AS n FROM students WHERE id_student=905')).rows[0].n, 0);
  const fn = (await database.query("SELECT prosecdef,proconfig,pg_get_function_arguments(oid) AS arguments FROM pg_proc WHERE proname='edufusion_register_student'")).rows[0];
  assert.equal(fn.prosecdef, true);
  assert.ok(fn.proconfig.includes('search_path=pg_catalog, pg_temp'));
  assert.doesNotMatch(fn.arguments, /final_result|is_active|date_unregistration/);
});

// An attacker-controlled temporary relation must never replace a protected one.
test('registration ignores a caller-owned temporary table that shadows students', async () => {
  const hash = (await database.query('SELECT pin_hash FROM public.students WHERE id_student=501')).rows[0].pin_hash;
  await database.exec('CREATE TEMP TABLE students (id_student INTEGER)');
  try {
    const registered = await database.query(`SELECT * FROM public.edufusion_register_student(
      507,1,'Name',NULL,$1,'bcrypt','F','Unknown','A Level or Equivalent','50-60%','0-35',0,60,'N',0)`, [hash]);
    assert.equal(registered.rows[0].id_student, 507);
    assert.equal((await database.query('SELECT count(*)::int AS n FROM public.students WHERE id_student=507')).rows[0].n, 1);
    assert.equal((await database.query('SELECT count(*)::int AS n FROM pg_temp.students')).rows[0].n, 0);
  } finally { await database.exec('DROP TABLE pg_temp.students'); }
});
