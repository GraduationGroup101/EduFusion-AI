const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadManifest, sha256 } = require('../src/db/migrationManifest');
const { migrate, parseArguments } = require('../scripts/migrate');
const sourceManifest = require('../schema/migration-manifest.json');
test('pinned history preserves both old duplicate prefixes and rejects tampering or unexpected files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edufusion-migration-unit-'));
  for (const file of loadManifest().files) fs.writeFileSync(path.join(dir,file.name),file.sql);
  assert.equal(loadManifest(dir).files.length,14);
  fs.appendFileSync(path.join(dir,'001_core.sql'),'\n-- changed\n');
  assert.throws(()=>loadManifest(dir), {code:'MIGRATION_SOURCE_CHANGED'});
  fs.writeFileSync(path.join(dir,'001_core.sql'),loadManifest().files[0].sql);
  fs.writeFileSync(path.join(dir,'007_unapproved.sql'),'SELECT 1;');
  const manifest = structuredClone(sourceManifest);
  manifest.migrations.push({name:'007_unapproved.sql',sha256:sha256('SELECT 1;')});
  manifest.migrations.sort((a,b)=>a.name.localeCompare(b.name));
  assert.throws(()=>loadManifest(dir,manifest), {code:'MIGRATION_DUPLICATE_PREFIX'});
});
test('transaction-breaking SQL is rejected even when its source checksum is updated', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edufusion-migration-transaction-'));
  for (const file of loadManifest().files) fs.writeFileSync(path.join(dir,file.name),file.sql);
  const sql = 'COMMIT; SELECT 1;';
  fs.writeFileSync(path.join(dir,'014_schema_integrity.sql'),sql);
  const manifest = structuredClone(sourceManifest);
  manifest.migrations.at(-1).sha256=sha256(sql);
  assert.throws(()=>loadManifest(dir,manifest), {code:'MIGRATION_TRANSACTION_CONTROL'});
});
test('default CLI is plan-only; explicit apply and database confirmation are mandatory', async () => {
  assert.deepEqual(parseArguments([]),{});
  assert.throws(()=>parseArguments(['--bootstrap']), {code:'MIGRATION_APPLY_REQUIRED'});
  assert.throws(()=>parseArguments(['--fixture']), {code:'MIGRATION_ARGUMENT'});
  await assert.rejects(migrate({apply:true}), {code:'MIGRATION_DATABASE_CONFIRMATION'});
  assert.equal(sha256('SELECT 1;\r\n'),sha256('SELECT 1;\n'));
});
