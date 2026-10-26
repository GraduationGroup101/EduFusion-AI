require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const express = require('express');

const originalChatbotApiUrl = process.env.CHATBOT_API_URL;
process.env.CHATBOT_API_URL = 'https://final-iug-chat-botv2.onrender.com/';

const originalFetch = global.fetch;
const storePath = require.resolve('../src/db/appStore');
const histories = new Map();
require.cache[storePath] = { id: storePath, filename: storePath, loaded: true, exports: {
  getHistory: async (user, id) => histories.get(id) || [],
  appendExchange: async (user, id, question, data, {scope} = {}) => histories.set(id, [...(histories.get(id) || []), { role: 'user', content: question, scope, provenance:'university_guest' }, { role: 'assistant', content: data.answer, scope, provenance:'university_guest' }]),
  deleteHistory: async (user, id) => histories.delete(id),
} };
const upstreamCalls = [];
let upstreamMode = 'success';

const authPath = require.resolve('../src/middleware/auth');
require.cache[authPath] = {
  id: authPath,
  filename: authPath,
  loaded: true,
  exports: {
    requireRole: roles => (req,res,next) => roles.includes(req.user.role) ? next() : res.sendStatus(403),
    authenticate: (req, res, next) => {
      req.user = { id_student: 123, role: 'student', is_active: true };
      next();
    },
  },
};

