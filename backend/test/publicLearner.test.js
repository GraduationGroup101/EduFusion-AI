require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { before, after, beforeEach, test } = require('node:test');
const { randomUUID } = require('node:crypto');
const { PGlite } = require('@electric-sql/pglite');
const request = require('supertest');
process.env.NODE_ENV = 'test';
process.env.DEMO_ADMIN_PASSWORD = 'test-admin-password';
process.env.CHATBOT_API_URL = 'https://chatbot.test';
process.env.QUESTION_GENERATOR_API_URL = 'https://quiz.test';
process.env.LECTURESCRIBE_API_URL = 'https://lecturescribe.app';
process.env.EDUPREDICT_API_URL = 'https://edupredict.test';
process.env.ORAL_EXAM_ENABLED = 'true';
for (const key of ['ORAL_EXAM_API_KEY', 'ELEVENLABS_API_KEY', 'ELEVENLABS_EN_VOICE_ID', 'ELEVENLABS_AR_VOICE_ID']) process.env[key] = 'test-only';
const db = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { hashPin } = require('../src/lib/studentPin');
const { createSession } = require('../src/lib/session');
const { providerHeaders } = require('../src/lib/providerAuth');
const { linkIdentity } = require('../src/db/identities');
const app = require('../src/app');

const original = { query: db.pool.query, connect: db.pool.connect, fetch: global.fetch };
let database;
const upstream = [];
const sessions = {};
const learnerIds = {};

const headersFor = async (user) => {
  let cookie;
  await createSession({ headers: {}, get: () => undefined }, { cookie: (name, value) => { cookie = `${name}=${value}`; } }, user);
  return { Cookie: cookie, 'X-Requested-With': 'test' };
};
const as = (who) => sessions[who];
// Everything a person owns or can see, so tests can prove nothing changed.
const academicSnapshot = async () => {
  const rows = async (sql) => (await database.query(sql)).rows;
  return {
    students: await rows('SELECT id_student, student_name, email, pin_hash, pin_format, is_active FROM students ORDER BY id_student'),
    enrollments: await rows('SELECT * FROM enrollments ORDER BY id'),
    staff: await rows("SELECT id, username, password_hash, role, is_active FROM app_users WHERE role <> 'learner' ORDER BY id"),
    identities: await rows('SELECT provider, provider_subject, student_id, app_user_id FROM auth_identities WHERE student_id IS NOT NULL ORDER BY id'),
  };
};

