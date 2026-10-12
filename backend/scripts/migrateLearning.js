const path = require('node:path');
const database = require('../src/lectureStudy/database');
const { loadManifest, failure } = require('../src/db/migrationManifest');
const { parseArguments } = require('./migrate');
const migrate = async ({ apply=false, bootstrap=false, expectedDatabase, fixture=false, db=database }={}) => {
  if(fixture && process.env.NODE_ENV!=='test')throw failure('MIGRATION_FIXTURE_FORBIDDEN');
  if(apply && !fixture && !expectedDatabase)throw failure('MIGRATION_DATABASE_CONFIRMATION');
  const {files}=loadManifest(path.join(__dirname,'../learning-migrations'),require('../schema/learning-migration-manifest.json'));
  return db.transaction(async client=>{
    if(!apply)await client.query('SET TRANSACTION READ ONLY');
    await client.query("SET LOCAL lock_timeout='5s'");await client.query("SET LOCAL statement_timeout='60s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout='15s'");
    await client.query('SET LOCAL search_path=public,pg_catalog');
    const info=(await client.query("SELECT current_database() AS database,current_setting('server_version_num')::int AS version")).rows[0];
    if(expectedDatabase && info.database!==expectedDatabase)throw failure('MIGRATION_DATABASE_CONFIRMATION');
    if(!fixture && (info.version<180000 || info.version>=190000))throw failure('MIGRATION_POSTGRES_VERSION');
    const exists=(await client.query("SELECT to_regclass('public.study_schema_migrations') IS NOT NULL AS present")).rows[0].present;
    const rows=exists?(await client.query("SELECT name,to_jsonb(m)->>'sha256' AS sha256 FROM study_schema_migrations m ORDER BY name")).rows:[];
    for(const row of rows){
      const file=files.find(file=>file.name===row.name);
      if(!file)throw failure('MIGRATION_UNKNOWN_APPLIED');
      if(row.sha256 && row.sha256!==file.sha256)throw failure('MIGRATION_DATABASE_CHECKSUM');
    }
    const pending=files.filter(file=>!rows.some(row=>row.name===file.name));
    if(pending.some(file=>rows.some(row=>row.name>file.name)))throw failure('MIGRATION_OUT_OF_ORDER');
    if(!apply)return {mode:'plan',pending:pending.map(file=>file.name),legacyUnverified:rows.filter(row=>!row.sha256).map(row=>row.name)};
    if(!fixture && exists && !rows.length)throw failure('MIGRATION_EMPTY_LEDGER');
    if(!fixture && rows.some(row=>!row.sha256))throw failure('LEARNING_LEGACY_AUDIT_REQUIRED');
    if(!(await client.query('SELECT pg_try_advisory_xact_lock(2026092601) AS acquired')).rows[0].acquired)throw failure('MIGRATION_BUSY');
    if(!exists){
      const count=(await client.query("SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')")).rows[0].n;
      if(!fixture && (!bootstrap || count))throw failure('SCHEMA_BOOTSTRAP_REQUIRES_EMPTY');
      await client.query('CREATE TABLE study_schema_migrations(name TEXT PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
    }else if(bootstrap)throw failure('SCHEMA_BOOTSTRAP_REQUIRES_EMPTY');
    for(const file of pending){await client.query(file.sql);await client.query('INSERT INTO study_schema_migrations(name) VALUES($1)',[file.name]);}
    for(const file of files)await client.query("UPDATE study_schema_migrations SET sha256=$2,provenance='executed',verified_at=NOW() WHERE name=$1 AND sha256 IS NULL",[file.name,file.sha256]);
    return {mode:'applied',applied:pending.map(file=>file.name)};
  });
};
if(require.main===module){
  Promise.resolve().then(()=>{
    const options=parseArguments(process.argv.slice(2));
    if(options.role || options.adoptLegacy)throw failure('LEARNING_LEGACY_AUDIT_REQUIRED');
    if(process.env.LEARNING_MIGRATION_DATABASE_URL)process.env.LEARNING_DATABASE_URL=process.env.LEARNING_MIGRATION_DATABASE_URL;
    return migrate(options);
  }).then(result=>console.log(JSON.stringify(result))).catch(error=>{
    console.error('Learning migration operation failed:',error.code||error.name);process.exitCode=1;
  }).finally(database.close);
}
module.exports={migrate};
