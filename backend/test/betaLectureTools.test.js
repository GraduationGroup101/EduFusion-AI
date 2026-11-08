require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { randomUUID, generateKeyPairSync } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const db = require('../src/db');
const { openBetaDatabase } = require('./helpers/betaDatabase');
const { createSession } = require('../src/lib/session');
const appStore = require('../src/db/appStore');
const cache = require('../src/db/lectureCache');
const ledger = require('../src/beta/store');
const tools = require('../src/lectureTools');
const identity = require('../src/lib/chatbotIdentity');
const { policy } = require('../src/beta/policy');
process.env.NODE_ENV = 'test';
process.env.GROQ_API_KEY = 'synthetic-only';
process.env.CHATBOT_API_URL = 'https://chatbot.synthetic.test';
process.env.QUESTION_GENERATOR_API_URL = 'https://quiz.synthetic.test';
process.env.QUESTION_GENERATOR_SERVICE_KEY = 'synthetic-quiz-service-key-at-least-32-bytes';
const keyDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'edufusion-lecture-tools-test-'));
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keyPath = path.join(keyDirectory, 'synthetic-key.pem');
fs.writeFileSync(keyPath, privateKey.export({ type: 'pkcs8', format: 'pem' }));
process.env.CHATBOT_SIGNING_KEY_FILE = keyPath;
process.env.CHATBOT_JWT_ISSUER = 'https://edufusion.synthetic.test';
process.env.CHATBOT_JWT_AUDIENCE = 'lecture-tools-test';
const app = require('../src/app');
const flags = ['PRIVATE_BETA_ENABLED', 'PRIVATE_BETA_AI_ENABLED', 'PRIVATE_BETA_LECTURE_TOOLS_ENABLED', 'PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED'];
const enable = () => { for (const flag of flags) process.env[flag] = 'true'; };
const transcript = 'A router selects the best path across networks. Packets travel through routers. '.repeat(6);
const answer = { answer: 'A router selects the best path.', sources: ['A router selects the best path'], covered: true };
const question = { type: 'mcq', prompt: 'What selects the best path?', choices: ['Router', 'Cable', 'Screen', 'Keyboard'],
  answer_index: 0, answer: 'Router', explanation: 'Routers select paths.' };
