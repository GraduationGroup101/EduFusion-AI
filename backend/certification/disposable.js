const { Pool } = require('pg');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { root, manifest, verifyPackage } = require('./package');
const { quote, primaryRoles, studyRoles, providerRoles } = require('./profiles');

// No DATABASE_URL, .env, arbitrary host, caller-selected database or remote SQL.
// This harness can only create/drop its own random databases on an explicitly
// acknowledged disposable loopback PostgreSQL 18 service.
async function openCluster(env = process.env) {
  if (env.DBCERT_DISPOSABLE !== 'yes' || !/^\d{4,5}$/.test(env.DBCERT_TEST_PG_PORT || '') || !env.DBCERT_TEST_PG_PASSWORD) throw new Error('disposable_postgres_required');
  const config = { host: '127.0.0.1', port: Number(env.DBCERT_TEST_PG_PORT), user: 'postgres',
    password: env.DBCERT_TEST_PG_PASSWORD, database: 'postgres', ssl: false, connectionTimeoutMillis: 5000 };
  const admin = new Pool(config), databases = [], pools = [], logins = [], owners = [];
  try {
    const version = Number((await admin.query('SHOW server_version_num')).rows[0].server_version_num);
    if (version < 180000 || version >= 190000) throw new Error('postgres_18_required');
    const prior = await admin.query('SELECT rolname FROM pg_roles WHERE rolname=ANY($1::text[])', [[...primaryRoles,...studyRoles,...providerRoles]]);
    if (prior.rowCount) throw new Error('fresh_disposable_capability_namespace_required');
  } catch (e) { await admin.end(); throw e; }
  async function roles() {
    for (const role of [...primaryRoles, ...studyRoles, ...providerRoles]) {
      await admin.query(`DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='${role}') THEN
        CREATE ROLE ${quote(role)} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; END IF; END $$`);
    }
  }
  async function database(kind) {
    const name = 'dbcert_' + randomUUID().replaceAll('-', '');
    const ownerName = 'dbcert_owner_' + randomUUID().replaceAll('-', '');
    const password = randomUUID() + randomUUID();
    await admin.query(`CREATE ROLE ${quote(ownerName)} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);
    owners.push(ownerName);
    await admin.query(`CREATE DATABASE ${quote(name)} OWNER ${quote(ownerName)} TEMPLATE template0`);
    databases.push(name);
    const owner = new Pool({ ...config, database: name, user: ownerName, password }); pools.push(owner);
    await owner.query(`REVOKE ALL ON DATABASE ${quote(name)} FROM PUBLIC; REVOKE CREATE ON SCHEMA public FROM PUBLIC`);
    return { name, kind, owner, ownerName };
  }
  async function credential(database, capability) {
    const user = 'dbcert_login_' + randomUUID().replaceAll('-', '');
    const secret = randomUUID() + randomUUID();
    await admin.query(`CREATE ROLE ${quote(user)} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${secret}'; GRANT ${quote(capability)} TO ${quote(user)} WITH INHERIT TRUE, SET FALSE`);
    logins.push(user);
    await database.owner.query(`GRANT CONNECT ON DATABASE ${quote(database.name)} TO ${quote(user)}`);
    const pool = new Pool({ ...config, database: database.name, user, password: secret }); pools.push(pool);
    return { pool, user, config: { ...config, database: database.name, user, password: secret } };
  }
  async function close() {
    await Promise.all(pools.map(p => p.end()));
    for (const name of databases) {
      if (!/^dbcert_[a-f0-9]{32}$/.test(name)) throw new Error('unsafe_disposable_cleanup');
      await admin.query(`DROP DATABASE ${quote(name)}`);
    }
    for (const login of logins) await admin.query('DROP ROLE ' + quote(login));
    for (const ownerName of owners) await admin.query('DROP ROLE ' + quote(ownerName));
    // The fresh-namespace guard proves these roles were created by this run.
    for (const role of [...primaryRoles,...studyRoles,...providerRoles]) {
      await admin.query('DROP ROLE IF EXISTS ' + quote(role));
    }
    await admin.end();
  }
  return { admin, roles, database, credential, close };
}
async function replay(database, { through = '999', failAfter, entries = manifest.migrations[database.kind] } = {}) {
  verifyPackage();
  const ledger = { primary: 'edufusion_schema_migrations', learning: 'study_schema_migrations', provider: 'dbcert_provider_migrations' }[database.kind];
  const client = await database.owner.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(20260926)');
    await client.query(`CREATE TABLE IF NOT EXISTS ${ledger}(name TEXT PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    for (const entry of entries.filter(e => path.basename(e.path).slice(0, 3) <= through)) {
      const name = path.basename(entry.path);
      if ((await client.query(`SELECT 1 FROM ${ledger} WHERE name=$1`, [name])).rowCount) continue;
      await client.query(fs.readFileSync(path.join(root, entry.fixture || entry.path), 'utf8'));
      await client.query(`INSERT INTO ${ledger}(name) VALUES($1)`, [name]);
      if (failAfter === name.slice(0, 3)) await client.query('SELECT 1/0');
    }
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}
module.exports = { openCluster, replay };
