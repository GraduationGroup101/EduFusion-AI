const {test}=require('node:test');
const assert=require('node:assert/strict');
const request=require('supertest');
process.env.NODE_ENV='test';
process.env.JWT_SECRET='synthetic-request-correlation-test-secret';
const app=require('../src/app');
test('health, denied auth and stable error bodies carry safe request correlation',async()=>{
  const id='11111111-1111-4111-8111-111111111111';
  const health=await request(app).get('/api/health').set('X-Request-ID',id);
  assert.equal(health.headers['x-request-id'],id);
  const denied=await request(app).get('/api/student/prediction').set('X-Request-ID','private-token-arbitrary-header');
  assert.equal(denied.status,401);assert.match(denied.headers['x-request-id'],/^[a-f0-9-]{36}$/);assert.doesNotMatch(JSON.stringify(denied.body),/private-token/);
  const invalid=await request(app).post('/api/auth/login').set('Content-Type','application/json').send('{');
  assert.equal(invalid.status,400);assert.deepEqual(invalid.body,{error:'Invalid request'});assert.ok(invalid.headers['x-request-id']);
});
