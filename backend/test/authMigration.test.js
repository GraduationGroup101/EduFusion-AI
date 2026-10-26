const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const fs = require('node:fs/promises');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const bcrypt = require('bcryptjs');
const request = require('supertest');

process.env.NODE_ENV = 'test';
const { pool } = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { logAccountError } = require('../src/lib/accountError');
const app = require('../src/app');
let database;
const originalQuery = pool.query;
const originalConnect = pool.connect;
const logs = [];
const originalError = console.error;
const login = (username, password, extra = {}) => request(app).post('/api/auth/login').send({ username, password, ...extra });
const cookieOf = (response) => (response.headers['set-cookie'] || []).map((value) => value.split(';')[0]).join('; ');
// Headers a same-origin page sends with its session cookie.
const as = (cookie) => ({ Cookie: cookie, 'X-Requested-With': 'test' });

before(async () => {
  database = new PGlite();
  // Existing academic database, before any EduFusion migration ledger or PIN format.
  await database.exec(await fs.readFile(path.join(__dirname, '../migrations/001_core.sql'), 'utf8'));
  await database.query('INSERT INTO app_users(username,password_hash,role) VALUES($1,$2,$3)',
    ['migration-admin', await bcrypt.hash('admin-test-password', 4), 'admin']);
  await database.query('INSERT INTO students(id_student,student_name,pin_hash) VALUES(101,$1,$2)',
    ['Migration student', 'student-test-pin']);
  pool.query = async (sql, params) => {
    const result = !params?.length && sql.split(';').length > 2
      ? (await database.exec(sql)).at(-1) : await database.query(sql, params);
    return { rows: result.rows || [], rowCount: result.affectedRows || result.rows?.length || 0 };
  };
  pool.connect = async () => ({ query: pool.query, release() {} });
  console.error = (...args) => logs.push(args);
});

after(async () => {
  console.error = originalError;
  pool.query = originalQuery;
  pool.connect = originalConnect;
  await database.close();
  await pool.end();
});

test('unmigrated database fails closed; migrations repair sign-in for students and staff', async () => {
  const failedStudent = await login('101', 'student-test-pin');
  assert.equal(failedStudent.status, 503);
  assert.deepEqual(failedStudent.body, { error: 'Account service is temporarily unavailable', code: 'unavailable' });
  const studentLog = logs.find((entry) => entry[1]?.stage === 'student_account_lookup');
  assert.equal(studentLog[1].code, '42703');
  assert.match(studentLog[1].message, /pin_format/);
  // Staff credentials verify, but no session can be stored before migration.
  assert.equal((await login('migration-admin', 'admin-test-password')).status, 503);
  assert.equal(logs.at(-1)[1].stage, 'session_creation');
  assert.equal((await request(app).get('/api/ready')).status, 503);

  await migrate();
  await migrate();
  assert.equal((await request(app).get('/api/ready')).status, 200);
  const migrations = (await fs.readdir(path.join(__dirname, '../migrations'))).filter((file) => /^\d+.*\.sql$/.test(file));
  assert.equal((await database.query('SELECT count(*)::int AS count FROM edufusion_schema_migrations')).rows[0].count, migrations.length);
  assert.equal((await database.query('SELECT pin_hash FROM students WHERE id_student=101')).rows[0].pin_hash, 'student-test-pin');

  assert.equal((await login('101', 'wrong-password')).status, 401);
  assert.equal((await login('999999', 'nonexistent-student')).status, 401);
  for (const [username, password, role] of [
    ['101', 'student-test-pin', 'student'],
    ['migration-admin', 'admin-test-password', 'admin'],
  ]) {
    const response = await login(username, password);
    assert.equal(response.status, 200);
    assert.equal(response.body.user.role, role);
    assert.equal(response.body.token, undefined);
    const [setCookie] = response.headers['set-cookie'];
    assert.match(setCookie, /^ef_session=[A-Za-z0-9_-]{43};/);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/);
    // Without "remember me" the cookie lasts only for the browser session.
    assert.doesNotMatch(setCookie, /Max-Age|Expires/);
    const auth = as(cookieOf(response));
    // Repeated /me models restoring the same session after navigation/refresh.
    for (let attempt = 0; attempt < 2; attempt++) {
      const me = await request(app).get('/api/auth/me').set(auth);
      assert.equal(me.status, 200);
      assert.equal(me.body.user.role, role);
    }
    const dashboard = role === 'student' ? '/api/dashboard/student-summary' : '/api/dashboard/stats';
    assert.equal((await request(app).get(dashboard).set(auth)).status, 200);
    assert.equal((await request(app).get('/api/admin/clock').set(auth)).status, role === 'student' ? 403 : 200);
    assert.equal((await request(app).post('/api/auth/logout').set(auth)).status, 200);
    assert.equal((await request(app).get(dashboard).set(auth)).status, 401);
  }
  const student = (await database.query('SELECT pin_hash,pin_format FROM students WHERE id_student=101')).rows[0];
  assert.equal(student.pin_format, 'bcrypt');
  assert.equal(await bcrypt.compare('student-test-pin', student.pin_hash), true);
  assert.equal((await login('101', 'student-test-pin')).status, 200);
  assert.equal((await login('migration-admin', 'wrong-password')).status, 401);
  assert.doesNotMatch(JSON.stringify(logs), /student-test-pin|admin-test-password/);
});

