const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, verifyPackage, manifest } = require('../certification/package');
const { openCluster } = require('../certification/disposable');
test('certification manifest pins the 37/6/1 package and immutable historical files', () => {
  assert.equal(verifyPackage(), manifest);
  assert.deepEqual(Object.values(manifest.migrations).map(m => m.length), [37, 6, 1]);
  assert.equal(manifest.edufusion.commit, '3dd711bf91b318b707d410d4cb867a589c5d8793');
  assert.equal(manifest.provider.commit, '6147630ba68fbce62e32d0ff900246b6585d20cc');
});
test('digest drift, even harmless SQL appended to a filename, is rejected before SQL', () => {
  const target = manifest.migrations.primary.at(-1).path;
  assert.throws(() => verifyPackage(file => Buffer.concat([fs.readFileSync(path.join(root, file)), Buffer.from(file === target ? '\n-- drift' : '')])), /migration_digest/);
});
test('the protected controller stays byte-pinned; certification cannot widen its approval allowlist', () => {
  const target = manifest.protected_controller.path;
  assert.equal(manifest.protected_controller.allowlist_last,'021_public_learners.sql');
  assert.throws(() => verifyPackage(file => Buffer.concat([fs.readFileSync(path.join(root,file)),Buffer.from(file===target?'\n# changed approval':'')])),/protected_controller_changed/);
});
test('disposable certification refuses implicit URLs, missing opt-in and non-numeric ports', async () => {
  for (const env of [{}, { DATABASE_URL: 'postgres://example.test/live' },
    { DBCERT_DISPOSABLE: 'yes', DBCERT_TEST_PG_PORT: '5432/live', DBCERT_TEST_PG_PASSWORD: 'synthetic' }]) {
    await assert.rejects(openCluster(env), /disposable_postgres_required/);
  }
});
