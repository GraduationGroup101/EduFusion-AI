const { loadManifest, failure } = require('../src/db/migrationManifest');
const LOCK = 20260926; // Preserve the lock used by old released migrators.
const inspect = async (client, files) => {
  const info = (await client.query("SELECT current_database() AS database, current_setting('server_version_num')::int AS version")).rows[0];
  const exists = (await client.query("SELECT to_regclass('public.edufusion_schema_migrations') IS NOT NULL AS present")).rows[0].present;
  const rows = exists ? (await client.query("SELECT name, applied_at, to_jsonb(m)->>'sha256' AS sha256, to_jsonb(m)->>'provenance' AS provenance FROM public.edufusion_schema_migrations m ORDER BY name")).rows : [];
  const byName = new Map(files.map((file) => [file.name, file]));
  for (const row of rows) {
    if (!byName.has(row.name)) throw failure('MIGRATION_UNKNOWN_APPLIED');
    if (row.sha256 && row.sha256 !== byName.get(row.name).sha256) throw failure('MIGRATION_DATABASE_CHECKSUM');
  }
  const applied = new Set(rows.map((row) => row.name));
  const pending = files.filter((file) => !applied.has(file.name));
  if (pending.some((file) => rows.some((row) => row.name > file.name))) throw failure('MIGRATION_OUT_OF_ORDER');
  return { ...info, exists, rows, pending };
};
const migrate = async ({ apply = false, bootstrap = false, adoptLegacy = false, expectedDatabase, fixture = false, role, pool: suppliedPool } = {}) => {
  if (fixture && process.env.NODE_ENV !== 'test') throw failure('MIGRATION_FIXTURE_FORBIDDEN');
  if (apply && !fixture && !expectedDatabase) throw failure('MIGRATION_DATABASE_CONFIRMATION');
  const { files, baseline, legacyNames } = loadManifest();
  const pool = suppliedPool || require('../src/db').pool;
  const client = await pool.connect();
  let failed;
  try {
    if (role && role !== 'edufusion_schema_owner') throw failure('MIGRATION_ROLE');
    await client.query(apply ? 'BEGIN' : 'BEGIN READ ONLY');
    if (role) await client.query('SET LOCAL ROLE edufusion_schema_owner');
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '60s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '15s'");
    await client.query('SET LOCAL search_path = public, pg_catalog');
    if (apply && !(await client.query('SELECT pg_try_advisory_xact_lock($1) AS acquired', [LOCK])).rows[0].acquired) throw failure('MIGRATION_BUSY');
    const state = await inspect(client, files);
    if (expectedDatabase && state.database !== expectedDatabase) throw failure('MIGRATION_DATABASE_CONFIRMATION');
    if (!fixture && (state.version < 180000 || state.version >= 190000)) throw failure('MIGRATION_POSTGRES_VERSION');
    const legacy = state.rows.filter((row) => !row.sha256);
    if (apply && !fixture && !bootstrap && state.exists && !state.rows.length) throw failure('MIGRATION_EMPTY_LEDGER');
    if (apply && !fixture && legacy.length && JSON.stringify(state.rows.map(row=>row.name)) !== JSON.stringify(legacyNames)) throw failure('MIGRATION_LEGACY_MANIFEST_MISMATCH');
    if (!apply) {
      await client.query('ROLLBACK');
      return { mode: 'plan', database: state.database, pending: state.pending.map((file) => file.name), legacyUnverified: legacy.map((row) => row.name), requiresBootstrap: !state.exists };
    }
    const newlyApplied = new Set();
    if (bootstrap) {
      const count = (await client.query("SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')")).rows[0].n;
      if (count || state.exists) throw failure('SCHEMA_BOOTSTRAP_REQUIRES_EMPTY');
      await client.query(baseline);
      for (const name of legacyNames) await client.query('INSERT INTO edufusion_schema_migrations(name) VALUES($1)', [name]);
    } else if (!state.exists && !fixture) {
      throw failure('MIGRATION_UNTRACKED_SCHEMA');
    }
    if (legacy.length && !adoptLegacy && !fixture) throw failure('MIGRATION_LEGACY_ATTESTATION_REQUIRED');
    if (legacy.some((row) => !legacyNames.includes(row.name))) throw failure('MIGRATION_UNVERIFIED_NEW_ENTRY');
    if (!fixture && (bootstrap || adoptLegacy)) {
      await require('../src/db/schemaContract').assertProductionSchema(client.query.bind(client));
    }
    if (!state.exists && fixture) await client.query('CREATE TABLE edufusion_schema_migrations(name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
    for (const file of state.pending) {
      if (bootstrap && legacyNames.includes(file.name)) continue;
      await client.query(file.sql);
      await client.query('INSERT INTO edufusion_schema_migrations(name) VALUES($1)', [file.name]);
      newlyApplied.add(file.name);
    }
    for (const file of files) {
      const provenance = newlyApplied.has(file.name) ? 'executed' : bootstrap ? 'baseline_snapshot' : 'legacy_attested';
      await client.query('UPDATE edufusion_schema_migrations SET sha256=$2,provenance=$3,verified_at=NOW() WHERE name=$1 AND sha256 IS NULL', [file.name, file.sha256, provenance]);
    }
    if (!fixture) await require('../src/db/schemaContract').assertProductionSchema(client.query.bind(client),{integrity:true});
    await client.query('COMMIT');
    return { mode: 'applied', applied: [...newlyApplied], legacyAttested: legacy.map((row) => row.name), bootstrap };
  } catch (error) {
    failed = error;
    try { await client.query('ROLLBACK'); } catch { /* Retain original failure; never retry writes. */ }
    throw error;
  } finally { client.release(failed); }
};
const parseArguments = (args) => {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--apply') options.apply = true;
    else if (args[i] === '--bootstrap') options.bootstrap = true;
    else if (args[i] === '--adopt-legacy') options.adoptLegacy = true;
    else if (args[i] === '--role' && args[i+1] === 'edufusion_schema_owner') options.role = args[++i];
    else if (args[i] === '--expected-database' && args[i+1]) options.expectedDatabase = args[++i];
    else throw failure('MIGRATION_ARGUMENT');
  }
  if ((options.bootstrap || options.adoptLegacy) && !options.apply) throw failure('MIGRATION_APPLY_REQUIRED');
  return options;
};
if (require.main === module) {
  let pool;
  Promise.resolve().then(async () => {
    const options = parseArguments(process.argv.slice(2));
    require('dotenv').config();
    // An explicit operator connection may differ from the runtime read/write role.
    if (process.env.MIGRATION_DATABASE_URL) process.env.DATABASE_URL = process.env.MIGRATION_DATABASE_URL;
    pool = require('../src/db').pool;
    console.log(JSON.stringify(await migrate({ ...options, pool })));
  }).catch((error) => { console.error('Migration operation failed:', error.code || error.name); process.exitCode = 1; }).finally(() => pool?.end());
}
module.exports = { migrate, inspect, parseArguments };
