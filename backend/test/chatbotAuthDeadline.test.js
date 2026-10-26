const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
let resolveLookup, rejectLookup;
const sessionPath = require.resolve('../src/lib/session');
require.cache[sessionPath] = { id: sessionPath, filename: sessionPath, loaded: true, exports: {
  resolveSession: () => new Promise((resolve, reject) => { resolveLookup = resolve; rejectLookup = reject; }),
} };
const { authenticate } = require('../src/middleware/auth');
let req, res, continued, writes;
beforeEach(() => {
  continued = 0; writes = 0;
  req = {};
  res = { headersSent: false, destroyed: false,
    status() { if (this.headersSent || this.destroyed) throw Error('Response already ended'); return this; },
    json() { writes++; this.headersSent = true; return this; },
  };
});
for (const [outcome, value] of [['active', { user: { is_active: true }, session: {} }], ['revoked', null], ['unavailable', null]]) {
  test(`an expired chatbot response cannot be rewritten by a late ${outcome} session lookup`, async t => {
    t.mock.method(console, 'error', () => {});
    const auth = authenticate(req, res, () => { continued++; });
    // The route deadline has already sent its terminal response while the
    // account lookup was in flight. Authentication must neither continue work
    // nor attempt a second HTTP response, including its exception path.
    res.status(504).json({ code: 'request_timeout' });
    if (outcome === 'unavailable') rejectLookup(Error('Private account lookup failure'));
    else resolveLookup(value);
    await assert.doesNotReject(auth);
    assert.equal(writes, 1);
    assert.equal(continued, 0);
  });
}
test('caller disconnect while authentication is pending does not continue downstream work', async () => {
  const auth = authenticate(req, res, () => { continued++; });
  res.destroyed = true;
  resolveLookup({ user: { is_active: true }, session: {} });
  await auth;
  assert.equal(continued, 0); assert.equal(writes, 0);
});
