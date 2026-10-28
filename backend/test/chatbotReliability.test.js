const { test, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

function stub(path, exports) {
  const id = require.resolve(path);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
const tokens = ['A'.repeat(43), 'B'.repeat(43)];
let writes = 0, histories = 0, calls = [], behavior = 'success', accountUnavailable = false;
stub('../src/db', {
  readQuery: async (sql, params) => {
    if (accountUnavailable) throw Object.assign(new Error('sensitive account-store details'), { code: 'ECONNREFUSED' });
    assert.match(sql, /SELECT/);
    const actor = tokens.findIndex(token => crypto.createHash('sha256').update(token).digest('hex') === params[0]);
    return { rows: actor < 0 ? [] : [{ id: 'synthetic-session', student_id: actor + 1,
      persistent: false, server_now: new Date(), last_seen_at: new Date(Date.now() - 600000) }] };
  },
  query: async sql => { assert.match(sql, /UPDATE auth_sessions/); writes++; return { rows: [{}] }; },
});
stub('../src/db/queries', {
  getStudentUserById: async id => ({ id_student: id, is_active: true, role: 'student' }),
  getUserById: async () => null,
});
stub('../src/db/appStore', {
  getHistory: async () => { histories++; return []; },
  appendExchange: async () => { throw Error('Canonical answers must stay in their scoped store'); },
  deleteHistory: async () => {},
});
stub('../src/academicAssistant', { respond: async () => null });
stub('../src/middleware/limits', { aiLimiter: (req,res,next) => next(), learnerBudget: () => (req,res,next) => next() });
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const originalRead = fs.readFileSync;
const keyPath = 'synthetic-chatbot-key-for-reliability-test';
fs.readFileSync = (path, ...args) => path === keyPath
  ? privateKey.export({ type: 'pkcs8', format: 'pem' }) : originalRead(path, ...args);
const envKeys = ['CHATBOT_IDENTITY_MODE','CHATBOT_API_URL','CHATBOT_JWT_ISSUER','CHATBOT_SIGNING_KEY_FILE','SESSION_COOKIE_SECURE'];
const originalEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
Object.assign(process.env, { CHATBOT_IDENTITY_MODE: 'rs256', CHATBOT_API_URL: 'https://chatbot.invalid',
  CHATBOT_JWT_ISSUER: 'https://synthetic.invalid', CHATBOT_SIGNING_KEY_FILE: keyPath, SESSION_COOKIE_SECURE: 'false' });
const originalFetch = global.fetch;
global.fetch = async (url, options) => {
  assert.ok(String(url).startsWith('https://chatbot.invalid/'), 'No external service may be contacted');
  calls.push({ url: String(url), options });
  if (behavior === 'connect') throw new TypeError('sensitive network connection information');
  if (behavior === 'timeout') throw new DOMException('sensitive upstream details', 'AbortError');
  if (String(url).endsWith('/ready')) return Response.json({ status: 'ready' });
  if (String(url).endsWith('/internal/individual-grant')) return Response.json({ ready: true });
  if (behavior === 'invalid-json') return new Response('sensitive malformed upstream response');
  if (behavior === 'empty-success') return Response.json({ answer: '' });
  if (typeof behavior === 'object') return Response.json({ ...behavior.body, detail: 'PRIVATE PROVIDER DETAILS' },
    { status: behavior.status, headers: { 'Retry-After': '7' } });
  return Response.json({ answer: 'A complete synthetic answer', sources: [] });
};
const identity = require('../src/lib/chatbotIdentity');
const { normalize } = require('../src/lib/chatbotErrors');
const app = express(); app.use(express.json()); app.use('/api/chatbot', require('../src/routes/chatbot'));
const cookie = index => `ef_session=${tokens[index]}`;
const ask = (index = 0) => request(app).post('/api/chatbot/chat').set('Cookie',cookie(index))
  .send({ question: 'A private synthetic question', session_id: 'same-session', mode: 'general' });
beforeEach(() => { writes = 0; histories = 0; calls = []; behavior = 'success'; accountUnavailable = false; });
after(() => {
  fs.readFileSync = originalRead; global.fetch = originalFetch;
  for (const [key,value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});

test('authenticated health revalidates a stale session without touching it or provisioning any workspace', async () => {
  const response = await request(app).get('/api/chatbot/health').set('Cookie',cookie(0)).expect(200);
  assert.equal(response.body.real_ai_verified, false);
  assert.equal(writes, 0); assert.equal(histories, 0); assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://chatbot.invalid/ready');
  assert.equal(calls[0].options.method, undefined);
  assert.equal(calls[0].options.headers.Authorization, undefined);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.body.status, 'online');
});

test('health remains authenticated and normal requests retain session renewal and canonical provisioning', async () => {
  await request(app).get('/api/chatbot/health').expect(401);
  assert.equal(calls.length, 0); assert.equal(writes, 0);
  await ask().expect(200);
  assert.equal(writes, 1);
  assert.equal(calls[0].options.method, 'POST');
  assert.ok(calls[0].url.endsWith('/internal/individual-grant'));
  assert.ok(calls[1].url.endsWith('/api/chat/gateway'));
});

test('account-store failures are identified before any chatbot or provider call', async () => {
  accountUnavailable = true;
  const r = await request(app).get('/api/chatbot/health').set('Cookie',cookie(0)).expect(503);
  assert.equal(r.body.code, 'account_service_unavailable');
  assert.equal(calls.length, 0); assert.equal(writes, 0);
  assert.doesNotMatch(r.text, /sensitive account-store details/);
});

for (const [code,status] of [['generation_truncated',502],['generation_empty',502],
  ['provider_invalid_response',502],['provider_rate_limited',429],['provider_timeout',504],
  ['provider_authentication_failed',502],['provider_access_denied',502],['provider_unavailable',502],['chatbot_busy',429],
  ['permission_denied',403],['invalid_request',422],['chatbot_internal_error',500]]) {
  test(`gateway preserves ${code} without leaking upstream content`, async t => {
    const logger = t.mock.method(console, 'warn', () => {});
    behavior = { status, body: { code, retryable: true } };
    const response = await ask().expect(status);
    assert.equal(response.body.code, code);
    assert.equal(typeof response.body.error, 'string');
    assert.match(response.body.request_id, /^[a-f0-9-]{36}$/);
    assert.equal(calls[1].options.headers['X-Request-ID'], response.body.request_id);
    assert.equal(calls[1].options.headers['X-Request-Timeout-Ms'], '45000');
    assert.equal(response.headers['retry-after'], '7');
    assert.doesNotMatch(JSON.stringify(response.body), /PRIVATE|synthetic-only|Bearer/);
    assert.doesNotMatch(JSON.stringify(logger.mock.calls), /PRIVATE PROVIDER|private synthetic question/);
  });
}

test('upstream identity failure never becomes a browser-session 401', async () => {
  behavior = { status: 401, body: { code: 'unauthenticated' } };
  const r = await ask().expect(502);
  assert.equal(r.body.code, 'chatbot_identity_failed');
});

for (const [mode,status,code] of [['connect',503,'chatbot_unreachable'],['timeout',504,'request_timeout'],
  ['invalid-json',502,'provider_invalid_response'],['empty-success',502,'provider_invalid_response']]) {
  test(`${mode} is a typed failure, never an empty successful answer`, async () => {
    behavior = mode;
    const r = await ask().expect(status);
    assert.equal(r.body.code, code); assert.equal(r.body.answer, undefined);
  });
}

test('workspace identity and conversation isolation survive the reliability adapter', async () => {
  const owners = [], conversations = [];
  for (const actor of [0,1]) {
    await ask(actor).expect(200);
    const call = calls.at(-1);
    owners.push(jwt.decode(call.options.headers.Authorization.slice(7)).sub);
    conversations.push(JSON.parse(call.options.body).conversation_id);
  }
  assert.notEqual(owners[0], owners[1]); assert.notEqual(conversations[0], conversations[1]);
});

test('expired deadlines and cancelled callers never start another provider operation', async () => {
  const user = { id_student: 1, is_active: true };
  await assert.rejects(identity.request({ user, chatbotDeadline: Date.now() - 1 }, '/api/chat/gateway'), { code: 'request_timeout' });
  const controller = new AbortController(); controller.abort();
  await assert.rejects(identity.request({ user, chatbotSignal: controller.signal }, '/api/chat/gateway'), { code: 'request_cancelled' });
  assert.equal(calls.length, 0);
  assert.equal(normalize(new DOMException('cancelled','AbortError'), { chatbotCancelled: true }).code, 'request_cancelled');
});
