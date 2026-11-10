require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { randomUUID } = require('node:crypto');
const db = require('../src/db');
const { openBetaDatabase } = require('./helpers/betaDatabase');
const { createSession } = require('../src/lib/session');
const { policy } = require('../src/beta/policy');
const request = require('supertest');
process.env.NODE_ENV = 'test';
process.env.QUESTION_GENERATOR_API_URL = 'https://quiz.synthetic.test';
const app = require('../src/app');

function output(form) {
  const sections = [];
  const names = { mcq: 'Multiple Choice Questions', tf: 'True / False Questions', essay: 'Essay Questions' };
  for (const type of ['mcq', 'tf', 'essay']) {
    const count = Number(form.get('num_' + type));
    if (!count) continue;
    let section = '[ ' + names[type] + ' ]\n';
    for (let i = 1; i <= count; i++) {
      section += 'Q' + i + ': Explain the router path ' + i + '.\n';
      section += type === 'mcq' ? 'A) Router\nB) Cable\nC) Monitor\nD) Mouse\nAnswer: A\n'
        : type === 'tf' ? 'Answer: True\n' : 'Model Answer: A router forwards packets.\n';
    }
    sections.push(section);
  }
  return sections.join('\n');
}
const flags = ['PRIVATE_BETA_ENABLED', 'PRIVATE_BETA_AI_ENABLED', 'PRIVATE_BETA_QUESTION_GENERATOR_ENABLED'];
const enable = () => { for (const name of flags) process.env[name] = 'true'; };

