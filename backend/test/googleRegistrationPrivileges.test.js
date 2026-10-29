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
    GRANT SELECT ON app_users TO edufusion_backend_runtime;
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

const learner = (overrides = {}) => ({ display_name: 'New Learner', education_level: 'university', age_band: '18_24', gender: 'female', ...overrides });
const academicCounts = async () => (await database.query(
  'SELECT (SELECT count(*)::int FROM students) AS students, (SELECT count(*)::int FROM enrollments) AS enrollments')).rows[0];
const learnerCount = async () => (await database.query("SELECT count(*)::int AS n FROM app_users WHERE role='learner'")).rows[0].n;

test('restricted runtime completes Google sign-up as a public learner, never a student', async () => {
  const before = await academicCounts();
  const flow = await begin('signup', 'new-learner-subject');
  assert.equal(flow.callback.headers.location, '/auth/google/complete');
  const created = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(learner());
  assert.equal(created.status, 201);
  assert.equal(created.body.user.role, 'learner');
  assert.equal(created.body.user.display_name, 'New Learner');
  assert.equal(created.body.user.id_student, undefined);
  assert.ok(created.headers['set-cookie'].some((value) => value.startsWith('ef_session=')));
  assert.deepEqual(await academicCounts(), before);
  const account = (await database.query(
    `SELECT u.role, u.password_hash, lp.email, lp.education_level, lp.age_band, lp.gender
       FROM app_users u JOIN learner_profiles lp ON lp.app_user_id = u.id WHERE u.id = $1`, [created.body.user.id])).rows[0];
  assert.deepEqual(account, { role: 'learner', password_hash: '!', email: 'new@example.edu', education_level: 'university', age_band: '18_24', gender: 'female' });
  const identity = (await database.query('SELECT student_id,app_user_id,email_verified FROM auth_identities WHERE provider_subject=$1', ['new-learner-subject'])).rows[0];
  assert.equal(identity.student_id, null); assert.equal(Number(identity.app_user_id), Number(created.body.user.id)); assert.equal(identity.email_verified, true);
  const replay = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(learner());
  assert.equal(replay.status, 410);
  const login = await begin('login', 'new-learner-subject');
  assert.equal(login.callback.headers.location, '/dashboard');
  const privileges = (await database.query("SELECT has_table_privilege(current_user,'students','INSERT') AS students, has_table_privilege(current_user,'app_users','INSERT') AS users")).rows[0];
  assert.deepEqual(privileges, { students: false, users: false });
});

test('learner sign-up needs only a name and education level; age and gender are optional', async () => {
  const flow = await begin('signup', 'minimal-learner-subject');
  const created = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie))
    .send({ display_name: 'Minimal', education_level: 'self_learner' });
  assert.equal(created.status, 201);
  const row = (await database.query('SELECT age_band, gender FROM learner_profiles WHERE app_user_id=$1', [created.body.user.id])).rows[0];
  assert.deepEqual(row, { age_band: null, gender: null });
  let index = 0;
  for (const body of [{ education_level: 'school' }, { display_name: 'X', education_level: 'phd' }, { display_name: 'X', education_level: 'school', gender: 'other' }]) {
    const again = await begin('signup', `invalid-learner-${index++}`);
    const response = await request(app).post('/api/auth/google/complete-signup').set(headers(again.cookie)).send(body);
    assert.equal(response.status, 400);
  }
});

test('a database permission failure returns 503, preserves the flow and creates no partial account', async () => {
  const flow = await begin('signup', 'temporarily-denied-subject');
  const signature = 'public.edufusion_register_learner(TEXT,TEXT,TEXT,TEXT,TEXT)';
  const before = await learnerCount();
  await database.exec(`RESET ROLE; REVOKE EXECUTE ON FUNCTION ${signature} FROM edufusion_backend_runtime; SET ROLE edufusion_backend_runtime;`);
  try {
    const response = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(learner());
    assert.equal(response.status, 503); assert.equal(response.body.code, 'unavailable');
    assert.equal(await learnerCount(), before);
    assert.equal((await request(app).get('/api/auth/google/pending').set('Cookie', flow.cookie)).status, 200);
  } finally {
    await database.exec(`RESET ROLE; GRANT EXECUTE ON FUNCTION ${signature} TO edufusion_backend_runtime; SET ROLE edufusion_backend_runtime;`);
  }
  const retried = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(learner());
  assert.equal(retried.status, 201);
});

test('Google sign-up never touches an existing student, even with the same email or a student ID', async () => {
  const original = (await database.query('SELECT * FROM students WHERE id_student=501')).rows[0];
  const enrollments = (await database.query('SELECT * FROM enrollments WHERE id_student=501 ORDER BY id')).rows;
  const flow = await begin('signup', 'same-email-subject');
  const response = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send({ ...learner(), id_student: 501, pin: 'x' });
  assert.equal(response.status, 201); assert.equal(response.body.user.role, 'learner');
  assert.deepEqual((await database.query('SELECT * FROM students WHERE id_student=501')).rows[0], original);
  assert.deepEqual((await database.query('SELECT * FROM enrollments WHERE id_student=501 ORDER BY id')).rows, enrollments);
});

test('identity collision rolls back the learner and flow consumption together', async () => {
  const flow = await begin('signup', 'racing-subject');
  await linkIdentity({ role: 'student', id_student: 501 }, { provider: 'google', subject: 'racing-subject', email: 'new@example.edu' });
  const before = await learnerCount();
  const response = await request(app).post('/api/auth/google/complete-signup').set(headers(flow.cookie)).send(learner());
  assert.equal(response.status, 409); assert.equal(response.body.code, 'google_already_linked');
  assert.equal(await learnerCount(), before);
  assert.equal((await database.query('SELECT count(*)::int AS n FROM learner_profiles lp LEFT JOIN app_users u ON u.id=lp.app_user_id WHERE u.id IS NULL')).rows[0].n, 0);
  assert.equal((await request(app).get('/api/auth/google/pending').set('Cookie', flow.cookie)).status, 200);
});

test('learner operation is not executable by PUBLIC or unrelated roles, and cannot mint other roles', async () => {
  await database.exec('SET ROLE unrelated_runtime');
  try {
    await assert.rejects(database.query("SELECT public.edufusion_register_learner('Name','a@b.co','school',NULL,NULL)"), { code: '42501' });
  } finally { await database.exec('SET ROLE edufusion_backend_runtime'); }
  const fn = (await database.query("SELECT prosecdef,proconfig,pg_get_function_arguments(oid) AS arguments FROM pg_proc WHERE proname='edufusion_register_learner'")).rows[0];
  assert.equal(fn.prosecdef, true);
  assert.ok(fn.proconfig.includes('search_path=pg_catalog, pg_temp'));
  assert.doesNotMatch(fn.arguments, /role|password|is_active|student/);
  await assert.rejects(database.query("SELECT public.edufusion_register_learner('Name','a@b.co','school','0-35',NULL)"), { code: '22023' });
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
