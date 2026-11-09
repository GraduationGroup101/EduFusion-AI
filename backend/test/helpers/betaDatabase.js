const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { PGlite } = require('@electric-sql/pglite');
const db = require('../../src/db');
const { migrate } = require('../../scripts/migrate');

async function openBetaDatabase(realPostgres, { spendFixtures = true, feedbackRole = false, feedbackAdmin = false } = {}) {
  const original = { query: db.pool.query, connect: db.pool.connect };
  let database;
  let owner;
  let databaseName;
  if (realPostgres) {
    if (!/^\d{4,5}$/.test(process.env.BETA_TEST_PG_PORT || '')) throw new Error('A local test port is required');
    const config = { host: '127.0.0.1', port: Number(process.env.BETA_TEST_PG_PORT),
      user: 'postgres', password: process.env.BETA_TEST_PG_PASSWORD || undefined, ssl: false };
    owner = new Pool({ ...config, database: 'edufusion_beta_test' });
    databaseName = 'edufusion_beta_access_' + randomUUID().replaceAll('-', '');
    await owner.query('CREATE DATABASE "' + databaseName + '"');
    database = new Pool({ ...config, database: databaseName, max: 20 });
    db.pool.query = database.query.bind(database);
    db.pool.connect = database.connect.bind(database);
  } else {
    database = await PGlite.create();
    const execute = async (sql, params = []) => {
      const result = !params.length && sql.split(';').length > 2
        ? (await database.exec(sql)).at(-1) : await database.query(sql, params);
      return { rows: result.rows || [], rowCount: result.rows?.length || result.affectedRows || 0 };
    };
    let tail = Promise.resolve();
    const claim = async () => {
      const previous = tail;
      let release;
      tail = new Promise(resolve => { release = resolve; });
      await previous;
      return release;
    };
    db.pool.query = async (...args) => {
      const release = await claim();
      try { return await execute(...args); }
      finally { release(); }
    };
    db.pool.connect = async () => ({ query: execute, release: await claim() });
  }
  await db.query(`DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
      CREATE ROLE edufusion_backend_runtime;
    END IF;
  END $$`);
  await db.query(`DO $$ BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_operator') THEN CREATE ROLE edufusion_beta_operator; END IF;
    IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_monitor') THEN CREATE ROLE edufusion_beta_monitor; END IF;
  END $$`);
  if (feedbackRole) await db.query(`DO $$ BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_feedback_maintenance') THEN CREATE ROLE edufusion_beta_feedback_maintenance; END IF;
  END $$`);
  if (feedbackAdmin) await db.query(`DO $$ BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_feedback_analyst') THEN CREATE ROLE edufusion_beta_feedback_analyst; END IF;
    IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_feedback_reviewer') THEN CREATE ROLE edufusion_beta_feedback_reviewer; END IF;
  END $$`);
  if (feedbackAdmin) await db.query(`ALTER DEFAULT PRIVILEGES GRANT ALL ON TABLES TO edufusion_beta_feedback_analyst,edufusion_beta_feedback_reviewer;
    ALTER DEFAULT PRIVILEGES GRANT ALL ON FUNCTIONS TO edufusion_beta_feedback_analyst,edufusion_beta_feedback_reviewer;`);
  // Deliberately broad defaults in the feedback suite prove 032 removes
  // accidental grants before exposing only its two intended capabilities.
  if (feedbackRole) await db.query(`ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO edufusion_backend_runtime,edufusion_beta_feedback_maintenance;
    ALTER DEFAULT PRIVILEGES GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO edufusion_backend_runtime,edufusion_beta_feedback_maintenance;`);
  await migrate();
  const spend = spendFixtures ? await require('./betaSpend').installSpendFixtures() : null;
  // Existing protected staging read grants, as in googleRegistrationPrivileges.
  // Beta table/column/function permissions come only from the migrations.
  await db.query('GRANT SELECT ON app_users TO edufusion_backend_runtime');
  await db.query('GRANT SELECT (id_student,student_name,email,pin_hash,pin_format,is_active,created_at) ON students TO edufusion_backend_runtime');
  return {
    async close() {
      if (spend) await spend.close();
      db.pool.query = original.query;
      db.pool.connect = original.connect;
      if (realPostgres) {
        await database.end();
        await owner.query('DROP DATABASE "' + databaseName + '"');
        await owner.end();
      } else await database.close();
    },
  };
}
module.exports = { openBetaDatabase };