test('readiness rejects an incomplete ledger and a missing student column', async () => {
  await database.exec('BEGIN');
  try {
    await database.query("DELETE FROM edufusion_schema_migrations WHERE name='004_pin_format.sql'");
    assert.equal((await request(app).get('/api/ready')).status, 503);
    assert.equal(logs.at(-1)[1].code, 'MIGRATIONS_PENDING');
    assert.match(logs.at(-1)[1].message, /004_pin_format.sql/);
  } finally { await database.exec('ROLLBACK'); }
  await database.exec('BEGIN');
  try {
    await database.exec('ALTER TABLE students DROP COLUMN pin_format');
    assert.equal((await request(app).get('/api/ready')).status, 503);
    assert.equal(logs.at(-1)[1].code, '42703');
  } finally { await database.exec('ROLLBACK'); }
  assert.equal((await request(app).get('/api/ready')).status, 200);
});

test('account diagnostics omit row details and arbitrary exception messages', () => {
  logAccountError('student_pin_verification', Object.assign(new Error('private-password'), {
    code: '23514', detail: 'sensitive row contents', query: 'private SQL',
  }));
  assert.equal(logs.at(-1)[1].code, '23514');
  assert.doesNotMatch(JSON.stringify(logs.at(-1)), /private-password|sensitive row|private SQL/);
});

test('sign-in does not reveal account status without the password', async () => {
  await database.query('INSERT INTO app_users(username,password_hash,role,is_active) VALUES($1,$2,$3,false)',
    ['disabled-advisor', await bcrypt.hash('advisor-test-password', 4), 'advisor']);
  const guessed = await login('disabled-advisor', 'wrong-password');
  const missing = await login('no-such-user', 'wrong-password');
  assert.equal(guessed.status, 401);
  assert.deepEqual(guessed.body, missing.body);
  assert.deepEqual(guessed.body, { error: 'Invalid credentials', code: 'invalid_credentials' });
  const disabled = await login('disabled-advisor', 'advisor-test-password');
  assert.equal(disabled.status, 403);
  assert.equal(disabled.body.code, 'account_disabled');
  assert.equal(disabled.headers['set-cookie'], undefined);
  // bcrypt reads only 72 bytes; a longer guess sharing that prefix must not pass.
  const longPassword = 'long-admin-password-'.padEnd(72, 'x');
  await database.query('INSERT INTO app_users(username,password_hash,role) VALUES($1,$2,$3)',
    ['long-admin', await bcrypt.hash(longPassword, 4), 'admin']);
  assert.equal((await login('long-admin', longPassword)).status, 200);
  assert.equal((await login('long-admin', `${longPassword}anything`)).status, 401);
  // A bearer token is no longer a credential.
  assert.equal((await request(app).get('/api/auth/me').set('Authorization', 'Bearer anything')).status, 401);
});