for (const real of [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test(real ? 'Lecture tools PostgreSQL accounting' : 'Lecture tools PGlite accounting', async t => {
    const database = await openBetaDatabase(real);
    if (real) await db.query("SELECT setval(pg_get_serial_sequence('app_users','id'),40000,false)");
    const originalFetch = global.fetch;
    let paid = 0, provision = async () => {}, outcome = 'ok', afterSend = async () => {};
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
    global.fetch = async (input, options) => {
      const url = new URL(input);
      assert.ok(['chatbot.synthetic.test', 'quiz.synthetic.test', 'api.groq.com'].includes(url.hostname), 'Real network forbidden: ' + input);
      if (url.pathname === '/internal/individual-grant') { await provision(); return json({ ok: true }); }
      if (url.hostname === 'chatbot.synthetic.test') jwt.verify(options.headers.Authorization.slice(7), publicKey,
        { algorithms: ['RS256'], issuer: process.env.CHATBOT_JWT_ISSUER, audience: process.env.CHATBOT_JWT_AUDIENCE });
      if (url.hostname === 'quiz.synthetic.test') assert.equal(options.headers['X-Service-Key'], process.env.QUESTION_GENERATOR_SERVICE_KEY);
      paid++;
      await afterSend();
      if (outcome === 'timeout') throw Object.assign(new Error('unknown paid outcome'), { name: 'TimeoutError' });
      if (outcome === 'http') return json({ error: 'private provider detail' }, 503);
      if (url.hostname === 'api.groq.com') {
        const body = JSON.parse(options.body);
        const quiz = body.response_format.json_schema.name === 'lecture_quiz';
        const wanted = quiz ? JSON.parse(body.messages[1].content).counts : null;
        const value = outcome === 'invalid' ? { broken: true } : quiz
          ? { questions: Array.from({ length: wanted.mcq }, () => ({ ...question })) }
          : { answer: answer.answer, quotes: answer.sources, covered: true };
        return json({ choices: [{ message: { content: JSON.stringify(value) } }] });
      }
      if (url.hostname === 'chatbot.synthetic.test') return json(outcome === 'invalid' ? { answer: 5 } : { ...answer, secret: 'never expose' });
      const count = Number(options.body.get('num_mcq'));
      return json({ success: true, questions: outcome === 'invalid' ? 'unparseable'
        : '[Multiple Choice Questions]\n' + Array.from({ length: count }, (_, i) => `Q${i + 1}: What selects the best path?\nA) Router\nB) Cable\nC) Screen\nD) Keyboard\nAnswer: A`).join('\n\n') });
    };
    const fixture = async (beta = true, source = true) => {
      const userId = (await db.query("SELECT edufusion_register_learner('Lecture fixture',$1,'university',NULL,NULL) AS id", [randomUUID() + '@example.test'])).rows[0].id;
      let cookie;
      await createSession({ headers: {}, get: () => undefined }, { cookie(name, value) { cookie = name + '=' + value; } }, { role: 'learner', id: userId });
      const owner = { cookie, userId, user: { id: userId, role: 'learner', is_active: true } };
      if (beta) {
        owner.participantId = randomUUID(); owner.campaignId = randomUUID();
        await db.query('INSERT INTO beta_campaigns(id,name,work_enabled) VALUES ($1,$2,true)', [owner.campaignId, 'Lecture fixture']);
        await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES ($1,$2,$3,clock_timestamp()+interval '7 days')", [owner.participantId, owner.campaignId, userId]);
        for (const [feature, limits] of Object.entries(policy)) await db.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)', [owner.participantId, feature, limits.units]);
        if (source) {
          const { operation } = await ledger.reserve({ participantId: owner.participantId, feature: 'lecture_source', key: randomUUID(),
            requestHash: 'a'.repeat(64), videoId: 'abcdefghijk', durationSeconds: 600, sourceOptions: { language: 'auto', clean: true } });
          owner.sourceId = operation.id; owner.jobId = 'beta-' + operation.id;
          await ledger.transition({ participantId: owner.participantId, operationId: operation.id, action: 'dispatch' });
          await ledger.transition({ participantId: owner.participantId, operationId: operation.id, action: 'commit',
            receipt: { status: 200, body: { status: 'completed', job_id: owner.jobId } } });
        }
      }
      owner.jobId ||= 'legacy-' + randomUUID();
      await appStore.saveJob(owner.user, { job_id: owner.jobId, video_id: 'abcdefghijk', status: 'completed', title: 'Synthetic lecture' });
      await cache.saveTranscript(owner.jobId, 'cleaned', transcript, { videoId: 'abcdefghijk', language: 'auto', mode: 'formatted', formatVersion: 'test' });
      return owner;
    };
    const post = (owner, kind = 'chat', body = { question: 'How do routers work?' }, key = randomUUID(), jobId = owner.jobId) => {
      const call = request(app).post('/api/lecture-scribe/jobs/' + jobId + '/' + kind).set('Cookie', owner.cookie).set('X-Requested-With', 'test');
      if (key) call.set('Idempotency-Key', key);
      return call.send(body);
    };
    const get = (owner, kind) => request(app).get('/api/lecture-scribe/jobs/' + owner.jobId + '/' + kind).set('Cookie', owner.cookie);
    const read = (owner, id) => request(app).get('/api/beta/operations/' + id).set('Cookie', owner.cookie);
    const ops = async owner => (await db.query("SELECT * FROM beta_operations WHERE participant_id=$1 AND feature IN ('lecture_message','lecture_quiz') ORDER BY created_at", [owner.participantId])).rows;
    const balance = async (owner, feature) => (await db.query('SELECT reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1 AND feature=$2', [owner.participantId, feature])).rows[0];
    try {
      enable(); delete process.env.CHATBOT_IDENTITY_MODE;
      await t.test('each default-off gate and unfinished tool denies paid admission', async () => {
        const owner = await fixture(), before = paid;
        for (const flag of flags) { delete process.env[flag]; assert.equal((await post(owner)).body.code, 'beta_launch_pending'); enable(); }
        for (const route of ['/api/lecture-study/lectures', '/api/oral-exam/sessions']) assert.equal((await request(app).post(route).set('Cookie', owner.cookie).set('X-Requested-With', 'test').send({})).body.code, 'beta_launch_pending');
        assert.equal(paid, before);
      });
      await t.test('six lifetime messages share the existing bucket, retry is free, seventh is denied', async () => {
        const owner = await fixture(), key = randomUUID(), before = paid;
        const first = await post(owner, 'chat', { question: 'First?' }, key);
        assert.equal(first.status, 200, JSON.stringify(first.body));
        assert.deepEqual((await post(owner, 'chat', { question: 'First?' }, key)).body, first.body);
        for (let i = 0; i < 5; i++) assert.equal((await post(owner)).status, 200);
        assert.equal((await post(owner)).body.code, 'beta_quota_exhausted');
        assert.equal(paid, before + 6);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 6 });
        assert.ok((await ops(owner)).every(op => op.source_operation_id === owner.sourceId));
      });
      await t.test('twenty identical concurrent requests produce one paid reply and one saved exchange', async () => {
        const owner = await fixture(), key = randomUUID(), before = paid;
        const replies = await Promise.all(Array.from({ length: 20 }, () => post(owner, 'chat', undefined, key)));
        assert.ok(replies.every(reply => [200, 202].includes(reply.status)), JSON.stringify(replies.map(reply => reply.body)));
        const [operation] = await ops(owner);
        assert.equal((await read(owner, operation.id)).status, 200);
        assert.equal((await get(owner, 'chat')).body.messages.length, 2);
        assert.equal(paid, before + 1);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('concurrent distinct requests cannot overdraw six messages or one quiz', async () => {
        const owner = await fixture(), before = paid;
        const originalTransition=ledger.transition,errors=[];let replies;
        ledger.transition=async input=>{try{return await originalTransition(input);}catch(error){errors.push({code:error.code,message:error.message,where:error.where});throw error;}};
        try{replies=await Promise.all(Array.from({ length: 14 }, () => post(owner)));}finally{ledger.transition=originalTransition;}
        assert.equal(replies.filter(reply => reply.status === 200).length, 6,JSON.stringify({replies:replies.map(reply=>({status:reply.status,body:reply.body})),errors}));
        assert.equal(replies.filter(reply => reply.status === 429).length, 8);
        const quizzes = await Promise.all(Array.from({ length: 10 }, () => post(owner, 'quizzes', { num_mcq: 10 })));
        assert.equal(quizzes.filter(reply => reply.status === 201).length, 1, JSON.stringify(quizzes.map(reply => reply.body)));
        assert.equal(paid, before + 7);
        assert.deepEqual(await balance(owner, 'lecture_quiz'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('combined maximum ten questions is enforced before provider and quota reservation', async () => {
        const owner = await fixture(), before = paid;
        assert.equal((await post(owner, 'quizzes', { num_mcq: 10, num_tf: 1 })).body.code, 'beta_invalid_question_count');
        assert.equal((await ops(owner)).length, 0); assert.equal(paid, before);
      });
      await t.test('concurrent quiz retries, payload changes and cross-feature keys cannot double charge', async () => {
        const owner = await fixture(), key = randomUUID(), before = paid;
        const replies = await Promise.all(Array.from({ length: 16 }, () => post(owner, 'quizzes', { num_mcq: 1 }, key)));
        assert.ok(replies.every(reply => [201, 202].includes(reply.status)));
        const [operation] = await ops(owner);
        const result = await read(owner, operation.id);
        assert.equal(result.status, 201);
        assert.deepEqual((await post(owner, 'quizzes', { num_mcq: 1 }, key)).body, result.body);
        assert.equal((await post(owner, 'quizzes', { num_mcq: 2 }, key)).status, 409);
        assert.equal((await post(owner, 'chat', undefined, key)).status, 409);
        assert.equal((await get(owner, 'quizzes')).body.quizzes.length, 1);
        assert.equal(paid, before + 1);
        assert.deepEqual(await balance(owner, 'lecture_source'), { reserved_units: 0, committed_units: 1 });
        assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 0, committed_units: 0 });
      });
      await t.test('foreign, legacy, pending, visual and missing owned canonical sources cannot generate', async () => {
        const owner = await fixture(), stranger = await fixture(), before = paid;
        assert.equal((await post(stranger, 'chat', undefined, randomUUID(), owner.jobId)).status, 404);
        const invalid = await fixture(true, false);
        assert.equal((await post(invalid)).status, 403);
        await db.query("UPDATE beta_operations SET status='reconciling' WHERE id=$1", [owner.sourceId]);
        assert.equal((await post(owner)).body.code, 'beta_source_required');
        await db.query("UPDATE beta_operations SET status='committed' WHERE id=$1", [owner.sourceId]);
        await db.query('DELETE FROM edufusion_lecture_jobs WHERE owner_key=$1 AND job_id=$2', ['user:' + owner.userId, owner.jobId]);
        assert.equal((await post(owner)).status, 404);
        assert.equal(paid, before);
      });
      await t.test('unforgeable permits fence direct Groq, canonical JWT and quiz routes even without request marker', async () => {
        const owner = await fixture(), before = paid;
        for (const mode of ['legacy', 'rs256']) {
          process.env.CHATBOT_IDENTITY_MODE = mode;
          const req = { user: owner.user, get: () => undefined, headers: {} };
          await assert.rejects(tools.answer({ title: 't', transcript, question: 'q', request: req }), { code: 'beta_provider_admission_required' });
          await assert.rejects(tools.generateQuestions({ title: 't', transcript, wanted: { mcq: 1, tf: 0, essay: 0 }, request: req }), { code: 'beta_provider_admission_required' });
          await assert.rejects(identity.request(req, '/api/lecture/answer', { method: 'POST', body: '{}' }), { code: 'beta_provider_admission_required' });
        }
        assert.equal(paid, before);
        delete process.env.CHATBOT_IDENTITY_MODE;
      });
      await t.test('canonical transport uses same durable quota, no secrets, and recovers saved quiz', async () => {
        process.env.CHATBOT_IDENTITY_MODE = 'rs256';
        const owner = await fixture(), key = randomUUID(), before = paid;
        try {
          const chat = await post(owner); assert.equal(chat.status, 200, JSON.stringify(chat.body)); assert.equal(chat.body.secret, undefined);
          const quiz = await post(owner, 'quizzes', { num_mcq: 1 }, key);
          assert.equal(quiz.status, 201, JSON.stringify(quiz.body));
          assert.deepEqual((await post(owner, 'quizzes', { num_mcq: 1 }, key)).body, quiz.body);
          assert.equal((await get(owner, 'quizzes')).body.quizzes[0].id, quiz.body.quiz.id);
          assert.equal(paid, before + 2);
        } finally { delete process.env.CHATBOT_IDENTITY_MODE; }
      });
      await t.test('pre-send pause, revocation, expiry and transcript edits stop at canonical boundary', async () => {
        process.env.CHATBOT_IDENTITY_MODE = 'rs256';
        try {
          for (const change of [
            owner => db.query('UPDATE beta_campaigns SET work_enabled=false WHERE id=$1', [owner.campaignId]),
            owner => db.query('UPDATE beta_participants SET revoked_at=clock_timestamp() WHERE id=$1', [owner.participantId]),
            owner => db.query('UPDATE app_users SET is_active=false WHERE id=$1', [owner.userId]),
            owner => db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [owner.participantId]),
            owner => db.query("UPDATE edufusion_lecture_transcripts SET content=content||' Changed' WHERE job_id=$1", [owner.jobId]),
          ]) {
            const owner = await fixture(), before = paid;
            provision = () => change(owner);
            assert.equal((await post(owner)).status, 503);
            assert.equal(paid, before);
            assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 0 });
          }
        } finally { provision = async () => {}; delete process.env.CHATBOT_IDENTITY_MODE; }
      });
      await t.test('uncertain HTTP, timeouts and invalid output never retry or refund paid work', async () => {
        for (const mode of ['legacy', 'rs256']) for (const failure of ['timeout', 'http', 'invalid']) {
          process.env.CHATBOT_IDENTITY_MODE = mode; outcome = failure;
          const owner = await fixture(), key = randomUUID(), before = paid;
          assert.equal((await post(owner, 'chat', undefined, key)).status, 202);
          assert.equal((await post(owner, 'chat', undefined, key)).status, 202);
          assert.equal(paid, before + 1);
          assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 1, committed_units: 0 });
          assert.deepEqual((await get(owner, 'chat')).body.messages, []);
        }
        outcome = 'ok'; delete process.env.CHATBOT_IDENTITY_MODE;
      });
      await t.test('failed atomic persistence leaves no saved result, receipt or debit and no repeat call', async () => {
        const owner = await fixture(), before = paid, key = randomUUID();
        const append = appStore.appendExchangeInTransaction;
        appStore.appendExchangeInTransaction = async (...args) => { await append(...args); throw new Error('synthetic transaction failure'); };
        try { assert.equal((await post(owner, 'chat', undefined, key)).status, 202); }
        finally { appStore.appendExchangeInTransaction = append; }
        assert.equal((await get(owner, 'chat')).body.messages.length, 0);
        assert.equal((await post(owner, 'chat', undefined, key)).status, 202);
        assert.equal(paid, before + 1);
        const [operation] = await ops(owner);
        assert.equal((await db.query('SELECT 1 FROM beta_operation_results WHERE operation_id=$1', [operation.id])).rowCount, 0);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 1, committed_units: 0 });
      });
      await t.test('quiz persistence and settlement roll back together if the final ledger event fails', async () => {
        const owner = await fixture(), key = randomUUID(), before = paid;
        await db.query(`CREATE FUNCTION reject_lecture_quiz_commit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
          IF NEW.event='committed' AND EXISTS(SELECT 1 FROM beta_operations WHERE id=NEW.operation_id AND feature='lecture_quiz')
          THEN RAISE EXCEPTION 'synthetic quiz settlement failure'; END IF; RETURN NEW; END $$`);
        await db.query('CREATE TRIGGER reject_lecture_quiz_commit BEFORE INSERT ON beta_usage_events FOR EACH ROW EXECUTE FUNCTION reject_lecture_quiz_commit()');
        try { assert.equal((await post(owner, 'quizzes', { num_mcq: 1 }, key)).status, 202); }
        finally { await db.query('DROP TRIGGER reject_lecture_quiz_commit ON beta_usage_events'); await db.query('DROP FUNCTION reject_lecture_quiz_commit()'); }
        assert.equal((await get(owner, 'quizzes')).body.quizzes.length, 0);
        assert.equal((await post(owner, 'quizzes', { num_mcq: 1 }, key)).status, 202);
        assert.equal(paid, before + 1);
        assert.deepEqual(await balance(owner, 'lecture_quiz'), { reserved_units: 1, committed_units: 0 });
      });
      await t.test('permanently invalid quiz output remains fenced rather than blindly generating again', async () => {
        const owner = await fixture(), key = randomUUID(), before = paid;
        outcome = 'invalid';
        try { assert.equal((await post(owner, 'quizzes', { num_mcq: 1 }, key)).status, 202); }
        finally { outcome = 'ok'; }
        assert.equal((await post(owner, 'quizzes', { num_mcq: 1 }, key)).status, 202);
        assert.equal((await post(owner, 'quizzes', { num_mcq: 1 })).status, 429);
        assert.equal((await get(owner, 'quizzes')).body.quizzes.length, 0);
        assert.equal(paid, before + 1);
      });
      await t.test('lost commit acknowledgement recovers receipt without duplicate history or charge', async () => {
        const owner = await fixture(), key = randomUUID(), before = paid, transition = ledger.transition;
        ledger.transition = async input => { const value = await transition(input); if (input.action === 'commit') throw new Error('lost acknowledgement'); return value; };
        try { assert.equal((await post(owner, 'chat', undefined, key)).status, 200); }
        finally { ledger.transition = transition; }
        assert.equal((await post(owner, 'chat', undefined, key)).status, 200);
        assert.equal((await get(owner, 'chat')).body.messages.length, 2);
        assert.equal(paid, before + 1);
      });
      await t.test('source changed after paid work prevents saving and retains the reservation', async () => {
        const owner = await fixture(), before = paid;
        afterSend = () => db.query("UPDATE edufusion_lecture_transcripts SET content=content||' Changed' WHERE job_id=$1", [owner.jobId]);
        try { assert.equal((await post(owner)).status, 202); }
        finally { afterSend = async () => {}; }
        assert.equal(paid, before + 1);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 1, committed_units: 0 });
        assert.equal((await get(owner, 'chat')).body.messages.length, 0);
      });
      await t.test('archive reads after expiry with gates/config off are free; cleared history cannot be resurrected', async () => {
        const owner = await fixture();
        assert.equal((await post(owner)).status, 200);
        assert.equal((await post(owner, 'quizzes', { num_mcq: 1 })).status, 201);
        const operations = await ops(owner), before = paid;
        await db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [owner.participantId]);
        for (const flag of flags) delete process.env[flag]; delete process.env.GROQ_API_KEY;
        try {
          assert.equal((await get(owner, 'chat')).body.messages.length, 2);
          assert.equal((await get(owner, 'quizzes')).body.quizzes.length, 1);
          for (const op of operations) assert.equal((await read(owner, op.id)).status, op.feature === 'lecture_message' ? 200 : 201);
          const stranger = await fixture(false);
          assert.equal((await read(stranger, operations[0].id)).status, 404);
          await appStore.deleteHistory(owner.user, 'lecture:' + owner.jobId);
          assert.equal((await read(owner, operations.find(op => op.feature === 'lecture_message').id)).status, 410);
          assert.equal(paid, before);
        } finally { enable(); process.env.GROQ_API_KEY = 'synthetic-only'; }
      });
      await t.test('runtime cannot mutate the source binding or primary-key identity', async () => {
        const owner = await fixture(); await post(owner);
        for (const column of ['source_operation_id', 'id']) await assert.rejects(db.transaction(async client => {
          await client.query('SET LOCAL ROLE edufusion_backend_runtime');
          await client.query(`UPDATE beta_operations SET ${column}=$1 WHERE participant_id=$2`, [randomUUID(), owner.participantId]);
        }), /permission denied/);
      });
      await t.test('legacy keyless chat and thirty-question quiz remain outside Beta ledger', async () => {
        const owner = await fixture(false), before = paid;
        const legacyQuestion = tools.generateQuestions;
        assert.equal((await post(owner, 'chat', undefined, null)).status, 200);
        let wanted;
        tools.generateQuestions = async input => { wanted = input.wanted; return [question]; };
        try { assert.equal((await post(owner, 'quizzes', { num_mcq: 10, num_tf: 10, num_essay: 10 }, null)).status, 201); }
        finally { tools.generateQuestions = legacyQuestion; }
        assert.deepEqual(wanted, { mcq: 10, tf: 10, essay: 10 });
        assert.equal(paid, before + 1);
        assert.equal((await db.query('SELECT 1 FROM beta_participants WHERE app_user_id=$1', [owner.userId])).rowCount, 0);
      });
    } finally {
      global.fetch = originalFetch;
      for (const flag of flags) delete process.env[flag];
      delete process.env.CHATBOT_IDENTITY_MODE;
      await database.close();
    }
  });
}
after(() => db.pool.end());
