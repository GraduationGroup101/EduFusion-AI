const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const identity = require('../src/lib/chatbotIdentity');
test('canonical subjects distinguish student and app-user identities', () => {
  const student = identity.claims({ id_student: 12, is_active: true });
  const app = identity.claims({ id: 12, is_active: true });
  assert.notEqual(student.sub, app.sub);
  assert.equal(student.workspace, `personal:${student.sub}`);
  assert.throws(() => identity.claims({ id: 12, is_active: false }));
});
test('provisioning tokens have distinct audience and bounded lifetime', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const config = { key: privateKey, issuer: 'https://synthetic.invalid', audience: 'edufusion-chatbot' };
  const user = { id: 12, is_active: true, role: 'admin', institution: 'ignored' };
  const regular = identity.sign(user, false, config);
  const provision = identity.sign(user, true, config);
  const decoded = jwt.verify(regular, publicKey, { algorithms: ['RS256'], issuer: config.issuer, audience: config.audience });
  assert.equal(decoded.exp - decoded.iat, 120);
  assert.equal(decoded.role, undefined);
  assert.equal(decoded.institution, undefined);
  assert.throws(() => jwt.verify(provision, publicKey, { algorithms: ['RS256'], audience: config.audience }));
  const p = jwt.verify(provision, publicKey, { algorithms: ['RS256'], audience: config.audience + ':provision' });
  assert.equal(p.exp - p.iat, 45);
  assert.equal(p.purpose, 'individual-provision');
});

test('shared management tokens require an active canonical admin and a distinct audience', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const config = { key: privateKey, issuer: 'https://synthetic.invalid', audience: 'edufusion-chatbot' };
  assert.throws(() => identity.signShared({ id_student: 12, is_active: true, role: 'student' }, config), { statusCode: 403 });
  const token = identity.signShared({ id: 12, is_active: true, role: 'admin' }, config);
  assert.throws(() => jwt.verify(token, publicKey, { algorithms: ['RS256'], audience: config.audience }));
  const decoded = jwt.verify(token, publicKey, { algorithms: ['RS256'], issuer: config.issuer, audience: config.audience + ':shared-management' });
  assert.equal(decoded.purpose, 'shared-management'); assert.equal(decoded.exp - decoded.iat, 45);
});
