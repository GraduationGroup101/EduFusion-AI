require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { randomUUID } = require('node:crypto');
const http = require('node:http');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const request = require('supertest');
const db = require('../src/db');
const learning = require('../src/lectureStudy/database');
const { openStudyDatabase } = require('./helpers/betaStudyDatabase');
const { createSession } = require('../src/lib/session');
const { policy } = require('../src/beta/policy');
const ledger = require('../src/beta/store');
const study = require('../src/beta/study');
const local = require('../src/beta/studyLearning');
const worker = require('../src/beta/studyWorker');
const { Processor, processJob } = require('../scripts/lectureStudyWorker');
const legacyStore = require('../src/lectureStudy/store');
const { saveJob } = require('../src/db/appStore');
const { saveTranscript } = require('../src/db/lectureCache');
process.env.NODE_ENV = 'test';
process.env.LECTURE_STUDY_ENABLED = 'true';
process.env.LEARNING_DATABASE_URL = 'postgresql://synthetic@127.0.0.1/isolated_learning';
process.env.LECTURE_STUDY_EMBEDDINGS = 'false';
process.env.LEARNER_DAILY_LECTURES = '100';
const app = require('../src/app');
const flags = ['PRIVATE_BETA_ENABLED','PRIVATE_BETA_AI_ENABLED','PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED','PRIVATE_BETA_STUDY_ENABLED'];
const enable = () => { for (const flag of flags) process.env[flag] = 'true'; };
const sourceText = 'Routers select paths across networks. Packets travel along these routes. '.repeat(8);
const ready = () => ({ summary: 'Routers select paths.', concepts: ['Routing'],
  chunks: [{ id: 'c0001', text: sourceText, section: 's001', ordinal: 0, embedding: null }],
  sections: [{ id: 's001', title: 'Routing', summary: 'Routers select paths.', citations: ['c0001'] }] });
const questions = payload => ['mcq','tf','essay'].flatMap(type => Array.from({ length: payload[type] }, (_, i) => ({
  id: type + i, type, prompt: 'What does routing mean? ' + type + i,
  choices: type === 'mcq' ? ['Routing','Trees','Cars','Clouds'] : [],
  answer: type === 'mcq' ? 0 : type === 'tf' ? true : 'Selecting paths.',
  explanation: 'Routers select paths.', concept: 'Routing', citations: ['c0001'], rubric: type === 'essay' ? ['Mention paths'] : [] })));