test('logout ends only the current session; logout-all and deactivation end every session', async () => {
  const me = (cookie) => request(app).get('/api/auth/me').set(as(cookie));
  const first = cookieOf(await login('101', 'student-test-pin'));
  const second = cookieOf(await login('101', 'student-test-pin'));
  assert.notEqual(first, second);
  assert.equal((await me(first)).status, 200);
  assert.equal((await request(app).post('/api/auth/logout').set(as(first))).status, 200);
  assert.equal((await me(first)).status, 401);
  assert.equal((await me(second)).status, 200);

  const third = cookieOf(await login('101', 'student-test-pin'));
  const listed = await request(app).get('/api/auth/sessions').set(as(third));
  assert.equal(listed.status, 200);
  assert.ok(listed.body.sessions.length >= 2);
  assert.equal(listed.body.sessions.filter((session) => session.current).length, 1);
  assert.equal((await request(app).post('/api/auth/logout-all').set(as(third))).status, 200);
  assert.equal((await me(second)).status, 401);
  assert.equal((await me(third)).status, 401);

  const fresh = cookieOf(await login('101', 'student-test-pin'));
  await database.query('UPDATE students SET is_active=false WHERE id_student=101');
  try {
    assert.equal((await me(fresh)).status, 401);
    assert.deepEqual((await login('101', 'wrong-pin')).body, { error: 'Invalid credentials', code: 'invalid_credentials' });
    assert.equal((await login('101', 'student-test-pin')).body.code, 'account_disabled');
  } finally { await database.query('UPDATE students SET is_active=true WHERE id_student=101'); }
});

test('a session can be signed out from another device, but not by another account', async () => {
  const mine = cookieOf(await login('101', 'student-test-pin'));
  const other = cookieOf(await login('101', 'student-test-pin'));
  const sessions = (await request(app).get('/api/auth/sessions').set(as(mine))).body.sessions;
  const target = sessions.find((session) => !session.current);
  const staff = cookieOf(await login('migration-admin', 'admin-test-password'));
  assert.equal((await request(app).delete(`/api/auth/sessions/${target.id}`).set(as(staff))).status, 404);
  assert.equal((await request(app).delete('/api/auth/sessions/not-a-uuid').set(as(mine))).status, 404);
  assert.equal((await request(app).get('/api/auth/me').set(as(other))).status, 200);
  for (const session of sessions.filter((item) => !item.current)) {
    assert.equal((await request(app).delete(`/api/auth/sessions/${session.id}`).set(as(mine))).status, 200);
  }
  assert.equal((await request(app).get('/api/auth/me').set(as(other))).status, 401);
  assert.equal((await request(app).get('/api/auth/me').set(as(mine))).status, 200);
});

test('remember me sets a persistent cookie and expired or fixed sessions are rejected', async () => {
  const remembered = await login('101', 'student-test-pin', { remember: true });
  assert.match(remembered.headers['set-cookie'][0], /Max-Age=\d+/);
  const cookie = cookieOf(remembered);
  assert.equal((await request(app).get('/api/auth/me').set(as(cookie))).body.session.persistent, true);

  // Session fixation: signing in with a planted cookie revokes it and issues a new one.
  const replaced = await request(app).post('/api/auth/login').set(as(cookie))
    .send({ username: '101', password: 'student-test-pin' });
  assert.notEqual(cookieOf(replaced), cookie);
  assert.equal((await request(app).get('/api/auth/me').set(as(cookie))).status, 401);
  assert.equal((await request(app).get('/api/chatbot/health').set(as(cookie))).status, 401);

  const idle = cookieOf(await login('101', 'student-test-pin'));
  await database.query("UPDATE auth_sessions SET idle_expires_at = NOW() - INTERVAL '1 second' WHERE revoked_at IS NULL AND student_id = 101");
  assert.equal((await request(app).get('/api/auth/me').set(as(idle))).status, 401);
  assert.equal((await request(app).get('/api/chatbot/health').set(as(idle))).status, 401);
  const absolute = cookieOf(await login('101', 'student-test-pin'));
  await database.query("UPDATE auth_sessions SET absolute_expires_at = NOW() - INTERVAL '1 second' WHERE revoked_at IS NULL AND student_id = 101");
  assert.equal((await request(app).get('/api/auth/me').set(as(absolute))).status, 401);
  assert.equal((await request(app).get('/api/chatbot/health').set(as(absolute))).status, 401);
});