before(async () => {
  database = await PGlite.create();
  db.pool.query = async (sql, params = []) => {
    const result = !params.length && sql.split(';').length > 2 ? (await database.exec(sql)).at(-1) : await database.query(sql, params);
    return { rows: result.rows || [], rowCount: result.affectedRows || result.rows?.length || 0 };
  };
  let tail = Promise.resolve();
  db.pool.connect = async () => { const previous = tail; let release; tail = new Promise((r) => { release = r; }); await previous; return { query: db.pool.query, release }; };

  // Build the database as it was before migration 021, with existing accounts
  // and data in it, then let the normal migrator apply 021 on top.
  const directory = path.join(__dirname, '../migrations');
  const files = (await fs.readdir(directory)).filter((file) => /^\d+.*\.sql$/.test(file)).sort();
  await database.exec('CREATE TABLE IF NOT EXISTS edufusion_schema_migrations(name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  for (const file of files.filter((name) => name < '021')) {
    await database.exec(await fs.readFile(path.join(directory, file), 'utf8'));
    await database.query('INSERT INTO edufusion_schema_migrations(name) VALUES($1)', [file]);
  }
  await require('../scripts/seed').seed();
  // Seed historical users directly because the current registration code needs
  // the account-only marker, which has not been migrated yet in this fixture.
  for (const id of [700, 701]) {
    await database.query(`INSERT INTO students(id_student,student_name,email,pin_hash,pin_format)
      VALUES ($1,$2,$3,$4,'bcrypt')`, [id, `Student ${id}`, `s${id}@example.edu`, await hashPin('student-pin-123')]);
    await database.query(`INSERT INTO enrollments(id_student,course_presentation_id,gender,region,highest_education,
      imd_band,age_band,disability,date_registration) VALUES ($1,1,'F','Unknown','A Level or Equivalent','50-60%','0-35','N',0)`, [id]);
  }
  await linkIdentity({ role: 'student', id_student: 701 }, { provider: 'google', subject: 'existing-google-student', email: 's701@example.edu' });
  const beforeMigration = await academicSnapshot();
  await migrate();
  assert.deepEqual(await academicSnapshot(), beforeMigration, 'migration 021 must not change existing accounts or data');
  assert.equal((await database.query("SELECT count(*)::int AS n FROM app_users WHERE role = 'learner'")).rows[0].n, 0);

  for (const [name, email] of [['A', 'a@learner.test'], ['B', 'b@learner.test']]) {
    learnerIds[name] = (await database.query("SELECT public.edufusion_register_learner($1, $2, 'university', NULL, NULL) AS id", [`Learner ${name}`, email])).rows[0].id;
    sessions[name] = await headersFor({ role: 'learner', id: learnerIds[name] });
  }
  sessions.student = await headersFor({ role: 'student', id_student: 700 });

  global.fetch = async (input, options = {}) => {
    const url = String(input);
    if (url.startsWith('http://127.0.0.1')) return original.fetch(input, options);
    upstream.push({ url, options });
    if (url.startsWith('https://edupredict.test')) return new Response('{"probability":0.1}');
    if (url.startsWith('https://chatbot.test')) return new Response(JSON.stringify({ answer: 'Routers forward packets.' }));
    if (url.startsWith('https://quiz.test')) return new Response(JSON.stringify({ questions: [{ type: 'mcq', question: 'What is a router?' }] }));
    if (url.endsWith('/jobs') && options.method === 'POST') return new Response(JSON.stringify({ job_id: `job-${upstream.length}`, status: 'queued' }), { status: 202 });
    if (url.includes('/jobs/')) return new Response(JSON.stringify({ job_id: url.split('/jobs/')[1].split(/[/?]/)[0], status: 'queued' }));
    return new Response('{}', { status: 503 });
  };
});

after(async () => {
  global.fetch = original.fetch;
  db.pool.query = original.query; db.pool.connect = original.connect;
  await database.close(); await db.pool.end();
});

beforeEach(async () => {
  upstream.length = 0;
  for (const key of Object.keys(process.env)) if (/^LEARNERS?_DAILY_/.test(key)) delete process.env[key];
  await database.query('DELETE FROM auth_rate_limits');
});

const quiz = (who) => request(app).post('/api/question-generator/generate').set(as(who))
  .attach('file', Buffer.from('Routers forward packets between networks.'), 'notes.txt').field('num_mcq', '1').field('num_tf', '0').field('num_essay', '0');

test('a learner uses the Academic Chatbot, and conversations stay with their owner', async () => {
  const sessionId = randomUUID();
  const asked = await request(app).post('/api/chatbot/chat').set(as('A')).send({ question: 'Explain routing', session_id: sessionId });
  assert.equal(asked.status, 200); assert.equal(asked.body.answer, 'Routers forward packets.');
  const call = upstream.find((entry) => entry.url.startsWith('https://chatbot.test'));
  assert.ok(call); assert.equal(call.options.headers['X-EduFusion-Role'], undefined);
  assert.equal((await request(app).get(`/api/chatbot/history/${sessionId}`).set(as('A'))).body.messages.length, 2);
  const other = await request(app).get(`/api/chatbot/history/${sessionId}`).set(as('B'));
  assert.equal(other.status, 200); assert.deepEqual(other.body.messages, []);
});

