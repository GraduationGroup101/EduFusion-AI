const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '../..');
const sha256 = (sql) => crypto.createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
const failure = (code) => Object.assign(new Error(code), { code });
const loadManifest = (directory = path.join(root, 'migrations'), manifest = require('../../schema/migration-manifest.json')) => {
  const names = fs.readdirSync(directory).filter((name) => name.endsWith('.sql')).sort();
  if (JSON.stringify(names) !== JSON.stringify(manifest.migrations.map((entry) => entry.name))) throw failure('MIGRATION_MANIFEST_FILES');
  const groups = new Map();
  const files = names.map((name) => {
    if (!/^\d{3}_[a-z0-9_]+\.sql$/.test(name) || fs.lstatSync(path.join(directory, name)).isSymbolicLink()) throw failure('MIGRATION_FILENAME');
    const prefix = name.slice(0, 3);
    groups.set(prefix, [...(groups.get(prefix) || []), name]);
    const sql = fs.readFileSync(path.join(directory, name), 'utf8');
    const checksum = sha256(sql);
    if (checksum !== manifest.migrations.find((entry) => entry.name === name).sha256) throw failure('MIGRATION_SOURCE_CHANGED');
    // The runner owns the transaction. New nontransactional operations need a separate reviewed procedure.
    const statements = sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    if (/(^|;)\s*(BEGIN|COMMIT|ROLLBACK|END|VACUUM)\b|\bCONCURRENTLY\b/i.test(statements)) throw failure('MIGRATION_TRANSACTION_CONTROL');
    return { name, sql, sha256: checksum };
  });
  for (const [prefix, group] of groups) {
    if (group.length > 1 && JSON.stringify(group) !== JSON.stringify(manifest.duplicatePrefixes[prefix])) throw failure('MIGRATION_DUPLICATE_PREFIX');
  }
  const baseline = manifest.baseline ? fs.readFileSync(path.join(root, 'schema', manifest.baseline.file), 'utf8') : null;
  if (manifest.baseline && sha256(baseline) !== manifest.baseline.sha256) throw failure('SCHEMA_BASELINE_CHANGED');
  return { files, baseline, legacyNames: manifest.legacyNames };
};
module.exports = { loadManifest, sha256, failure };
