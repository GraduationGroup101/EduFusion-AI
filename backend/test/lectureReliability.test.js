const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const { failure } = require('../src/lib/chatbotErrors');

function stub(path, exports) {
  const id = require.resolve(path);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
let problem, saved;
stub('../src/middleware/auth', {
  authenticate: (req, res, next) => { req.user = { role: 'student', id_student: 1, is_active: true }; next(); },
  requireRole: () => (req, res, next) => next(),
});
stub('../src/middleware/limits', { aiLimiter: (req, res, next) => next(), learnerBudget: () => (req, res, next) => next() });
stub('../src/db/appStore', {
  ownsJob: async () => true,
  getAnyJob: async () => ({ title: 'Synthetic lecture' }),
  getHistory: async () => [],
  appendExchange: async () => { saved++; },
});
stub('../src/db/lectureCache', {});
stub('../src/lectureLibrary', {
  JOB_ID: /^[a-z-]+$/,
  loadAnyTranscript: async () => 'Synthetic transcript. '.repeat(20),
});
stub('../src/lectureTools', {
  enabled: () => true,
  answer: async () => { throw problem; },
});
const app = express(); app.use(express.json());
app.use('/api/lecture-scribe', require('../src/routes/lectureScribe'));
beforeEach(() => { saved = 0; });

for (const [code, status, retryable] of [
  ['generation_truncated', 502, true], ['provider_timeout', 504, true],
  ['provider_rate_limited', 429, true], ['chatbot_busy', 429, true],
  ['chatbot_identity_failed', 502, false], ['permission_denied', 403, false],
]) {
  test(`lecture chat preserves the safe ${code} envelope and does not save a failed exchange`, async t => {
    t.mock.method(console, 'warn', () => {});
    t.mock.method(console, 'error', () => {});
    problem = failure(code, { retryAfterSeconds: 7, message: 'PRIVATE upstream content' });
    const response = await request(app).post('/api/lecture-scribe/jobs/synthetic-job/chat')
      .send({ question: 'A synthetic question' }).expect(status);
    assert.equal(response.body.code, code);
    assert.equal(response.body.retryable, retryable);
    assert.match(response.body.request_id, /^[a-f0-9-]{36}$/);
    assert.equal(response.headers['retry-after'], '7');
    assert.equal(response.body.retry_after_seconds, 7);
    assert.doesNotMatch(response.text, /PRIVATE/);
    assert.equal(saved, 0);
  });
}

test('lecture validation errors retain the existing client-readable message', async () => {
  problem = Object.assign(new Error('Check the transcript selection'), { statusCode: 400 });
  const response = await request(app).post('/api/lecture-scribe/jobs/synthetic-job/chat')
    .send({ question: 'A synthetic question' }).expect(400);
  assert.equal(response.body.error, 'Check the transcript selection');
  assert.equal(saved, 0);
});
