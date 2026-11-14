const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { PGlite } = require('@electric-sql/pglite');
const { openBetaDatabase } = require('./betaDatabase');
const db = require('../../src/lectureStudy/database');
const { migrate } = require('../../scripts/migrateLearning');
async function openStudyDatabase(real, options) {
  const primary = await openBetaDatabase(real, options);
  const original = { query: db.query, transaction: db.transaction };
  let database, owner, name;
  if (real) {
    const config = { host: '127.0.0.1', port: Number(process.env.BETA_TEST_PG_PORT), user: 'postgres',
      password: process.env.BETA_TEST_PG_PASSWORD || undefined, ssl: false };
    owner = new Pool({ ...config, database: 'edufusion_beta_test' });
    name = 'edufusion_beta_learning_' + randomUUID().replaceAll('-', '');
    await owner.query('CREATE DATABASE "' + name + '"');
    database = new Pool({ ...config, database: name, max: 20 });
    db.query = database.query.bind(database);
    db.transaction = async work => {
      const client = await database.connect();
      try { await client.query('BEGIN'); const result = await work(client); await client.query('COMMIT'); return result; }
      catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
    };
  } else {
    database = await PGlite.create();
    const execute = async (sql, params = []) => {
      const result = !params.length && sql.split(';').length > 2 ? (await database.exec(sql)).at(-1) : await database.query(sql, params);
      return { rows: result.rows || [], rowCount: result.rows?.length || result.affectedRows || 0 };
    };
    let tail = Promise.resolve();
    const lock = async () => { const previous = tail; let release; tail = new Promise(resolve => { release = resolve; }); await previous; return release; };
    db.query = async (...args) => { const release = await lock(); try { return await execute(...args); } finally { release(); } };
    db.transaction = async work => {
      const release = await lock();
      try { await execute('BEGIN'); const result = await work({ query: execute }); await execute('COMMIT'); return result; }
      catch (error) { await execute('ROLLBACK'); throw error; } finally { release(); }
    };
  }
  await db.query(`DO $$ BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_operator') THEN CREATE ROLE edufusion_beta_operator; END IF;
  END $$`);
  await migrate();
  return { async close() {
    Object.assign(db, original);
    if (real) { await database.end(); await owner.query('DROP DATABASE "' + name + '"'); await owner.end(); }
    else await database.close();
    await primary.close();
  } };
}
module.exports = { openStudyDatabase };