for (const real of process.env.BETA_TEST_PG_ONLY === 'true' ? [true] : [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test(real ? 'Study separate PostgreSQL databases' : 'Study separate PGlite databases', async t => {
    const database = await openStudyDatabase(real);
    if (real) await db.query("SELECT setval(pg_get_serial_sequence('app_users','id'),50000,false)");
    const originalFetch = global.fetch;
    global.fetch = async () => { throw new Error('External network forbidden'); };
    let inferences = 0;
    const processor = { stop() {}, async run(context, _progress, admit) {
      await admit({ sequence: 1, purpose: 'generation' });
      inferences++;
      return context.kind === 'prepare' ? ready() : context.kind === 'chat'
        ? { answer: 'Routers select paths.', citations: ['c0001'], retrieval_mode: 'lexical' }
        : { questions: questions(context.payload) };
    } };
    const fixture = async (beta = true, source = true) => {
      const userId = (await db.query("SELECT edufusion_register_learner('Study fixture',$1,'university',NULL,NULL) AS id", [randomUUID() + '@example.test'])).rows[0].id;
      let cookie;
      await createSession({ headers: {}, get: () => undefined }, { cookie(name, value) { cookie = name + '=' + value; } }, { role: 'learner', id: userId });
      const owner = { userId, cookie, user: { id: userId, role: 'learner', is_active: true } };
      if (!beta) return owner;
      owner.participantId = randomUUID(); owner.campaignId = randomUUID();
      await db.query('INSERT INTO beta_campaigns(id,name,work_enabled) VALUES ($1,$2,true)', [owner.campaignId, 'Study fixture']);
      await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES ($1,$2,$3,clock_timestamp()+interval '7 days')", [owner.participantId, owner.campaignId, owner.userId]);
      for (const [feature, limits] of Object.entries(policy)) await db.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)', [owner.participantId, feature, limits.units]);
      if (source) {
        const { operation } = await ledger.reserve({ participantId: owner.participantId, feature: 'lecture_source', key: randomUUID(), requestHash: 'a'.repeat(64),
          videoId: 'abcdefghijk', durationSeconds: 3600, sourceOptions: { language: 'auto', clean: true } });
        owner.sourceId = operation.id; owner.jobId = 'beta-' + operation.id;
        await ledger.transition({ participantId: owner.participantId, operationId: operation.id, action: 'dispatch' });
        await ledger.transition({ participantId: owner.participantId, operationId: operation.id, action: 'commit', receipt: { status: 200, body: { status: 'completed', job_id: owner.jobId } } });
        await saveJob(owner.user, { job_id: owner.jobId, status: 'completed', video_id: 'abcdefghijk', title: 'Canonical lecture' });
        await saveTranscript(owner.jobId, 'cleaned', sourceText, { videoId: 'abcdefghijk', language: 'auto', mode: 'formatted', formatVersion: 'source-language-v2' });
      }
      owner.req = { user: owner.user, betaParticipant: { id: owner.participantId }, get: () => randomUUID() };
      return owner;
    };
    const call = (owner, method, path, body = {}, key = randomUUID()) => {
      const req = request(app)[method]('/api/lecture-study' + path).set('Cookie', owner.cookie).set('X-Requested-With', 'test');
      return method === 'get' ? req : req.set('Idempotency-Key', key).send(body);
    };
    const rows = async owner => (await db.query('SELECT * FROM beta_study_work WHERE participant_id=$1 ORDER BY created_at,id', [owner.participantId])).rows;
    const work = async id => (await db.query('SELECT * FROM beta_study_work WHERE id=$1', [id])).rows[0];
    const balance = async (owner, feature) => (await db.query('SELECT reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1 AND feature=$2', [owner.participantId, feature])).rows[0];
    const importSource = owner => call(owner, 'post', '/import', { job_id: owner.jobId });
    const prepare = async owner => {
      const response = await importSource(owner);
      assert.equal(response.status, 202, JSON.stringify(response.body)); owner.lectureId = response.body.lecture.id;
      const [job] = await rows(owner); await worker.execute(job, processor);
      assert.equal((await work(job.id)).state, 'published');
      assert.equal((await call(owner, 'get', '/lectures/' + owner.lectureId)).body.lecture.status, 'ready');
      return job;
    };
    try {
      enable();
      await t.test('default-off gates and unfinished Oral endpoints cannot start Study work', async () => {
        const owner = await fixture(), before = inferences;
        for (const flag of flags) { delete process.env[flag]; assert.equal((await importSource(owner)).status, 403); enable(); }
        assert.equal((await request(app).post('/api/oral-exam/sessions').set('Cookie', owner.cookie).set('X-Requested-With','test').send({})).body.code, 'beta_launch_pending');
        assert.equal((await rows(owner)).length, 0); assert.equal(inferences, before);
      });
      await t.test('disabled worker exits without connecting, and reconciliation/shutdown never executes inference', async () => {
        const childEnv = { ...process.env, PRIVATE_BETA_STUDY_ENABLED: 'false', PRIVATE_BETA_ENABLED: 'false',
          DATABASE_URL: 'postgresql://synthetic@127.0.0.1:9/not_a_database', LEARNING_DATABASE_URL: 'postgresql://synthetic@127.0.0.1:9/not_learning' };
        await promisify(execFile)(process.execPath, [path.resolve(__dirname, '../scripts/betaStudyWorker.js'), '--once'], { env: childEnv, timeout: 15000, windowsHide: true });
        const owner = await fixture(); await importSource(owner); const before = inferences;
        await worker.cycle(null);
        await worker.cycle(processor, () => false);
        assert.equal(inferences, before);
      });
      await t.test('concurrent URL/import aliases create one private canonical derivation without another source debit', async () => {
        const owner = await fixture(), before = inferences;
        const replies = await Promise.all(Array.from({ length: 16 }, (_, i) => i % 2 ? importSource(owner)
          : call(owner, 'post', '/lectures', { youtube_url: 'https://youtu.be/abcdefghijk' })));
        assert.ok(replies.every(reply => reply.status === 202), JSON.stringify(replies.map(reply => reply.body)));
        assert.equal(new Set(replies.map(reply => reply.body.lecture.id)).size, 1);
        const [job] = await rows(owner); assert.equal((await rows(owner)).length, 1);
        await Promise.all(Array.from({ length: 10 }, () => worker.execute(job, processor)));
        assert.equal(inferences, before + 1);
        assert.deepEqual(await balance(owner, 'lecture_source'), { reserved_units: 0, committed_units: 1 });
        assert.equal((await learning.query('SELECT count(*)::int AS n FROM study_jobs')).rows[0].n, 0, 'Legacy queue must never receive Beta work');
      });
      await t.test('foreign, incomplete, legacy and alternate source imports are rejected before learning writes', async () => {
        const owner = await fixture(), stranger = await fixture(), noSource = await fixture(true, false), before = inferences;
        assert.equal((await call(stranger, 'post', '/import', { job_id: owner.jobId })).status, 404);
        assert.equal((await call(owner, 'post', '/lectures', { youtube_url: 'https://youtu.be/lmnopqrstuv' })).status, 404);
        assert.equal((await call(owner, 'post', '/lectures', { youtube_url: 'https://youtu.be/abcdefghijk', language: 'ar' })).status, 404);
        assert.equal((await call(owner, 'post', '/import', { job_id: 'legacy-cache', transcript: sourceText })).status, 404);
        assert.equal((await call(noSource, 'post', '/lectures', { youtube_url: 'https://youtu.be/abcdefghijk' })).status, 404);
        await db.query("UPDATE beta_operations SET status='reconciling' WHERE id=$1", [owner.sourceId]);
        assert.equal((await importSource(owner)).status, 404);
        assert.equal(inferences, before);
      });
      await t.test('message retries dispatch once and distinct concurrent requests cannot overdraw six lifetime units', async () => {
        const owner = await fixture(); await prepare(owner); const key = randomUUID(), before = inferences;
        const path = '/lectures/' + owner.lectureId + '/messages';
        const replies = await Promise.all(Array.from({ length: 16 }, () => call(owner, 'post', path, { question: 'What is routing?' }, key)));
        assert.ok(replies.every(reply => reply.status === 202));
        const job = (await rows(owner)).find(row => row.kind === 'chat');
        await Promise.all(Array.from({ length: 8 }, () => worker.execute(job, processor)));
        assert.equal(inferences, before + 1);
        assert.equal((await call(owner, 'post', path, { question: 'What is routing?' }, key)).status, 200);
        const more = await Promise.all(Array.from({ length: 10 }, () => call(owner, 'post', path, { question: 'Explain routing' })));
        assert.equal(more.filter(reply => reply.status === 202).length, 5);
        assert.equal(more.filter(reply => reply.status === 429).length, 5);
        for (const row of (await rows(owner)).filter(row => row.kind === 'chat')) await worker.execute(row, processor);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 6 });
      });
      await t.test('native lecture tools and Study consume the exact same message and quiz buckets', async () => {
        const owner = await fixture(); await prepare(owner);
        // Simulate prior native work through the same authoritative ledger.
        for (const feature of ['lecture_message','lecture_quiz']) {
          const count = feature === 'lecture_message' ? 6 : 1;
          for (let i = 0; i < count; i++) {
            const { operation } = await ledger.reserve({ participantId: owner.participantId, feature, sourceOperationId: owner.sourceId,
              key: randomUUID(), requestHash: 'b'.repeat(64), ...(feature === 'lecture_quiz' ? { questionCount: 10 } : {}) });
            await ledger.transition({ participantId: owner.participantId, operationId: operation.id, action: 'dispatch' });
            await ledger.transition({ participantId: owner.participantId, operationId: operation.id, action: 'commit' });
          }
        }
        assert.equal((await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' })).status, 429);
        assert.equal((await call(owner, 'post', '/lectures/' + owner.lectureId + '/quizzes', { mcq: 1, tf: 0, essay: 0 })).status, 429);
      });
      await t.test('actual native endpoints and Study share credits and reject cross-endpoint key reuse', async () => {
        const owner = await fixture(); await prepare(owner);
        const previousFetch = global.fetch, groq = process.env.GROQ_API_KEY;
        process.env.GROQ_API_KEY = 'synthetic-only'; process.env.PRIVATE_BETA_LECTURE_TOOLS_ENABLED = 'true';
        let calls = 0;
        global.fetch = async (url, options) => {
          assert.equal(new URL(url).hostname, 'api.groq.com'); calls++;
          const input = JSON.parse(options.body);
          const value = input.response_format.json_schema.name === 'lecture_quiz'
            ? { questions: [{ type: 'mcq', prompt: 'What selects a path?', choices: ['Router','Screen','Keyboard','Cable'], answer_index: 0, answer: '', explanation: 'Routers select paths.' }] }
            : { answer: 'Routers select paths.', quotes: ['Routers select paths.'], covered: true };
          return Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });
        };
        const native = (kind, body, key = randomUUID()) => request(app).post('/api/lecture-scribe/jobs/' + owner.jobId + '/' + kind)
          .set('Cookie', owner.cookie).set('X-Requested-With','test').set('Idempotency-Key', key).send(body);
        try {
          const key = randomUUID();
          assert.equal((await native('chat', { question: 'Explain routing' }, key)).status, 200);
          assert.equal((await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain routing' }, key)).status, 409);
          assert.equal((await native('chat', { question: 'What is routing?' })).status, 200);
          for (let i = 0; i < 4; i++) {
            const result = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Study routing ' + i });
            await worker.execute(await work(result.body.job.id), processor);
          }
          assert.equal((await native('chat', { question: 'Another?' })).status, 429);
          assert.equal((await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Another?' })).status, 429);
          assert.equal((await native('quizzes', { num_mcq: 1 })).status, 201);
          assert.equal((await call(owner, 'post', '/lectures/' + owner.lectureId + '/quizzes', { mcq: 1, tf: 0, essay: 0 })).status, 429);
          assert.equal(calls, 3);
        } finally { global.fetch = previousFetch; delete process.env.PRIVATE_BETA_LECTURE_TOOLS_ENABLED;
          if (groq === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = groq; }
      });
      await t.test('one quiz, ten combined questions, and grading/reads after closed gates consume no further credits', async () => {
        const owner = await fixture(); await prepare(owner);
        const path = '/lectures/' + owner.lectureId + '/quizzes';
        assert.equal((await call(owner, 'post', path, { mcq: 10, tf: 1, essay: 0 })).status, 400);
        const key = randomUUID();
        const replies = await Promise.all(Array.from({ length: 10 }, () => call(owner, 'post', path, { mcq: 8, tf: 1, essay: 1 }, key)));
        assert.ok(replies.every(reply => reply.status === 202));
        const job = (await rows(owner)).find(row => row.kind === 'quiz'); await worker.execute(job, processor);
        assert.equal((await call(owner, 'post', path, { mcq: 1, tf: 0, essay: 0 })).status, 429);
        const before = inferences;
        for (const flag of flags) delete process.env[flag];
        await db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [owner.participantId]);
        try {
          assert.deepEqual((await call(owner, 'get', '/status')).body, { enabled: true, ai_enabled: false, worker_online: false });
          assert.equal((await call(owner, 'get', '/lectures')).body.lectures.length, 1);
          enable();
          assert.equal((await call(owner, 'get', '/status')).body.ai_enabled, false, 'Trial expiry still closes admission when global gates are open');
          for (const flag of flags) delete process.env[flag];
          const quiz = await call(owner, 'get', '/quizzes/' + job.id);
          assert.equal(quiz.status, 200); assert.equal(quiz.body.quiz.questions.length, 10);
          assert.equal(quiz.body.quiz.questions[0].answer, undefined);
          assert.equal((await call(owner, 'post', '/quizzes/' + job.id + '/attempts', { answers: {} })).status, 200);
          assert.equal((await call(owner, 'get', '/lectures/' + owner.lectureId + '/transcript')).status, 200);
          assert.equal((await call(owner, 'get', '/lectures/' + owner.lectureId + '/quizzes')).body.quizzes.length, 1);
          assert.deepEqual(await balance(owner, 'lecture_quiz'), { reserved_units: 0, committed_units: 1 });
          assert.equal(inferences, before);
        } finally { enable(); }
      });
      await t.test('primary reservation survives a learning outage and later transfers exactly once', async () => {
        const owner = await fixture(), query = learning.query;
        learning.query = async () => { throw new Error('synthetic learning outage'); };
        let reply;
        try { reply = await importSource(owner); assert.equal(reply.status, 202); }
        finally { learning.query = query; }
        const [job] = await rows(owner), before = inferences;
        await worker.execute(job, processor);
        await worker.execute(job, processor);
        assert.equal((await work(job.id)).state, 'published'); assert.equal(inferences, before + 1);
      });
      await t.test('learning storage headroom stops new inference while retaining durable intent for safe recovery', async () => {
        const owner = await fixture(); await importSource(owner); const [job] = await rows(owner), before = inferences;
        const transaction = learning.transaction;
        learning.transaction = fn => transaction(client => fn({ query: (sql, params) => sql.includes('pg_database_size')
          ? Promise.resolve({ rows: [{ bytes: 500 * 1024 * 1024 }], rowCount: 1 }) : client.query(sql, params) }));
        try { await worker.execute(job, processor); }
        finally { learning.transaction = transaction; }
        assert.equal(inferences, before); assert.equal((await work(job.id)).state, 'queued');
        await worker.execute(await work(job.id), processor);
        assert.equal((await work(job.id)).state, 'published'); assert.equal(inferences, before + 1);
      });
      await t.test('atomic reservation/outbox insertion rolls back together', async () => {
        const owner = await fixture(); await prepare(owner);
        await db.query(`CREATE FUNCTION reject_study_work() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.kind='chat' THEN RAISE EXCEPTION 'outbox unavailable'; END IF; RETURN NEW; END $$`);
        await db.query('CREATE TRIGGER reject_study_work BEFORE INSERT ON beta_study_work FOR EACH ROW EXECUTE FUNCTION reject_study_work()');
        try { assert.equal((await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' })).status, 503); }
        finally { await db.query('DROP TRIGGER reject_study_work ON beta_study_work'); await db.query('DROP FUNCTION reject_study_work()'); }
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 0 });
        assert.equal((await rows(owner)).length, 1);
      });
      await t.test('expired pre-inference leases can be reclaimed; old and duplicate admission tokens are fenced', async () => {
        const owner = await fixture(); await importSource(owner); const [job] = await rows(owner);
        const first = await worker.claim(job);
        await db.query("UPDATE beta_study_work SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1", [job.id]);
        const second = await worker.claim(job);
        assert.notEqual(first.token, second.token);
        await assert.rejects(worker.guard(first, 1), { code: 'beta_study_worker_fenced' });
        await worker.guard(second, 1);
        await assert.rejects(worker.guard(second, 1), { code: 'beta_study_worker_fenced' });
        await db.query("UPDATE beta_study_work SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1", [job.id]);
        await worker.reconcile(job);
        assert.equal((await work(job.id)).state, 'uncertain');
        assert.equal(await worker.claim(job), null);
      });
      await t.test('crash after possible inference, invalid output and retry endpoints never repeat inference', async () => {
        for (const invalid of [false, true]) {
          const owner = await fixture(); await prepare(owner);
          const queued = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain routing' });
          const id = queued.body.job.id, before = inferences;
          const broken = { stop() {}, async run(_context, _progress, admit) { await admit({ sequence: 1 }); inferences++; if (invalid) return { answer: 42 }; throw new Error('lost provider outcome'); } };
          await worker.execute(await work(id), broken);
          assert.equal((await work(id)).state, 'uncertain');
          await worker.execute(await work(id), processor);
          assert.equal((await call(owner, 'post', '/jobs/' + id + '/retry')).status, 202);
          assert.equal(inferences, before + 1);
          assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 1, committed_units: 0 });
        }
      });
      await t.test('reviewed paid-invalid resolution can end uncertainty without refund, replay or invalid output exposure', async () => {
        const owner = await fixture(); await prepare(owner);
        const key = randomUUID(), path = '/lectures/' + owner.lectureId + '/messages';
        const reply = await call(owner, 'post', path, { question: 'Explain' }, key);
        const id = reply.body.job.id;
        const invalid = { stop() {}, async run(_ctx, _progress, admit) { await admit({ sequence: 1 }); inferences++; return { answer: 42 }; } };
        await worker.execute(await work(id), invalid);
        // Synthetic reviewed operator evidence, never exposed as a runtime API.
        const receipt = { status: 502, body: { code: 'beta_result_unavailable', retryable: false, operation_id: id },
          context: { kind: 'study_terminal', evidence: 'synthetic-fenced-invalid-output' } };
        const resolve = () => ledger.transition({ participantId: owner.participantId, operationId: id, action: 'commit', receipt,
          persist: client => client.query("UPDATE beta_study_work SET state='terminal',receipt=$2::jsonb WHERE id=$1", [id, JSON.stringify(receipt)]) });
        await resolve(); await resolve();
        const before = inferences;
        assert.deepEqual((await call(owner, 'post', path, { question: 'Explain' }, key)).body, receipt.body);
        assert.equal((await call(owner, 'get', '/jobs/' + id)).status, 502);
        await worker.execute(await work(id), processor);
        assert.equal(inferences, before);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('staged result stays private during primary outage, then reconciles without another inference', async () => {
        const owner = await fixture(); await prepare(owner);
        const reply = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' });
        const row = await worker.claim(await work(reply.body.job.id)), before = inferences;
        await worker.context(row); await local.fence(row); await worker.admit(row, { sequence: 1 }); inferences++;
        const publication = await local.stage(row, { answer: 'Recovered answer', citations: ['c0001'] });
        assert.deepEqual((await call(owner, 'get', '/lectures/' + owner.lectureId + '/messages')).body.messages, []);
        const transaction = db.transaction; db.transaction = async () => { throw new Error('primary commit outage'); };
        try { await assert.rejects(worker.settle(await work(row.id), publication)); }
        finally { db.transaction = transaction; }
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 1, committed_units: 0 });
        await worker.reconcile(await work(row.id));
        assert.equal((await call(owner, 'get', '/lectures/' + owner.lectureId + '/messages')).body.messages[0].answer, 'Recovered answer');
        assert.equal(inferences, before + 1);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('lost settlement and learning acknowledgements recover the same receipt and debit once', async () => {
        const owner = await fixture(); await prepare(owner);
        const reply = await call(owner, 'post', '/lectures/' + owner.lectureId + '/quizzes', { mcq: 1, tf: 0, essay: 0 });
        const id = reply.body.job.id, before = inferences, acknowledge = local.acknowledge;
        local.acknowledge = async row => { await acknowledge(row); throw new Error('lost local acknowledgement'); };
        try { await worker.execute(await work(id), processor); }
        finally { local.acknowledge = acknowledge; }
        assert.equal((await work(id)).state, 'published');
        assert.equal((await work(id)).settlement_acked_at, null);
        await worker.reconcile(await work(id));
        assert.ok((await work(id)).settlement_acked_at);
        assert.equal(inferences, before + 1);
        assert.deepEqual(await balance(owner, 'lecture_quiz'), { reserved_units: 0, committed_units: 1 });
        const result = await request(app).get('/api/beta/operations/' + id).set('Cookie', owner.cookie);
        assert.equal(result.status, 200); assert.equal(result.body.job.result.quiz_id, id);
        const money=await db.query('SELECT accounted,state FROM beta_spend_reservations WHERE target_id=$1',[id]);
        assert.equal(money.rowCount,1);assert.equal(Number(money.rows[0].accounted),1);assert.equal(money.rows[0].state,'completed');
      });
      await t.test('lost primary COMMIT acknowledgement is resolved from the durable publication receipt', async () => {
        const owner = await fixture(); await prepare(owner);
        const reply = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' });
        const id = reply.body.job.id, before = inferences, transition = ledger.transition;
        ledger.transition = async input => { const result = await transition(input); if (input.action === 'commit') throw new Error('lost primary COMMIT acknowledgement'); return result; };
        try { await worker.execute(await work(id), processor); }
        finally { ledger.transition = transition; }
        assert.equal((await work(id)).state, 'published');
        await worker.reconcile(await work(id));
        assert.equal((await call(owner, 'get', '/jobs/' + id)).body.job.status, 'completed');
        assert.equal(inferences, before + 1);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('lost learning publication acknowledgement recovers staged work without inference replay', async () => {
        const owner = await fixture(); await prepare(owner);
        const reply = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' });
        const id = reply.body.job.id, before = inferences, stage = local.stage;
        local.stage = async (...args) => { await stage(...args); throw new Error('lost learning COMMIT acknowledgement'); };
        try { await worker.execute(await work(id), processor); }
        finally { local.stage = stage; }
        assert.equal((await work(id)).state, 'uncertain');
        await worker.reconcile(await work(id));
        assert.equal((await work(id)).state, 'published');
        assert.equal(inferences, before + 1);
      });
      await t.test('failed learning publication is never partially visible or automatically rerun', async () => {
        const owner = await fixture(); await prepare(owner);
        const reply = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' });
        const id = reply.body.job.id, before = inferences;
        await learning.query("CREATE FUNCTION reject_beta_publication() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic learning transaction failure'; END $$");
        await learning.query('CREATE TRIGGER reject_beta_publication BEFORE INSERT ON beta_study_publications FOR EACH ROW EXECUTE FUNCTION reject_beta_publication()');
        try { await worker.execute(await work(id), processor); }
        finally { await learning.query('DROP TRIGGER reject_beta_publication ON beta_study_publications'); await learning.query('DROP FUNCTION reject_beta_publication()'); }
        assert.equal((await learning.query('SELECT 1 FROM beta_study_publications WHERE id=$1', [id])).rowCount, 0);
        assert.deepEqual((await call(owner, 'get', '/lectures/' + owner.lectureId + '/messages')).body.messages, []);
        await worker.execute(await work(id), processor);
        assert.equal(inferences, before + 1);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 1, committed_units: 0 });
      });
      await t.test('contradictory primary rollback cannot overwrite a secondary inference fence', async () => {
        const owner = await fixture(); await prepare(owner);
        const response = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' });
        const job = await worker.claim(await work(response.body.job.id));
        await worker.context(job); await local.fence(job); await worker.admit(job, { sequence: 1 }); inferences++;
        // Simulate an independently restored primary execution record. The
        // secondary journal still proves that inference may have happened.
        await db.query("UPDATE beta_study_work SET state='queued',token=NULL,started_at=NULL,inference_count=0 WHERE id=$1", [job.id]);
        const before = inferences;
        await worker.execute(await work(job.id), processor);
        assert.equal((await work(job.id)).state, 'uncertain');
        assert.equal(inferences, before);
      });
      await t.test('pause, expiry, revocation and source changes are rechecked before worker inference', async () => {
        for (const change of [
          owner => db.query('UPDATE beta_campaigns SET work_enabled=false WHERE id=$1', [owner.campaignId]),
          owner => db.query('UPDATE beta_participants SET revoked_at=clock_timestamp() WHERE id=$1', [owner.participantId]),
          owner => db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [owner.participantId]),
          owner => db.query("UPDATE edufusion_lecture_transcripts SET content=content||' Changed' WHERE job_id=$1", [owner.jobId]),
        ]) {
          const owner = await fixture(); await importSource(owner); const [job] = await rows(owner), before = inferences;
          await change(owner);
          await assert.rejects(worker.execute(job, processor));
          assert.equal(inferences, before);
        }
      });
      await t.test('each inference is reauthorized, while valid completed work can settle after gate closure', async () => {
        const owner = await fixture(); await prepare(owner);
        const path = '/lectures/' + owner.lectureId + '/messages';
        let reply = await call(owner, 'post', path, { question: 'Explain first' });
        const denied = { stop() {}, async run(_ctx, _progress, admit) {
          await admit({ sequence: 1 }); inferences++;
          process.env.PRIVATE_BETA_STUDY_ENABLED = 'false';
          await admit({ sequence: 2 }); throw new Error('must not reach second inference');
        } };
        try { await worker.execute(await work(reply.body.job.id), denied); }
        finally { enable(); }
        assert.equal((await work(reply.body.job.id)).state, 'uncertain');
        reply = await call(owner, 'post', path, { question: 'Explain second' });
        const done = { stop() {}, async run(ctx, progress, admit) {
          const result = await processor.run(ctx, progress, admit); process.env.PRIVATE_BETA_STUDY_ENABLED = 'false'; return result;
        } };
        try {
          await worker.execute(await work(reply.body.job.id), done);
          assert.equal((await work(reply.body.job.id)).state, 'published');
          assert.equal((await call(owner, 'get', '/lectures/' + owner.lectureId + '/messages')).body.messages.length, 1);
        } finally { enable(); }
      });
      await t.test('clearing chat during inference hides the result but cannot erase its charge or operation fence', async () => {
        const owner = await fixture(); await prepare(owner);
        const reply = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' });
        const clearing = { stop() {}, async run(ctx, progress, admit) {
          const result = await processor.run(ctx, progress, admit);
          await study.tombstone(owner.req, owner.lectureId, false); return result;
        } };
        await worker.execute(await work(reply.body.job.id), clearing);
        assert.equal((await work(reply.body.job.id)).state, 'published');
        assert.deepEqual((await call(owner, 'get', '/lectures/' + owner.lectureId + '/messages')).body.messages, []);
        assert.equal((await call(owner, 'get', '/jobs/' + reply.body.job.id)).status, 410);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('learning manifest tampering cannot start inference and publication tampering cannot expose answers', async () => {
        const owner = await fixture(); await prepare(owner);
        const reply = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' });
        const job = await work(reply.body.job.id), before = inferences;
        await worker.context(job);
        await learning.query("UPDATE beta_study_jobs SET manifest=manifest||'{\"kind\":\"quiz\"}'::jsonb WHERE id=$1", [job.id]);
        await worker.execute(job, processor);
        assert.equal(inferences, before);
        const prepared = (await rows(owner)).find(row => row.kind === 'prepare');
        await learning.query("UPDATE beta_study_publications SET result=result||'{\"summary\":\"tampered\"}'::jsonb WHERE id=$1", [prepared.id]);
        assert.equal((await call(owner, 'get', '/lectures/' + owner.lectureId)).status, 409);
      });
      await t.test('foreign jobs/results, altered learning manifests and tombstones cannot bypass source ownership', async () => {
        const owner = await fixture(), stranger = await fixture(); await prepare(owner);
        assert.equal((await call(stranger, 'get', '/lectures/' + owner.lectureId)).status, 404);
        const reply = await call(owner, 'post', '/lectures/' + owner.lectureId + '/messages', { question: 'Explain' });
        await worker.execute(await work(reply.body.job.id), processor);
        assert.equal((await call(stranger, 'get', '/jobs/' + reply.body.job.id)).status, 404);
        assert.equal((await call(owner, 'delete', '/lectures/' + owner.lectureId + '/messages')).status, 200);
        assert.equal((await call(owner, 'get', '/jobs/' + reply.body.job.id)).status, 410);
        const count = inferences;
        await call(owner, 'delete', '/lectures/' + owner.lectureId);
        assert.equal((await call(owner, 'get', '/lectures/' + owner.lectureId)).status, 404);
        assert.equal((await importSource(owner)).status, 200);
        assert.equal((await call(owner, 'get', '/lectures/' + owner.lectureId + '/messages')).body.messages.length, 0);
        assert.equal(inferences, count);
        assert.deepEqual(await balance(owner, 'lecture_message'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('outbox source fields and primary identities are immutable to runtime', async () => {
        const owner = await fixture(); await importSource(owner);
        for (const [table, field] of [['beta_study_bindings','source_operation_id'], ['beta_study_bindings','id'], ['beta_study_work','payload'], ['beta_study_work','id']]) {
          await assert.rejects(db.transaction(async client => {
            await client.query('SET LOCAL ROLE edufusion_backend_runtime');
            await client.query(`UPDATE ${table} SET ${field}=${field} WHERE participant_id=$1`, [owner.participantId]);
          }), /permission denied/);
        }
      });
      await t.test('legacy Study queue and quotas remain independent; Beta-owned legacy rows cannot run', async () => {
        const legacy = await fixture(false), beta = await fixture();
        const source = require('../src/lectureStudy/validation').source({ youtube_url: 'https://youtu.be/lmnopqrstuv' });
        const saved = await legacyStore.createLecture(legacy.user, source, 'legacy-study-create');
        const job = await legacyStore.claimJob('legacy-test');
        assert.equal(job.id, saved.job.id);
        const replacement = { ...job, owner_key: 'user:' + beta.userId };
        const before = inferences;
        await assert.rejects(processJob(replacement, processor, () => false), /canonical Study admission/);
        assert.equal(inferences, before);
        assert.equal((await call(legacy, 'get', '/lectures')).body.lectures.length, 1);
      });
      await t.test('real JSONL Study preparation, grounded chat and quiz use hosted responses and one permit per request', async () => {
        const owner = await fixture();
        const imported=await importSource(owner);
        assert.equal(imported.status,202);
        owner.lectureId=imported.body.lecture.id;
        const [row] = await rows(owner);
        let calls = 0;
        const server = http.createServer(async (req, res) => {
          let body = ''; for await (const chunk of req) body += chunk;
          const input = JSON.parse(body), data = JSON.parse(input.messages[1].content); calls++;
          res.setHeader('Content-Type','application/json');
          assert.equal(input.model,'openai/gpt-oss-120b');
          assert.equal(input.provider.allow_fallbacks,false);
          assert.equal(input.response_format.type,'json_schema');
          const properties=input.response_format.json_schema.schema.properties;
          const citations=[data.evidence[0].id];
          let answer;
          if(properties.answerable) answer={answerable:true};
          else if(properties.answer) answer={answer:'Routers select paths.',citations};
          else if(properties.questions) answer={questions:[{type:'mcq',prompt:'Which device selects paths?',choices:['Router','Monitor','Printer','Mouse'],answer:'Router',explanation:'Routers select paths.',concept:'Routing',citations,rubric:[]}]};
          else answer={title:'Routing',summary:'Routers select paths.',concepts:['Routing'],citations};
          res.end(JSON.stringify({id:'synthetic-study-response-'+calls,usage:{cost:0.000012},choices:[{finish_reason:'stop',message:{content:JSON.stringify(answer)}}]}));
        });
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        const names=['PYTHONPATH','EDUFUSION_TEST_OPENROUTER_URL','ORAL_EXAM_API_KEY','BETA_ORAL_EXAM_API_KEY','PRIVATE_BETA_DATABASE_SPEND_ENABLED'];
        const previous=Object.fromEntries(names.map(name=>[name,process.env[name]]));
        process.env.PYTHONPATH=path.join(__dirname,'fixtures/studyCloud');
        process.env.EDUFUSION_TEST_OPENROUTER_URL='http://127.0.0.1:'+server.address().port;
        process.env.ORAL_EXAM_API_KEY='synthetic-study-cloud-key';
        process.env.BETA_ORAL_EXAM_API_KEY='synthetic-study-cloud-key';
        process.env.PRIVATE_BETA_DATABASE_SPEND_ENABLED='true';
        const realProcessor = new Processor();
        try {
          await worker.execute(row, realProcessor);
          assert.equal((await work(row.id)).state, 'published');
          assert.equal(calls, 1); assert.equal((await work(row.id)).inference_count, 1);
          const prefix='/lectures/'+owner.lectureId;
          const chat=await call(owner,'post',prefix+'/messages',{question:'How do routers select paths?'});
          assert.equal(chat.status,202);
          await worker.execute(await work(chat.body.job.id),realProcessor);
          const message=await work(chat.body.job.id);
          assert.equal(message.state,'published');
          assert.equal(message.inference_count,2);
          assert.equal(message.receipt.body.job.result.answer,'Routers select paths.');
          assert.deepEqual(message.receipt.body.job.result.citations,['c0001']);
          const quiz=await call(owner,'post',prefix+'/quizzes',{mcq:1,tf:0,essay:0});
          assert.equal(quiz.status,202);
          await worker.execute(await work(quiz.body.job.id),realProcessor);
          const result=await work(quiz.body.job.id);
          assert.equal(result.state,'published');
          assert.equal(result.inference_count,1);
          assert.equal((await call(owner,'get','/quizzes/'+result.id)).body.quiz.questions.length,1);
          await worker.execute(await work(chat.body.job.id),realProcessor);
          await worker.execute(await work(quiz.body.job.id),realProcessor);
          assert.equal(calls,4,'Completed jobs must not submit another paid request');
        } finally { realProcessor.stop(); await new Promise(resolve => server.close(resolve));
          for(const name of names){if(previous[name]===undefined)delete process.env[name];else process.env[name]=previous[name];} }
      });
    } finally {
      global.fetch = originalFetch;
      for (const flag of flags) delete process.env[flag];
      await database.close();
    }
  });
}
after(() => db.pool.end());