global.fetch = async (input, options = {}) => {
  const url = String(input);
  if (url.startsWith('http://127.0.0.1:')) {
    return originalFetch(input, options);
  }

  upstreamCalls.push({ url, options });
  if (upstreamMode === 'invalid-json') return new Response('PRIVATE malformed provider content');
  if (upstreamMode === 'oversized') return new Response('x'.repeat(10 * 1024 * 1024 + 1));
  if (url.endsWith('/live')) {
    return new Response(JSON.stringify({ status: 'alive' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (upstreamMode === 'error') {
    return new Response(JSON.stringify({
      success: false,
      error: { message: 'Upstream rate limit' },
    }), {
      status: 429,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = JSON.parse(options.body);
  return new Response(JSON.stringify({
    answer: `answer:${body.question}`,
    source: 'knowledge_base',
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

const chatbotRouter = require('../src/routes/chatbot');

const app = express();
app.use(express.json());
app.use('/api/chatbot', chatbotRouter);

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  global.fetch = originalFetch;
  if (originalChatbotApiUrl === undefined) {
    delete process.env.CHATBOT_API_URL;
  } else {
    process.env.CHATBOT_API_URL = originalChatbotApiUrl;
  }
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('proxies chat to the current guest API and forwards completed history', async () => {
  const sessionId = '1f5141f0-2d60-4ef8-a351-aad8af97d52a';

  const first = await originalFetch(`${baseUrl}/api/chatbot/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'first', session_id: sessionId }),
  });
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), {
    answer: 'answer:first',
    source: 'knowledge_base',
    session_id: sessionId,
  });

  const firstUpstream = JSON.parse(upstreamCalls.at(-1).options.body);
  assert.equal(upstreamCalls.at(-1).url, 'https://final-iug-chat-botv3.onrender.com/api/chat/gateway');
  assert.match(firstUpstream.conversation_id, /^[a-f0-9]{64}$/);
  assert.deepEqual(firstUpstream.history, []);

  const second = await originalFetch(`${baseUrl}/api/chatbot/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'follow up', session_id: sessionId }),
  });
  assert.equal(second.status, 200);

  const secondUpstream = JSON.parse(upstreamCalls.at(-1).options.body);
  assert.equal(secondUpstream.conversation_id, firstUpstream.conversation_id);
  assert.deepEqual(secondUpstream.history, [
    { user: 'first', assistant: 'answer:first' },
  ]);
});

test('maps the chatbot error envelope to an EduFusion string error', async () => {
  upstreamMode = 'error';
  const response = await originalFetch(`${baseUrl}/api/chatbot/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: 'limited',
      session_id: 'a96580c9-cc4a-4fce-b46d-d98a1c48e377',
    }),
  });
  upstreamMode = 'success';

  assert.equal(response.status, 429);
  const body = await response.json();
  assert.equal(body.code, 'chatbot_busy');
  assert.equal(typeof body.error, 'string');
  assert.match(body.request_id, /^[a-f0-9-]{36}$/);
  assert.equal(body.retryable, true);
});

for (const mode of ['invalid-json', 'oversized']) {
  test(`legacy gateway classifies ${mode} as a reachable invalid provider response`, async () => {
    upstreamMode = mode;
    try {
      const response = await originalFetch(`${baseUrl}/api/chatbot/chat`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: 'Synthetic question', session_id: `failure-${mode}` }),
      });
      assert.equal(response.status, 502);
      const body = await response.json();
      assert.equal(body.code, 'provider_invalid_response');
      assert.equal(body.retryable, true);
      assert.doesNotMatch(JSON.stringify(body), /PRIVATE/);
      assert.equal(histories.has(`failure-${mode}`), false);
    } finally { upstreamMode = 'success'; }
  });
}

test('reports live status from the current chatbot', async () => {
  const response = await originalFetch(`${baseUrl}/api/chatbot/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: 'online',
    upstream: { status: 'alive' },
  });
  assert.equal(upstreamCalls.at(-1).url, 'https://final-iug-chat-botv3.onrender.com/live');
});

test('general chatbot excludes private, academic and legacy exchanges and authenticates upstream', async () => {
  const session = 'mixed-scope';
  histories.set(session, [
    {role:'user',content:'private academic question',scope:'academic',provenance:'edufusion_private'},
    {role:'assistant',content:'private grades',scope:'academic',provenance:'edufusion_private',source:'edufusion_records'},
    {role:'user',content:'legacy question'}, {role:'assistant',content:'legacy private answer'},
    {role:'user',content:'public course question',scope:'general',provenance:'university_guest'},
    {role:'assistant',content:'public course answer',scope:'general',provenance:'university_guest'},
  ]);
  const response = await originalFetch(`${baseUrl}/api/chatbot/chat`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'general follow up',session_id:session})});
  assert.equal(response.status,200);
  const call = upstreamCalls.at(-1);
  assert.equal(call.options.headers['X-Service-Key'], process.env.CHATBOT_SERVICE_KEY);
  assert.deepEqual(JSON.parse(call.options.body).history,[{user:'public course question',assistant:'public course answer'}]);
  assert.doesNotMatch(call.options.body,/private grades|legacy private|private academic/);
});

test('general chat cannot read, overwrite or delete the reserved lecture namespace', async () => {
  histories.set('lecture:owned', [{role:'assistant',content:'private lecture'}]);
  const calls = upstreamCalls.length;
  for (const method of ['GET','DELETE']) {
    assert.equal((await originalFetch(`${baseUrl}/api/chatbot/history/lecture%3Aowned`, {method})).status,400);
  }
  assert.equal((await originalFetch(`${baseUrl}/api/chatbot/chat`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'hello',session_id:'lecture:owned'})})).status,400);
  assert.equal(upstreamCalls.length,calls);
  assert.deepEqual(histories.get('lecture:owned'),[{role:'assistant',content:'private lecture'}]);
});

test('missing chatbot service configuration never falls back to public guest access', async () => {
  const key = process.env.CHATBOT_SERVICE_KEY, calls = upstreamCalls.length;
  delete process.env.CHATBOT_SERVICE_KEY;
  try {
    const response = await originalFetch(`${baseUrl}/api/chatbot/chat`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'general question',session_id:'missing-key'})});
    assert.equal(response.status,503);
    assert.equal(upstreamCalls.length,calls);
  } finally { process.env.CHATBOT_SERVICE_KEY=key; }
});