test('read-only chatbot health rejects a deactivated session owner without contacting a service', async () => {
  const cookie = cookieOf(await login('101', 'student-test-pin'));
  const originalFetch = global.fetch;
  let contacts = 0;
  global.fetch = async () => { contacts++; throw new Error('No external calls permitted'); };
  try {
    await database.query('UPDATE students SET is_active = FALSE WHERE id_student = 101');
    const response = await request(app).get('/api/chatbot/health').set(as(cookie));
    assert.equal(response.status, 401);
    assert.equal(contacts, 0);
    assert.equal(response.headers['set-cookie'], undefined);
  } finally {
    global.fetch = originalFetch;
    await database.query('UPDATE students SET is_active = TRUE WHERE id_student = 101');
  }
});

test('cookie-authenticated writes require the same-origin header and origin', async () => {
  const cookie = cookieOf(await login('101', 'student-test-pin'));
  assert.equal((await request(app).post('/api/auth/logout').set('Cookie', cookie)).status, 403);
  assert.equal((await request(app).post('/api/auth/logout').set(as(cookie)).set('Origin', 'https://evil.example')).status, 403);
  assert.equal((await request(app).get('/api/auth/me').set('Cookie', cookie)).status, 200);
  // Behind a TLS proxy the backend sees http, but the page origin is https on the same public host.
  const proxied = cookieOf(await login('101', 'student-test-pin'));
  assert.equal((await request(app).post('/api/auth/logout').set(as(proxied))
    .set('Host', 'staging.edufusion.example').set('Origin', 'https://staging.edufusion.example')).status, 200);
  assert.equal((await request(app).post('/api/auth/logout').set(as(cookie)).set('Origin', 'http://localhost:3000')).status, 200);
});

test('changing the PIN or password needs the current one and signs out other sessions', async () => {
  const current = cookieOf(await login('101', 'student-test-pin'));
  const other = cookieOf(await login('101', 'student-test-pin'));
  const change = (cookie, body) => request(app).post('/api/auth/change-credential').set(as(cookie)).send(body);
  assert.equal((await change(current, { current_secret: 'wrong', new_secret: 'new-pin-123' })).body.code, 'invalid_current_credential');
  assert.equal((await change(current, { current_secret: 'student-test-pin', new_secret: '123' })).status, 400);
  assert.equal((await change(current, { current_secret: 'student-test-pin', new_secret: 'new-pin-123' })).status, 200);
  assert.equal((await request(app).get('/api/auth/me').set(as(current))).status, 200);
  assert.equal((await request(app).get('/api/auth/me').set(as(other))).status, 401);
  assert.equal((await login('101', 'student-test-pin')).status, 401);
  assert.equal((await login('101', 'new-pin-123')).status, 200);
  assert.equal((await change(current, { current_secret: 'new-pin-123', new_secret: 'student-test-pin' })).status, 200);

  const staff = cookieOf(await login('migration-admin', 'admin-test-password'));
  assert.equal((await change(staff, { current_secret: 'admin-test-password', new_secret: 'too-short' })).status, 400);
  assert.equal((await change(staff, { current_secret: 'admin-test-password', new_secret: 'a-much-longer-password' })).status, 200);
  assert.equal((await login('migration-admin', 'a-much-longer-password')).status, 200);
  assert.doesNotMatch(JSON.stringify(logs), /new-pin-123|a-much-longer-password/);
});