test('a learner generates a quiz; the provider never receives an academic role', async () => {
  const response = await quiz('A');
  assert.equal(response.status, 200); assert.equal(response.body.questions.length, 1);
  const call = upstream.find((entry) => entry.url.startsWith('https://quiz.test'));
  assert.equal(call.options.headers['X-EduFusion-Role'], undefined);
  assert.equal(call.options.headers['X-EduFusion-Student-Id'], undefined);
});

test('a learner transcribes a lecture with LectureScribe and only they can open it', async () => {
  const created = await request(app).post('/api/lecture-scribe/jobs').set(as('A')).send({ youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  assert.ok([200, 201, 202].includes(created.status), `unexpected ${created.status}`);
  const jobId = created.body.job_id;
  const mine = await request(app).get('/api/lecture-scribe/jobs').set(as('A'));
  assert.ok(mine.body.jobs.some((job) => job.job_id === jobId));
  const theirs = await request(app).get('/api/lecture-scribe/jobs').set(as('B'));
  assert.ok(!theirs.body.jobs.some((job) => job.job_id === jobId));
  assert.ok([403, 404].includes((await request(app).get(`/api/lecture-scribe/jobs/${jobId}`).set(as('B'))).status));
});

test('a learner creates an Oral Exam session that no one else can read or start', async () => {
  const body = { language: 'en', source: { kind: 'text', title: 'Networks', text: 'Packets and routers connect computers across a network. '.repeat(5) } };
  const created = await request(app).post('/api/oral-exam/sessions').set(as('A')).set('Idempotency-Key', randomUUID()).send(body);
  assert.equal(created.status, 201);
  const id = created.body.session.id;
  const row = (await database.query('SELECT owner_key, id_student, user_id FROM edufusion_oral_exam_sessions WHERE id=$1', [id])).rows[0];
  assert.deepEqual(row, { owner_key: `user:${learnerIds.A}`, id_student: null, user_id: Number(learnerIds.A) });
  assert.ok((await request(app).get('/api/oral-exam/sessions').set(as('A'))).body.sessions.some((session) => session.id === id));
  assert.ok(!(await request(app).get('/api/oral-exam/sessions').set(as('B'))).body.sessions.some((session) => session.id === id));
  for (const [method, url] of [['get', `/api/oral-exam/sessions/${id}`], ['post', `/api/oral-exam/sessions/${id}/start`], ['delete', `/api/oral-exam/sessions/${id}`]]) {
    assert.equal((await request(app)[method](url).set(as('B'))).status, 404);
  }
});

test('EduPredict is refused to learners by the backend, and no prediction is requested', async () => {
  for (const [method, url] of [
    ['get', '/api/student/prediction-data'], ['get', '/api/student/prediction'], ['post', '/api/student/prediction'],
    ['get', '/api/dashboard/student-summary'], ['get', '/api/dashboard/stats'], ['get', '/api/dashboard/predictions/recent'],
    ['get', '/api/admin/students/at-risk'], ['get', '/api/admin/students/700/prediction'], ['post', '/api/admin/predictions/run-demo'],
  ]) {
    const response = await request(app)[method](url).set(as('A')).send({});
    assert.equal(response.status, 403, `${method} ${url} returned ${response.status}`);
  }
  assert.throws(() => providerHeaders('edupredict', { role: 'learner', id: learnerIds.A, is_active: true }), { statusCode: 403 });
  assert.equal(upstream.some((entry) => entry.url.startsWith('https://edupredict.test')), false);
});

test('a learner cannot link a course or read academic records through lecture tools or the chatbot', async () => {
  const enrollment = (await database.query('SELECT id FROM enrollments WHERE id_student=700 LIMIT 1')).rows[0].id;
  const linked = await request(app).post('/api/lecture-study/lectures').set(as('A'))
    .send({ title: 'x', enrollment_id: enrollment, source: { kind: 'text', text: 'Packets travel. '.repeat(20) } });
  assert.ok([400, 403, 503].includes(linked.status), `unexpected ${linked.status}`);
  const answer = await request(app).post('/api/chatbot/chat').set(as('A')).send({ question: 'What is the risk prediction for student 700?' });
  assert.ok(!JSON.stringify(answer.body).includes('Student 700'));
  // A question that only sounds academic still gets a general answer, without records.
  assert.equal(answer.status, 200); assert.equal(answer.body.answer, 'Routers forward packets.');
  assert.notEqual(answer.body.source, 'edufusion_records');
  assert.equal(upstream.some((entry) => entry.url.startsWith('https://edupredict.test')), false);
});

test('learners have a daily budget per account and a shared one; students are not affected', async () => {
  process.env.LEARNER_DAILY_AI_REQUESTS = '2';
  assert.equal((await quiz('A')).status, 200);
  assert.equal((await quiz('A')).status, 200);
  const over = await quiz('A');
  assert.equal(over.status, 429); assert.equal(over.body.code, 'learner_quota_reached');
  assert.equal((await quiz('B')).status, 200);
  for (let i = 0; i < 3; i += 1) assert.equal((await quiz('student')).status, 200);

  await database.query('DELETE FROM auth_rate_limits');
  process.env.LEARNER_DAILY_AI_REQUESTS = '10';
  process.env.LEARNERS_DAILY_AI_REQUESTS = '3';
  assert.equal((await quiz('A')).status, 200);
  assert.equal((await quiz('B')).status, 200);
  assert.equal((await quiz('A')).status, 200);
  const full = await quiz('B');
  assert.equal(full.status, 429); assert.equal(full.body.code, 'learner_capacity_reached');
  assert.equal((await quiz('student')).status, 200);
});

test('oral exams and lecture transcriptions have their own small learner budgets', async () => {
  process.env.LEARNER_DAILY_ORAL_EXAMS = '1';
  process.env.LEARNER_DAILY_LECTURES = '1';
  const exam = () => request(app).post('/api/oral-exam/sessions').set(as('B')).set('Idempotency-Key', randomUUID())
    .send({ language: 'en', source: { kind: 'text', title: 'Budget', text: 'Packets and routers connect computers. '.repeat(6) } });
  assert.equal((await exam()).status, 201);
  assert.equal((await exam()).body.code, 'learner_quota_reached');
  const lecture = (v) => request(app).post('/api/lecture-scribe/jobs').set(as('B')).send({ youtube_url: `https://www.youtube.com/watch?v=${v}` });
  assert.notEqual((await lecture('aaaaaaaaaaa')).status, 429);
  assert.equal((await lecture('bbbbbbbbbbb')).status, 429);
});

test('existing students keep PIN sign-in, their role and EduPredict access after the migration', async () => {
  const signedIn = await request(app).post('/api/auth/login').send({ username: '700', password: 'student-pin-123' });
  assert.equal(signedIn.status, 200);
  assert.deepEqual(signedIn.body.user, { id: 700, id_student: 700, username: '700', student_name: 'Student 700', role: 'student' });
  const me = await request(app).get('/api/auth/me').set(as('student'));
  assert.equal(me.body.user.role, 'student');
  const google = (await database.query('SELECT student_id, app_user_id FROM auth_identities WHERE provider_subject=$1', ['existing-google-student'])).rows[0];
  assert.deepEqual(google, { student_id: 701, app_user_id: null });
  const linkedStudent = await headersFor({ role: 'student', id_student: 701 });
  assert.equal((await request(app).get('/api/auth/me').set(linkedStudent)).body.user.role, 'student');
  // The student routes still pass role checks and reach EduPredict-backed data.
  assert.notEqual((await request(app).get('/api/student/prediction-data').set(as('student'))).status, 403);
  assert.notEqual((await request(app).get('/api/dashboard/student-summary').set(as('student'))).status, 403);
  assert.equal(providerHeaders('edupredict', { role: 'student', id_student: 700, is_active: true })['X-EduFusion-Role'], 'student');
});
