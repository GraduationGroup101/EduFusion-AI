const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateEnvironment, environmentWarnings } = require('../src/config');
test('startup rejects invalid transport and session cookie settings', () => {
  const env = { DATABASE_URL: 'postgresql://localhost/edufusion' };
  assert.doesNotThrow(() => validateEnvironment(env));
  assert.throws(() => validateEnvironment({ ...env, DB_SSL: 'disabled' }), /DB_SSL/);
  assert.throws(() => validateEnvironment({ ...env, DATABASE_URL: 'https://example.test' }), /DATABASE_URL/);
  assert.throws(() => validateEnvironment({ ...env, SESSION_COOKIE_SECURE: 'yes' }), /SESSION_COOKIE_SECURE/);
  assert.throws(() => validateEnvironment({ ...env, NODE_ENV: 'production', SESSION_COOKIE_SECURE: 'false' }), /Secure/);
  assert.doesNotThrow(() => validateEnvironment({ ...env, NODE_ENV: 'production' }));
  assert.doesNotThrow(() => validateEnvironment({ ...env, LEARNER_DAILY_AI_REQUESTS: '0', LEARNERS_DAILY_ORAL_EXAMS: '250', LEARNER_DAILY_UPLOADS: '' }));
  assert.throws(() => validateEnvironment({ ...env, LEARNER_DAILY_AI_REQUESTS: 'ten' }), /LEARNER_DAILY_AI_REQUESTS/);
  assert.throws(() => validateEnvironment({ ...env, LEARNERS_DAILY_LECTURES: '-1' }), /LEARNERS_DAILY_LECTURES/);
});

test('hosted deployments without the LectureScribe gateway key are warned that unwatched lectures can be lost', () => {
  for (const host of [{ VERCEL: '1' }, { RENDER: 'true' }]) {
    assert.match(environmentWarnings(host).join(), /LECTURESCRIBE_GATEWAY_KEY.*callbacks/);
    assert.deepEqual(environmentWarnings({ ...host, LECTURESCRIBE_GATEWAY_KEY: 'key' }), []);
    assert.match(environmentWarnings({ ...host, LECTURESCRIBE_GATEWAY_KEY: '  ' }).join(), /LECTURESCRIBE_GATEWAY_KEY/);
  }
  assert.deepEqual(environmentWarnings({}), []);
});