for (const real of [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test(real ? 'Generator PostgreSQL admission' : 'Generator PGlite admission', async t => {
    const database = await openBetaDatabase(real);
    // The app's existing burst limiter lives across both isolated databases in
    // this process. Distinct fixture IDs keep its real counters independent.
    if (real) await db.query("SELECT setval(pg_get_serial_sequence('app_users','id'),10000,false)");
    const savedFetch = global.fetch;
    for (const name of flags) delete process.env[name];
    let calls = 0;
    let respond = async (_url, options) => new Response(JSON.stringify({
      success: true, questions: output(options.body), filename: 'provider-name.txt', debug_secret: 'must-not-leak',
    }));
    global.fetch = async (url, options) => {
      assert.equal(String(url), 'https://quiz.synthetic.test/generate');
      calls++;
      return respond(url, options);
    };
    const fixture = async (trial = true) => {
      const userId = (await db.query("SELECT edufusion_register_learner('Synthetic',$1,'university',NULL,NULL) AS id", [randomUUID() + '@example.test'])).rows[0].id;
      let cookie;
      await createSession({ headers: {}, get: () => undefined }, { cookie(name, value) { cookie = name + '=' + value; } }, { role: 'learner', id: userId });
      if (!trial) return { cookie, userId };
      const campaignId = randomUUID();
      const participantId = randomUUID();
      await db.query('INSERT INTO beta_campaigns(id,name,work_enabled) VALUES ($1,$2,true)', [campaignId, 'Quota fixture']);
      await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES ($1,$2,$3,clock_timestamp()+interval '168 hours')", [participantId, campaignId, userId]);
      for (const [feature, limits] of Object.entries(policy)) {
        await db.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)', [participantId, feature, limits.units]);
      }
      return { cookie, userId, campaignId, participantId };
    };
    const generate = (owner, key, options = {}) => {
      let req = request(app).post(options.path || '/api/question-generator/generate')
        .set('Cookie', owner.cookie).set('X-Requested-With', 'test');
      if (key) req = req.set('Idempotency-Key', key);
      return req.attach('file', Buffer.from(options.text || 'Routers forward packets.'), options.filename || 'notes.txt')
        .field('num_mcq', String(options.mcq ?? 1)).field('num_tf', String(options.tf ?? 0))
        .field('num_essay', String(options.essay ?? 0)).field('language', options.language || 'en');
    };
    const balance = async owner => (await db.query("SELECT reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1 AND feature='document_generation'", [owner.participantId])).rows[0];
    const operation = async owner => (await db.query("SELECT * FROM beta_operations WHERE participant_id=$1 ORDER BY created_at", [owner.participantId])).rows[0];
    try {
      await t.test('disabled defaults and other feature paths cannot invoke providers', async () => {
        const owner = await fixture();
        assert.equal((await generate(owner, randomUUID())).body.code, 'beta_launch_pending');
        assert.equal(calls, 0);
        enable();
        for (const path of ['/api/chatbot/chat', '/api/lecture-scribe/jobs', '/api/lecture-scribe/visual/requests',
          '/api/lecture-study/lectures', '/api/oral-exam/sessions']) {
          const reply = await request(app).post(path).set('Cookie', owner.cookie).set('X-Requested-With', 'test').send({});
          assert.equal(reply.body.code, 'beta_launch_pending');
        }
        assert.equal(calls, 0);
      });
      await t.test('ordinary Learners retain keyless requests and the existing per-type question count', async () => {
        const owner = await fixture(false);
        const reply = await generate(owner, null, { mcq: 10, tf: 10, essay: 10 });
        assert.equal(reply.status, 200);
        assert.equal(reply.body.quiz.questions.length, 30);
        assert.equal(reply.body.debug_secret, 'must-not-leak', 'legacy response shape is retained');
        assert.equal((await db.query('SELECT * FROM beta_operations')).rowCount, 0);
      });
      await t.test('beta validation rejects missing keys and eleven total questions before reserving or calling', async () => {
        const owner = await fixture();
        const count = calls;
        assert.equal((await generate(owner, null)).status, 400);
        assert.equal((await generate(owner, randomUUID(), { mcq: 6, tf: 5 })).body.code, 'beta_invalid_question_count');
        assert.equal(calls, count);
        assert.deepEqual(await balance(owner), { reserved_units: 0, committed_units: 0 });
      });
      await t.test('success is atomically debited and replayed across module reload and closed admission', async () => {
        const owner = await fixture();
        const key = randomUUID();
        const before = calls;
        const first = await generate(owner, key, { mcq: 6, tf: 3, essay: 1 });
        assert.equal(first.status, 200);
        assert.equal(first.body.quiz.questions.length, 10);
        assert.equal(first.body.debug_secret, undefined);
        assert.equal(first.body.filename, 'notes.txt');
        assert.deepEqual((await generate(owner, key, { mcq: 6, tf: 3, essay: 1 })).body, first.body);
        assert.equal((await generate(owner, key, { text: 'Changed file' })).status, 409);
        assert.equal((await generate(owner, key, { mcq: 6, tf: 3, essay: 1, filename: 'renamed.txt' })).status, 409);
        assert.equal(calls, before + 1);
        assert.deepEqual(await balance(owner), { reserved_units: 0, committed_units: 1 });
        const op = await operation(owner);
        delete require.cache[require.resolve('../src/beta/questionGenerator')];
        const restarted = require('../src/beta/questionGenerator');
        assert.deepEqual((await restarted.readResult(owner.participantId, op.id)).body, first.body);
        for (const name of flags) delete process.env[name];
        await db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [owner.participantId]);
        const history = await request(app).get('/api/beta/operations/' + op.id).set('Cookie', owner.cookie);
        assert.equal(history.status, 200);
        assert.deepEqual(history.body, first.body);
        const foreign = await fixture();
        assert.equal((await request(app).get('/api/beta/operations/' + op.id).set('Cookie', foreign.cookie)).status, 404);
        enable();
      });
      await t.test('parallel identical retries dispatch once and retain the existing daily upload limit', async () => {
        const owner = await fixture();
        const before = calls;
        const key = randomUUID();
        const replies = await Promise.all(Array.from({ length: 20 }, () => generate(owner, key)));
        assert.ok(replies.every(reply => [200, 202].includes(reply.status)), JSON.stringify(replies.map(reply => [reply.status, reply.body.code])));
        assert.equal(calls, before + 1);
        assert.deepEqual(await balance(owner), { reserved_units: 0, committed_units: 1 });
        const limited = await generate(owner, randomUUID());
        assert.equal(limited.body.code, 'learner_quota_reached');
        assert.equal(calls, before + 1);
      });
      await t.test('a third logical generation exhausts the lifetime allowance', async () => {
        const owner = await fixture();
        const before = calls;
        assert.equal((await generate(owner, randomUUID())).status, 200);
        assert.equal((await generate(owner, randomUUID())).status, 200);
        assert.equal((await generate(owner, randomUUID())).body.code, 'beta_quota_exhausted');
        assert.equal(calls, before + 2);
      });
      await t.test('twenty distinct requests cannot overdraw the last credit', async () => {
        const owner = await fixture();
        await db.query("UPDATE beta_allowances SET base_units=1 WHERE participant_id=$1 AND feature='document_generation'", [owner.participantId]);
        const before = calls;
        const replies = await Promise.all(Array.from({ length: 20 }, () => generate(owner, randomUUID())));
        assert.equal(replies.filter(reply => reply.status === 200).length, 1);
        assert.equal(replies.filter(reply => reply.body.code === 'beta_quota_exhausted').length, 19);
        assert.equal(calls, before + 1);
      });
      await t.test('paused, expired and revoked participants cannot dispatch, including mixed-case routes', async () => {
        const owner = await fixture();
        const before = calls;
        const mixed = { path: '/API/QUESTION-GENERATOR/GENERATE/?view=1' };
        await db.query('UPDATE beta_campaigns SET work_enabled=false WHERE id=$1', [owner.campaignId]);
        assert.equal((await generate(owner, randomUUID(), mixed)).body.code, 'beta_work_paused');
        await db.query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1', [owner.campaignId]);
        await db.query('UPDATE beta_participants SET revoked_at=clock_timestamp() WHERE id=$1', [owner.participantId]);
        assert.equal((await generate(owner, randomUUID(), mixed)).body.code, 'beta_revoked');
        await db.query("UPDATE beta_participants SET revoked_at=NULL,activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [owner.participantId]);
        assert.equal((await generate(owner, randomUUID(), mixed)).body.code, 'beta_trial_expired');
        assert.equal(calls, before);
      });
      await t.test('an accepted request with a lost reply stays reserved and cannot repeat inference', async () => {
        const owner = await fixture();
        const before = calls;
        const original = respond;
        respond = async () => { throw Object.assign(new Error('Reply lost'), { name: 'AbortError' }); };
        try {
          const key = randomUUID();
          const first = await generate(owner, key);
          assert.equal(first.status, 202);
          assert.equal(first.body.status, 'reconciling');
          assert.equal((await generate(owner, key)).status, 202);
          assert.equal(calls, before + 1);
          assert.deepEqual(await balance(owner), { reserved_units: 1, committed_units: 0 });
        } finally { respond = original; }
      });
      await t.test('failed result persistence rolls back the debit and prevents duplicate provider calls', async () => {
        const owner = await fixture();
        const before = calls;
        await db.query(`CREATE FUNCTION reject_beta_result() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN RAISE EXCEPTION 'synthetic result storage failure'; END $$;
          CREATE TRIGGER reject_beta_result BEFORE INSERT ON beta_operation_results FOR EACH ROW EXECUTE FUNCTION reject_beta_result();`);
        const key = randomUUID();
        try {
          assert.equal((await generate(owner, key)).status, 202);
          assert.deepEqual(await balance(owner), { reserved_units: 1, committed_units: 0 });
          assert.equal((await db.query('SELECT * FROM beta_operation_results WHERE participant_id=$1', [owner.participantId])).rowCount, 0);
        } finally {
          await db.query('DROP TRIGGER reject_beta_result ON beta_operation_results');
          await db.query('DROP FUNCTION reject_beta_result()');
        }
        assert.equal((await generate(owner, key)).status, 202);
        assert.equal(calls, before + 1);
      });
      await t.test('a lost settlement acknowledgement recovers its committed receipt', async () => {
        const owner = await fixture();
        const before = calls;
        const transaction = db.transaction;
        let lost = false;
        db.transaction = async work => {
          const result = await transaction(work);
          if (!lost && result?.operation?.status === 'committed') { lost = true; throw new Error('Commit acknowledgement lost'); }
          return result;
        };
        try {
          const reply = await generate(owner, randomUUID());
          assert.equal(reply.status, 200);
          assert.equal(reply.body.success, true);
          assert.deepEqual(await balance(owner), { reserved_units: 0, committed_units: 1 });
          assert.equal(calls, before + 1);
        } finally { db.transaction = transaction; }
      });
      await t.test('malformed successful provider output holds its credit without retry', async () => {
        const owner = await fixture();
        const before = calls;
        const original = respond;
        respond = async () => new Response(JSON.stringify({ success: true, questions: 'Invalid quiz' }));
        try {
          const key = randomUUID();
          assert.equal((await generate(owner, key)).status, 202);
          assert.equal((await generate(owner, key)).status, 202);
          assert.equal(calls, before + 1);
          assert.deepEqual(await balance(owner), { reserved_units: 1, committed_units: 0 });
        } finally { respond = original; }
      });
      await t.test('runtime cannot mutate receipts or replace a committed result', async () => {
        const owner = await fixture();
        assert.equal((await generate(owner, randomUUID())).status, 200);
        const op = await operation(owner);
        const ledger = require('../src/beta/store');
        await assert.rejects(ledger.transition({ participantId: owner.participantId, operationId: op.id,
          action: 'commit', receipt: { status: 200, body: { changed: true } } }), { code: 'beta_operation_conflict' });
        for (const sql of ['UPDATE beta_operation_results SET operation_id=operation_id', 'DELETE FROM beta_operation_results']) {
          await assert.rejects(db.transaction(async client => {
            await client.query('SET LOCAL ROLE edufusion_backend_runtime');
            await client.query(sql);
          }), /permission denied/);
        }
      });
    } finally {
      for (const name of flags) delete process.env[name];
      global.fetch = savedFetch;
      await database.close();
    }
  });
}
after(() => db.pool.end());
