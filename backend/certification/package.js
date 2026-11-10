// Review/test-only package verifier. Never imported by startup or deployment.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const manifest = require('./migration-manifest.json');
const root = path.resolve(__dirname, '../..');
const digest = value => createHash('sha256').update(value).digest('hex');
const normalized = value => Buffer.from(value.toString('utf8').replaceAll('\r\n', '\n'));
function verifyPackage(read = file => fs.readFileSync(path.join(root, file))) {
  for (const [kind, entries] of Object.entries(manifest.migrations)) {
    const names = entries.map(e => e.path);
    if (new Set(names).size !== names.length || names.join() !== [...names].sort().join()) throw new Error('migration_order');
    for (const entry of entries) {
      if (digest(normalized(read(entry.fixture || entry.path))) !== entry.lf_sha256) throw new Error('migration_digest:' + entry.path);
    }
    if (kind !== 'provider') {
      const directory = kind === 'primary' ? 'backend/migrations' : 'backend/learning-migrations';
      const actual = fs.readdirSync(path.join(root, directory)).filter(f => /^\d+.*\.sql$/.test(f)).sort();
      if (actual.join() !== names.map(p => path.basename(p)).join()) throw new Error('migration_inventory:' + kind);
    }
  }
  const old = manifest.legacy.readiness;
  if (digest(normalized(read(old.fixture))) !== old.lf_sha256) throw new Error('legacy_digest');
  const controller = manifest.protected_controller;
  if (digest(normalized(read(controller.path))) !== controller.lf_sha256) throw new Error('protected_controller_changed');
  return manifest;
}
module.exports = { manifest, root, verifyPackage, digest, normalized };
