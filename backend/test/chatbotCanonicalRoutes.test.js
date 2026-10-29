const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const calls = [];
let cacheReads = 0;
function stub(path, exports) { const id = require.resolve(path); require.cache[id] = { id, filename: id, loaded: true, exports }; }
stub('../src/middleware/auth', { authenticate(req,res,next) {
  if (!req.headers['x-test-user']) return res.sendStatus(401);
  req.user = { id: Number(req.headers['x-test-user']), is_active: true, role: req.headers['x-test-user'] === '1' ? 'admin' : 'student' }; next();
}, requireRole: roles => (req,res,next) => roles.includes(req.user.role) ? next() : res.sendStatus(403) });
stub('../src/middleware/limits', { aiLimiter: (req,res,next) => next(), learnerBudget: () => (req,res,next) => next() });
stub('../src/academicAssistant', { respond: async () => null });
stub('../src/db/appStore', {
  getHistory: async () => [], appendExchange: async () => { throw Error('General history must remain scoped'); }, deleteHistory: async () => {},
  ownsJob: async (user, job) => user.id === 1 && job === 'owned',
});
stub('../src/db/lectureCache', { getStoredTranscript: async () => { cacheReads++; return { content: 'Synthetic saved transcript' }; } });
const identityRequest = async (req,path,options={}) => {
  calls.push({ user: req.user.id, path, options });
  return path === '/api/chat/gateway' ? { answer: 'Synthetic answer', sources: [] } : { documents: [] };
};
stub('../src/lib/chatbotIdentity', { enabled: () => true, request: identityRequest, sharedRequest: identityRequest });
const app = express(); app.use(express.json()); app.use('/api/chatbot', require('../src/routes/chatbot'));
app.use((err,req,res,_next) => res.status(err.status || 500).json({ error: 'Request rejected' }));

test('all document routes require canonical application authentication', async () => {
  const start = calls.length;
  for (const [method,path] of [['get','/documents'],['post','/documents'],['post','/documents/from-lecture/owned'],['delete','/documents/00000000-0000-0000-0000-000000000000']])
    await request(app)[method]('/api/chatbot'+path).expect(401);
  assert.equal(calls.length, start);
});
test('transcript ownership is checked before any cache read or provider request', async () => {
  const start = calls.length, reads = cacheReads;
  await request(app).post('/api/chatbot/documents/from-lecture/owned').set('x-test-user','2').expect(404);
  assert.equal(cacheReads,reads); assert.equal(calls.length,start);
  await request(app).post('/api/chatbot/documents/from-lecture/owned').set('x-test-user','1').expect(201);
  assert.equal(calls.at(-1).options.body.toString(), 'Synthetic saved transcript');
});
test('raw upload is bounded and rejects path filenames', async () => {
  await request(app).post('/api/chatbot/documents?filename=..%2Fsecret.txt').set('x-test-user','1').type('application/octet-stream').send(Buffer.from('synthetic')).expect(400);
  await request(app).post('/api/chatbot/documents?filename=lesson.txt').set('x-test-user','1').type('application/octet-stream').send(Buffer.alloc(2*1024*1024+1)).expect(413);
  await request(app).post('/api/chatbot/documents?filename=lesson.txt').set('x-test-user','1').type('application/octet-stream').send(Buffer.from('synthetic')).expect(201);
  assert.equal(calls.at(-1).options.body.toString(),'synthetic');
});
test('canonical chat sends explicit mode and owner-scoped conversation without legacy history', async () => {
  const conversations = [];
  for (const user of ['1','2']) {
    await request(app).post('/api/chatbot/chat').set('x-test-user',user).send({ question:'Explain recursion', session_id:'same', mode:'general' }).expect(200);
    const body = JSON.parse(calls.at(-1).options.body);
    assert.equal(body.mode,'general'); assert.equal(body.history,undefined);
    conversations.push(body.conversation_id);
  }
  assert.notEqual(...conversations);
});

test('shared mutations reject non-admins before forwarding and admins retain bounded raw uploads', async () => {
  const id = '11111111-1111-4111-8111-111111111111', start = calls.length;
  for (const method of ['post','put','patch','delete']) {
    const path = '/api/chatbot/shared/documents' + (method === 'post' ? '' : `/${id}`);
    await request(app)[method](path).set('x-test-user','2').expect(403);
  }
  assert.equal(calls.length, start);
  await request(app).post('/api/chatbot/shared/documents?filename=shared.txt').set('x-test-user','1')
    .type('application/octet-stream').send(Buffer.from('Synthetic shared lesson')).expect(201);
  assert.equal(calls.at(-1).path, '/api/shared/manage/documents?filename=shared.txt');
  await request(app).patch(`/api/chatbot/shared/documents/${id}`).set('x-test-user','1').send({title:'New title'}).expect(200);
  assert.equal(JSON.parse(calls.at(-1).options.body).title, 'New title');
  await request(app).post('/api/chatbot/shared/documents?filename=..%2Fbad.txt').set('x-test-user','1')
    .type('application/octet-stream').send(Buffer.from('Synthetic')).expect(400);
});
