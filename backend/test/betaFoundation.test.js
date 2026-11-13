const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const { Pool } = require('pg');
const db = require('../src/db');
const beta = require('../src/beta/store');
const { policy } = require('../src/beta/policy');

// The real PostgreSQL variant only connects to a dedicated, empty local test DB.
const modes = ['pglite', ...(process.env.BETA_TEST_PG_PORT ? ['postgres'] : [])];
for (const mode of modes) {
  test(mode, async (t) => {
    let database;
    let databaseOwner, databaseName;
    const saved = { query: db.pool.query, connect: db.pool.connect, flag: process.env.PRIVATE_BETA_ENABLED };
    let query;
    let exec;
    let spendFixtures;
    if (mode === 'postgres') {
      assert.match(process.env.BETA_TEST_PG_PORT, /^\d{4,5}$/);
      const config = {
        host: '127.0.0.1', port: Number(process.env.BETA_TEST_PG_PORT),
        user: 'postgres', password: process.env.BETA_TEST_PG_PASSWORD || undefined,
        database: 'edufusion_beta_test', ssl: false, max: 20,
      };
      databaseOwner = new Pool(config);
      databaseName='edufusion_beta_foundation_'+randomUUID().replaceAll('-','');
      await databaseOwner.query('CREATE DATABASE "'+databaseName+'"');
      database = new Pool({...config,database:databaseName});
      const existing = await database.query("SELECT tablename FROM pg_tables WHERE schemaname='public'");
      assert.equal(existing.rowCount, 0, 'real test database must be empty');
      query = database.query.bind(database);
      exec = query;
      db.pool.connect = database.connect.bind(database);
    } else {
      database = await PGlite.create();
      query = async (sql, params = []) => {
        const result = await database.query(sql, params);
        return { rows: result.rows || [], rowCount: result.affectedRows ?? result.rows.length };
      };
      exec = (sql) => database.exec(sql);
      let tail = Promise.resolve();
      db.pool.connect = async () => {
        const previous = tail;
        let release;
        tail = new Promise((resolve) => { release = resolve; });
        await previous;
        return { query, release };
      };
    }
    db.pool.query = query;
    try {
      await exec(`DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
          CREATE ROLE edufusion_backend_runtime;
        END IF;
      END $$`);
      const directory = path.join(__dirname, '../migrations');
      const files = (await fs.readdir(directory)).filter((file) => /^\d+.*\.sql$/.test(file)).sort();
      for (const file of files.filter((file) => file < '022')) await exec(await fs.readFile(path.join(directory, file), 'utf8'));
      for (const role of ['admin', 'advisor', 'student', 'learner']) {
        await query('INSERT INTO app_users(username,password_hash,role) VALUES ($1,$2,$3)', [role, 'legacy-credential', role]);
      }
      await query("INSERT INTO learner_profiles(app_user_id,display_name,email,education_level) SELECT id,'Existing Learner','old@example.test','university' FROM app_users WHERE role='learner'");
      await query("INSERT INTO auth_identities(provider,provider_subject,email,email_verified,app_user_id) SELECT 'google','legacy-google-'||id,'old-'||id||'@example.test',true,id FROM app_users");
      await query("INSERT INTO edufusion_lecture_jobs(owner_key,job_id,job) VALUES ('user:4','old-job','{\"status\":\"completed\"}')");
      const identities = (await query('SELECT * FROM auth_identities ORDER BY id')).rows;
      const lectures = (await query('SELECT * FROM edufusion_lecture_jobs')).rows;
      const legacy = (await query('SELECT * FROM app_users ORDER BY id')).rows;
      await query("INSERT INTO auth_rate_limits(key,hits,reset_at) VALUES ('legacy-limit',7,clock_timestamp()+interval '1 hour')");
      const rates = (await query('SELECT * FROM auth_rate_limits')).rows;
      await exec(await fs.readFile(path.join(directory, '022_beta_foundation.sql'), 'utf8'));
      for (const file of files.filter((file) => file > '022_beta_foundation.sql')) {
        await exec(await fs.readFile(path.join(directory, file), 'utf8'));
      }
      spendFixtures = await require('./helpers/betaSpend').installSpendFixtures();
      await t.test('additive migration preserves every legacy role and daily counters', async () => {
        assert.deepEqual((await query('SELECT * FROM app_users ORDER BY id')).rows,
          legacy.map(user => ({ ...user, early_access_only: false })));
        assert.deepEqual((await query('SELECT * FROM auth_rate_limits')).rows, rates);
        assert.deepEqual((await query('SELECT * FROM auth_identities ORDER BY id')).rows, identities);
        assert.deepEqual((await query('SELECT * FROM edufusion_lecture_jobs')).rows, lectures);
        assert.equal((await query('SELECT * FROM beta_participants')).rowCount, 0);
        delete process.env.PRIVATE_BETA_ENABLED;
        assert.equal(await beta.findParticipant({ role: 'learner', id: 4 }), null);
        await assert.rejects(beta.reserve({}), { code: 'beta_disabled' });
        process.env.PRIVATE_BETA_ENABLED = 'true';
        for (const user of legacy) assert.equal(await beta.findParticipant(user), null);
        const originalRead = db.readQuery;
        db.readQuery = async () => { throw new Error('lookup failed'); };
        // Store calls the db module dynamically, so infrastructure errors propagate.
        try { await assert.rejects(beta.findParticipant({ role: 'learner', id: 4 }), /lookup failed/); }
        finally { db.readQuery = originalRead; }
      });

      const campaign = randomUUID();
      await query('INSERT INTO beta_campaigns(id,name) VALUES ($1,$2)', [campaign, 'Synthetic foundation test']);
      const participant = randomUUID();
      const learner = (await query("SELECT edufusion_register_learner('New trial','new@example.test','university',NULL,NULL) AS id")).rows[0].id;
      await query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES ($1,$2,$3,clock_timestamp()+interval '7 days')", [participant, campaign, learner]);
      for (const [feature, limits] of Object.entries(policy)) {
        await query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)', [participant, feature, limits.units]);
      }
      const input = (feature, extra = {}) => ({ participantId: participant, feature, key: randomUUID(), requestHash: 'a'.repeat(64), ...extra });
      const move = (operation, action) => beta.transition({ participantId: participant, operationId: operation.id, action });
      const balance = async (feature) => (await query('SELECT reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1 AND feature=$2', [participant, feature])).rows[0];
      await t.test('campaign defaults paused and rejects spending', async () => {
        await assert.rejects(beta.reserve(input('general_message')), { code: 'beta_work_paused' });
        assert.deepEqual(await balance('general_message'), { reserved_units: 0, committed_units: 0 });
        await query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1', [campaign]);
      });
      await t.test('source duration boundaries, source reuse and key conflicts', async () => {
        for (const [feature, seconds] of [['lecture_source', 3600], ['visual_source', 900]]) {
          await assert.rejects(beta.reserve(input(feature, { videoId: 'abcdefghijk', durationSeconds: seconds + 0.1 })), { code: 'beta_invalid_source' });
          await assert.rejects(beta.reserve(input(feature, { videoId: 'abcdefghijk' })), { code: 'beta_invalid_source' });
          const request = input(feature, { videoId: 'abcdefghijk', durationSeconds: seconds });
          const first = await beta.reserve(request);
          const alias = await beta.reserve({ ...request, key: randomUUID() });
          assert.equal(alias.operation.id, first.operation.id);
          assert.equal(alias.created, false);
          await assert.rejects(beta.reserve({ ...request, requestHash: 'b'.repeat(64) }), { code: 'beta_idempotency_conflict' });
          await assert.rejects(beta.reserve(input(feature, { videoId: '01234567890', durationSeconds: 1 })), { code: 'beta_quota_exhausted' });
          await move(first.operation, 'commitCached');
          assert.deepEqual(await balance(feature), { reserved_units: 0, committed_units: 1 });
        }
      });
      await t.test('all feature quotas persist, quizzes cap combined questions, settlement replays', async () => {
        for (const feature of Object.keys(policy).filter((name) => !name.endsWith('_source'))) {
          const extra = policy[feature].maxQuestions ? { questionCount: 10 } : {};
          if (policy[feature].maxQuestions) {
            await assert.rejects(beta.reserve(input(feature, { questionCount: 11 })), { code: 'beta_invalid_question_count' });
          }
          for (let i = 0; i < policy[feature].units; i++) {
            const request = input(feature, extra);
            const { operation } = await beta.reserve(request);
            assert.equal((await beta.reserve(request)).operation.id, operation.id);
            await move(operation, 'dispatch');
            await move(operation, 'uncertain');
            await move(operation, 'commit');
            assert.equal((await move(operation, 'commit')).changed, false);
            await assert.rejects(move(operation, 'releaseConfirmedFailure'), { code: 'beta_operation_conflict' });
          }
          await assert.rejects(beta.reserve(input(feature, extra)), { code: 'beta_quota_exhausted' });
          assert.deepEqual(await balance(feature), { reserved_units: 0, committed_units: policy[feature].units });
        }
      });
      await t.test('twenty competing connections reserve the last credit once', async () => {
        await query("UPDATE beta_allowances SET extra_units=1 WHERE participant_id=$1 AND feature='oral_session'", [participant]);
        const results = await Promise.allSettled(Array.from({ length: 20 }, () => beta.reserve(input('oral_session'))));
        const winners = results.filter((result) => result.status === 'fulfilled');
        assert.equal(winners.length, 1);
        for (const result of results.filter((result) => result.status === 'rejected')) assert.equal(result.reason.code, 'beta_quota_exhausted');
        const operation = winners[0].value.operation;
        const dispatches = await Promise.all(Array.from({ length: 20 }, () => move(operation, 'dispatch')));
        assert.equal(dispatches.filter((result) => result.changed).length, 1);
        await move(operation, 'uncertain');
        await assert.rejects(move(operation, 'cancel'), { code: 'beta_operation_conflict' });
        await move(operation, 'releaseConfirmedFailure');
        await move(operation, 'releaseConfirmedFailure');
        assert.deepEqual(await balance('oral_session'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('concurrent identical requests and fresh module instances replay persisted operations', async () => {
        await query("UPDATE beta_allowances SET extra_units=1 WHERE participant_id=$1 AND feature='general_message'", [participant]);
        const request = input('general_message');
        const replies = await Promise.all(Array.from({ length: 20 }, () => beta.reserve(request)));
        assert.equal(replies.filter((reply) => reply.created).length, 1);
        assert.equal(new Set(replies.map((reply) => reply.operation.id)).size, 1);
        delete require.cache[require.resolve('../src/beta/store')];
        const restarted = require('../src/beta/store');
        assert.equal((await restarted.reserve(request)).operation.id, replies[0].operation.id);
        await move(replies[0].operation, 'cancel');
      });
      await t.test('event persistence failure rolls back the entire reservation', async () => {
        await exec(`CREATE FUNCTION reject_beta_event() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN RAISE EXCEPTION 'synthetic persistence failure'; END $$;
          CREATE TRIGGER reject_beta_event BEFORE INSERT ON beta_usage_events
          FOR EACH ROW EXECUTE FUNCTION reject_beta_event();`);
        const beforeBalance = await balance('oral_session');
        const request = input('oral_session');
        try {
          await assert.rejects(beta.reserve(request), /synthetic persistence failure/);
          assert.deepEqual(await balance('oral_session'), beforeBalance);
          assert.equal((await query('SELECT * FROM beta_operation_keys WHERE request_key=$1', [request.key])).rowCount, 0);
        } finally {
          await exec('DROP TRIGGER reject_beta_event ON beta_usage_events; DROP FUNCTION reject_beta_event()');
        }
      });
      await t.test('paused, revoked and expired trials block new work, preserve replay and settlement', async () => {
        await query("UPDATE beta_allowances SET extra_units=1 WHERE participant_id=$1 AND feature='lecture_message'", [participant]);
        const request = input('lecture_message');
        const { operation } = await beta.reserve(request);
        await query('UPDATE beta_campaigns SET work_enabled=false WHERE id=$1', [campaign]);
        await assert.rejects(move(operation, 'dispatch'), { code: 'beta_work_paused' });
        await query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1', [campaign]);
        await query('UPDATE beta_participants SET revoked_at=clock_timestamp() WHERE id=$1', [participant]);
        await assert.rejects(move(operation, 'dispatch'), { code: 'beta_revoked' });
        await query("UPDATE beta_participants SET revoked_at=NULL,activated_at=clock_timestamp()-interval '8 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [participant]);
        await assert.rejects(move(operation, 'dispatch'), { code: 'beta_trial_expired' });
        assert.equal((await beta.reserve(request)).operation.id, operation.id);
        delete process.env.PRIVATE_BETA_ENABLED;
        assert.equal((await beta.findParticipant({ role: 'learner', id: learner })).id, participant);
        await move(operation, 'cancel');
        process.env.PRIVATE_BETA_ENABLED = 'true';
        const counts = (await query("SELECT event,count(*)::int AS n FROM beta_usage_events WHERE operation_id=$1 GROUP BY event", [operation.id])).rows;
        assert.ok(counts.every((row) => row.n === 1));
      });
      await t.test('restricted runtime can account but cannot mutate identities, grant extra credits or erase ledger', async () => {
        await query("UPDATE beta_participants SET expires_at=clock_timestamp()+interval '1 day' WHERE id=$1", [participant]);
        await query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1', [campaign]);
        const connection = mode === 'postgres' ? await database.connect() : { query, release() {} };
        const runtimeQuery = connection.query.bind(connection);
        const savedConnect = db.pool.connect;
        db.pool.query = runtimeQuery;
        db.pool.connect = async () => ({ query: runtimeQuery, release() {} });
        await runtimeQuery('SET ROLE edufusion_backend_runtime');
        try {
          await runtimeQuery('SELECT * FROM beta_operations LIMIT 1');
          for (const sql of ['DELETE FROM beta_usage_events', 'UPDATE beta_allowances SET extra_units=99', 'DELETE FROM beta_participants',
            'UPDATE beta_campaigns SET id=id', 'UPDATE beta_participants SET id=id', "UPDATE beta_campaigns SET work_enabled=true"]) {
            await assert.rejects(runtimeQuery(sql), { code: '42501' });
          }
          assert.equal((await beta.findParticipant({ role: 'learner', id: learner })).id, participant);
          const { operation } = await beta.reserve(input('oral_session'));
          await move(operation, 'dispatch');
          await move(operation, 'commit');
        } finally {
          await runtimeQuery('RESET ROLE');
          db.pool.query = query;
          db.pool.connect = savedConnect;
          connection.release();
        }
      });
    } finally {
      if (spendFixtures) await spendFixtures.close();
      db.pool.query = saved.query;
      db.pool.connect = saved.connect;
      if (saved.flag === undefined) delete process.env.PRIVATE_BETA_ENABLED;
      else process.env.PRIVATE_BETA_ENABLED = saved.flag;
      if (mode === 'postgres') {
        await database.end();await databaseOwner.query('DROP DATABASE "'+databaseName+'"');await databaseOwner.end();
      }
      else await database.close();
    }
  });
}

after(() => db.pool.end());
