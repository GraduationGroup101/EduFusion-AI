const assert = require('node:assert/strict');
const { test } = require('node:test');
const { providerHeaders } = require('../src/lib/providerAuth');

test('provider credentials are server-only, scoped and fail closed', () => {
  const env = { EDUPREDICT_SERVICE_KEY: 'test-only-prediction-service-key-0000' };
  assert.deepEqual(providerHeaders('edupredict', { role: 'student', id_student: 123 }, env), {
    'X-Service-Key': env.EDUPREDICT_SERVICE_KEY,
    'X-EduFusion-Role': 'student', 'X-EduFusion-Student-Id': '123',
  });
  assert.deepEqual(providerHeaders('edupredict', { role: 'admin', id: 1 }, env), {
    'X-Service-Key': env.EDUPREDICT_SERVICE_KEY, 'X-EduFusion-Role': 'admin',
  });
  assert.throws(() => providerHeaders('edupredict', { role: 'advisor', id: 1 }, env), { statusCode: 403 });
  assert.throws(() => providerHeaders('edupredict', { role: 'student' }, env), { statusCode: 403 });
  assert.throws(() => providerHeaders('chatbot', { role: 'student', id_student: 123 }, env), { statusCode: 503 });
});
