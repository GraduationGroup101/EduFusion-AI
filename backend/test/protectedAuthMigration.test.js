const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const fs = require('node:fs/promises');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'isolated-legacy-migration-test';
const { pool } = require('../src/db');
const { migrate } = require('../scripts/migrate');
const app = require('../src/app');
const originalQuery = pool.query;
const originalConnect = pool.connect;
let db;
let beforeRows;
const cookies = (r) => r.headers['set-cookie']?.map((v) => v.split(';')[0]).join('; ');
const headers = (cookie) => ({ Cookie: cookie, 'X-Requested-With': 'migration-test' });
const exchange = (token) => request(app).post('/api/auth/legacy-session')
  .set('X-Requested-With', 'migration-test').send({ token });
let tokenSequence = 0;
const legacy = (claims = {}, options = {}) => jwt.sign({ id_student: 101, role: 'admin', jti: String(++tokenSequence), ...claims }, process.env.JWT_SECRET,
  { algorithm: 'HS256', expiresIn: '24h', ...options });

before(async () => {
  db = new PGlite();
  await db.exec(await fs.readFile(path.join(__dirname, '../migrations/001_core.sql'), 'utf8'));
  await db.exec('ALTER TABLE app_users ALTER COLUMN id TYPE BIGINT; CREATE ROLE edufusion_backend_runtime');
  await db.query('INSERT INTO app_users(id,username,password_hash,role) VALUES(2147483650,$1,$2,$3)',
    ['large-id-admin', await bcrypt.hash('admin-test-password', 4), 'admin']);
  await db.query("INSERT INTO students(id_student,student_name,pin_hash) VALUES(101,'Existing student','existing-pin')");
  beforeRows = (await db.query('SELECT row_to_json(t) AS row FROM (SELECT * FROM app_users) t')).rows;
  pool.query = async (sql, params) => {
    const r = !params?.length && sql.split(';').length > 2 ? (await db.exec(sql)).at(-1) : await db.query(sql, params);
    return { rows: r.rows || [], rowCount: r.affectedRows || r.rows?.length || 0 };
  };
  pool.connect = async () => ({ query: pool.query, release() {} });
  await migrate();
});

after(async () => {
  pool.query = originalQuery;
  pool.connect = originalConnect;
  await db.close();
  await pool.end();
});

test('migration preserves imported staff accounts and supports their BIGINT IDs', async () => {
  assert.deepEqual((await db.query('SELECT row_to_json(t) AS row FROM (SELECT * FROM app_users) t')).rows,
    beforeRows.map(({ row }) => ({ row: { ...row, early_access_only: false } })));
  const login = await request(app).post('/api/auth/login').send({ username: 'large-id-admin', password: 'admin-test-password' });
  assert.equal(login.status, 200);
  assert.equal((await request(app).get('/api/auth/me').set(headers(cookies(login)))).status, 200);
  assert.equal((await request(app).get('/api/admin/clock').set(headers(cookies(login)))).status, 200);
  assert.equal((await db.query("SELECT app_user_id::text AS id FROM auth_sessions WHERE app_user_id IS NOT NULL")).rows[0].id, '2147483650');
});

test('auth grants do not enable academic writes, schema changes, or cutover edits', async () => {
  const role = 'edufusion_backend_runtime';
  const r = (await db.query(`SELECT
    has_column_privilege($1,'students','is_active','SELECT') AS student_active,
    has_column_privilege($1,'students','pin_hash','UPDATE') AS pin_update,
    has_table_privilege($1,'auth_sessions','INSERT') AS session_insert,
    has_table_privilege($1,'students','INSERT') AS student_insert,
    has_table_privilege($1,'students','DELETE') AS student_delete,
    has_table_privilege($1,'enrollments','UPDATE') AS academic_write,
    has_table_privilege($1,'predictions','INSERT') AS prediction_write,
    has_table_privilege($1,'auth_legacy_cutover','UPDATE') AS cutover_update,
    has_table_privilege($1,'auth_legacy_exchanges','DELETE') AS replay_delete`, [role])).rows[0];
  assert.deepEqual(r, { student_active: true, pin_update: true, session_insert: true,
    student_insert: false, student_delete: false, academic_write: false, prediction_write: false,
    cutover_update: false, replay_delete: false });
});

test('old signed sessions exchange once, preserve original expiry and use the database role', async () => {
  const token = legacy(); // A role claim cannot escalate the student's permissions.
  const r = await exchange(token);
  assert.equal(r.status, 200);
  assert.ok(cookies(r));
  const me = await request(app).get('/api/auth/me').set(headers(cookies(r)));
  assert.equal(me.status, 200);
  assert.equal(me.body.user.role, 'student');
  assert.equal((await request(app).get('/api/admin/clock').set(headers(cookies(r)))).status, 403);
  const session = (await db.query('SELECT absolute_expires_at FROM auth_sessions WHERE id=$1', [me.body.session.id])).rows[0];
  assert.equal(new Date(session.absolute_expires_at).getTime(), jwt.decode(token).exp * 1000);
  assert.equal((await exchange(token)).status, 401);
  assert.equal((await request(app).post('/api/auth/logout').set(headers(cookies(r)))).status, 200);
  assert.equal((await exchange(token)).status, 401);
  assert.equal((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)).status, 401);
});

test('exchange rejects expired, future, overlong, forged and wrong-algorithm tokens', async () => {
  const now = Math.floor(Date.now() / 1000);
  const cases = [legacy({ iat: now - 10 }, { expiresIn: '1s' }), legacy({ iat: now + 60 }),
    legacy({}, { expiresIn: '25h' }), legacy({}, { algorithm: 'HS384' }),
    jwt.sign({ id_student: 101 }, 'different-secret', { expiresIn: '1h' }),
    legacy({ id_student: '9223372036854775808' }), 'not-a-token'];
  for (const token of cases) assert.equal((await exchange(token)).status, 401);
});

test('exchange fails closed after cutover, for inactive accounts, and without same-origin protection', async () => {
  const token = legacy({ iat: Math.floor(Date.now() / 1000) - 1 });
  assert.equal((await request(app).post('/api/auth/legacy-session').send({ token })).status, 403);
  assert.equal((await exchange(token).set('Origin', 'https://evil.example')).status, 403);
  await db.query('UPDATE students SET is_active=false WHERE id_student=101');
  assert.equal((await exchange(token)).status, 401);
  await db.query('UPDATE students SET is_active=true WHERE id_student=101');
  const cutover = (await db.query('SELECT issued_before FROM auth_legacy_cutover')).rows[0].issued_before;
  try {
    await db.exec("UPDATE auth_legacy_cutover SET issued_before=NOW()-INTERVAL '25 hours'");
    assert.equal((await exchange(token)).status, 401);
  } finally { await db.query('UPDATE auth_legacy_cutover SET issued_before=$1', [cutover]); }
});

test('a failed session insert rolls back the token claim, so an outage does not lose the old session', async () => {
  const token = legacy({ iat: Math.floor(Date.now() / 1000) - 2 });
  const executeQuery = pool.query;
  pool.query = async (sql, params) => {
    if (sql.includes('INSERT INTO auth_sessions')) throw Object.assign(new Error('synthetic outage'), { code: '08006' });
    return executeQuery(sql, params);
  };
  const error = console.error;
  console.error = () => {};
  try { assert.equal((await exchange(token)).status, 503); }
  finally { pool.query = executeQuery; console.error = error; }
  assert.equal((await exchange(token)).status, 200);
});
