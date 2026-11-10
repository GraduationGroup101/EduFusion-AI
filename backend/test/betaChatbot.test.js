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
const { saveJob } = require('../src/db/appStore');
const { saveTranscript } = require('../src/db/lectureCache');
const { policy } = require('../src/beta/policy');
const identity = require('../src/lib/chatbotIdentity');
const academic = require('../src/academicAssistant');
process.env.NODE_ENV = 'test';
process.env.CHATBOT_API_URL = 'https://chatbot.synthetic.test';
const app = require('../src/app');
const flags = ['PRIVATE_BETA_ENABLED', 'PRIVATE_BETA_AI_ENABLED', 'PRIVATE_BETA_CHATBOT_ENABLED'];
const enable = () => { for (const name of flags) process.env[name] = 'true'; };

const keyDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'edufusion-beta-chat-test-'));
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keyPath = path.join(keyDirectory, 'synthetic-key.pem');
fs.writeFileSync(keyPath, privateKey.export({ type: 'pkcs8', format: 'pem' }));
process.env.CHATBOT_SIGNING_KEY_FILE = keyPath;
process.env.CHATBOT_JWT_ISSUER = 'https://edufusion.synthetic.test';
process.env.CHATBOT_JWT_AUDIENCE = 'beta-chatbot-test';

for (const real of [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test(real ? 'Chatbot PostgreSQL accounting' : 'Chatbot PGlite accounting', async t => {
    const database = await openBetaDatabase(real);
    if (real) await db.query("SELECT setval(pg_get_serial_sequence('app_users','id'),20000,false)");
    const originalFetch = global.fetch;
    const originalAcademic = academic.respond;
    let academicCalls = 0;
    academic.respond = async (...args) => { academicCalls++; return originalAcademic(...args); };
    const documents = new Map(), conversations = new Map();
    let targetCalls = 0, provisionFails = false;
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
    const service = async (url, options, sub) => {
      const workspaceDocuments = () => [...documents.values()].filter(doc => doc.owner === sub);
      if (url.pathname === '/api/documents' && options.method === 'POST') {
        const id = randomUUID();
        const title = url.searchParams.get('filename');
        documents.set(id, { id, title, chunks: 1, owner: sub });
        return json({ id, title, chunks: 1, debug_secret: 'private-provider-debug' }, 201);
      }
      if (url.pathname === '/api/chat/gateway') {
        const input = JSON.parse(options.body);
        const ids = input.document_ids.length ? input.document_ids : workspaceDocuments().map(doc => doc.id);
        if (input.mode === 'documents' && ids.some(id => documents.get(id)?.owner !== sub)) return json({ code: 'not_found' }, 404);
        if (input.mode === 'documents' && !ids.length) return json({ answer: 'Do not trust this text', sources: [], status: 'no_source' });
        const answer = 'Synthetic answer: ' + input.question;
        const key = sub + ':' + input.conversation_id;
        const history = conversations.get(key) || [];
        // Mimic transitive provenance, including prior document context.
        const sources = input.mode === 'documents' ? [...new Set([...ids,
          ...history.filter(turn => turn.mode === 'documents').flatMap(turn => turn.sources)])] : [];
        history.push({ question: input.question, answer, sources, mode: input.mode, created_at: new Date().toISOString() });
        conversations.set(key, history);
        return json({ answer, sources: input.mode === 'documents' ? ids : [], status: 'answered', debug_secret: 'private-provider-debug' });
      }
      throw new Error('Unexpected expensive target');
    };
    let target = service;
    global.fetch = async (input, options) => {
      const url = new URL(input);
      assert.equal(url.origin, 'https://chatbot.synthetic.test', 'Real network operations forbidden');
      if (!options.headers.Authorization) {
        // Legacy gateway fallback, explicitly isolated from canonical tests.
        targetCalls++;
        return json({ answer: 'Legacy synthetic answer', legacy_field: true });
      }
      const claims = jwt.verify(options.headers.Authorization.slice(7), publicKey, { algorithms: ['RS256'],
        issuer: process.env.CHATBOT_JWT_ISSUER });
      if (url.pathname === '/internal/individual-grant') {
        assert.equal(claims.aud, 'beta-chatbot-test:provision');
        return json(provisionFails ? { code: 'chatbot_not_ready' } : { ready: true }, provisionFails ? 503 : 200);
      }
      assert.equal(claims.aud, 'beta-chatbot-test');
      if (options.method === 'POST') { targetCalls++; return target(url, options, claims.sub); }
      if (url.pathname === '/api/documents') return json({ documents: [...documents.values()].filter(doc => doc.owner === claims.sub) });
      if (url.pathname.startsWith('/api/documents/')) {
        const id = url.pathname.split('/').at(-1);
        const doc = documents.get(id);
        if (doc?.owner !== claims.sub) return json({ code: 'not_found' }, 404);
        if (options.method === 'DELETE') { documents.delete(id); return json({ deleted: true }); }
        return json(doc);
      }
      if (url.pathname.startsWith('/api/conversations/')) {
        const key = claims.sub + ':' + url.pathname.split('/').at(-1);
        if (options.method === 'DELETE') { conversations.delete(key); return json({ deleted: true }); }
        return json({ turns: (conversations.get(key) || []).filter(turn => turn.sources.every(id => documents.get(id)?.owner === claims.sub)) });
      }
      throw new Error('Unexpected provider path');
    };
    const fixture = async (trial = true) => {
      const userId = (await db.query("SELECT edufusion_register_learner('Synthetic',$1,'university',NULL,NULL) AS id", [randomUUID() + '@example.test'])).rows[0].id;
      let cookie;
      await createSession({ headers: {}, get: () => undefined }, { cookie(name, value) { cookie = name + '=' + value; } }, { role: 'learner', id: userId });
      const owner = { cookie, userId, sub: identity.claims({ id: userId, is_active: true }).sub };
      if (!trial) return owner;
      owner.participantId = randomUUID(); owner.campaignId = randomUUID();
      await db.query('INSERT INTO beta_campaigns(id,name,work_enabled) VALUES ($1,$2,true)', [owner.campaignId, 'Chatbot quota fixture']);
      await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES ($1,$2,$3,clock_timestamp()+interval '168 hours')", [owner.participantId, owner.campaignId, userId]);
      for (const [feature, limits] of Object.entries(policy)) await db.query(
        'INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)', [owner.participantId, feature, limits.units]);
      return owner;
    };
    const post = (owner, route, key) => {
      const req = request(app).post('/api/chatbot' + route).set('Cookie', owner.cookie).set('X-Requested-With', 'test');
      return key ? req.set('Idempotency-Key', key) : req;
    };
    const chat = (owner, key = randomUUID(), body = {}) => post(owner, '/chat', key).send({ question: 'Explain routers', ...body });
    const upload = (owner, key = randomUUID(), filename = 'notes.txt', bytes = 'Synthetic notes') =>
      post(owner, '/documents?filename=' + encodeURIComponent(filename), key).type('application/octet-stream').send(Buffer.from(bytes));
    const importLecture = (owner, job, key) => post(owner, '/documents/from-lecture/' + job, key).send({});
    const balance = async (owner, feature) => (await db.query('SELECT reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1 AND feature=$2', [owner.participantId, feature])).rows[0];
    const operations = async owner => (await db.query('SELECT * FROM beta_operations WHERE participant_id=$1 ORDER BY created_at', [owner.participantId])).rows;
    const read = (owner, id) => request(app).get('/api/beta/operations/' + id).set('Cookie', owner.cookie);
    const ownLecture = async owner => {
      const job = randomUUID();
      await saveJob({ id: owner.userId }, { job_id: job });
      await saveTranscript(job, 'cleaned', 'Synthetic transcript');
      return job;
    };
    try {
      process.env.CHATBOT_IDENTITY_MODE = 'rs256';
      for (const name of flags) delete process.env[name];
      await t.test('default-off gates and unfinished paths block beta inference and indexing', async () => {
        const owner = await fixture();
        const before = targetCalls;
        for (const run of [() => chat(owner), () => upload(owner), () => importLecture(owner, 'job', randomUUID())]) {
          assert.equal((await run()).body.code, 'beta_launch_pending');
        }
        enable();
        for (const name of flags) {
          delete process.env[name];
          assert.equal((await chat(owner)).body.code, 'beta_launch_pending');
          enable();
        }
        for (const route of ['/api/lecture-scribe/jobs', '/api/lecture-study/lectures', '/api/oral-exam/sessions',
          '/api/question-generator/generate', '/api/chatbot/shared/documents']) {
          const reply = await request(app).post(route).set('Cookie', owner.cookie).set('X-Requested-With', 'test').send({});
          assert.equal(reply.body.code, 'beta_launch_pending');
        }
        assert.equal(targetCalls, before);
      });
      await t.test('validation precedes academic dispatch, paid work and reservation', async () => {
        const owner = await fixture();
        const before = targetCalls, academicBefore = academicCalls;
        for (const body of [{ mode: 'unknown' }, { mode: 'general', document_ids: [randomUUID()] },
          { mode: 'documents', document_ids: ['bad'] }, { question: '' }, { session_id: 'lecture:secret' }]) {
          assert.equal((await chat(owner, randomUUID(), body)).status, 400);
        }
        assert.equal((await chat(owner, null)).body.code, 'beta_invalid_operation');
        assert.equal((await upload(owner, randomUUID(), '../invalid')).status, 400);
        assert.equal((await upload(owner, randomUUID(), 'empty.txt', '')).status, 400);
        assert.equal(academicCalls, academicBefore);
        assert.equal(targetCalls, before);
        assert.equal((await operations(owner)).length, 0);
      });
      await t.test('general messages exhaust exactly fifteen lifetime units and replay the first', async () => {
        const owner = await fixture();
        const before = targetCalls, key = randomUUID();
        const first = await chat(owner, key, { question: 'First question' });
        assert.equal(first.status, 200);
        assert.equal(first.body.debug_secret, undefined);
        for (let i = 1; i < 15; i++) assert.equal((await chat(owner, randomUUID(), { question: 'Question ' + i })).status, 200);
        assert.equal((await chat(owner)).body.code, 'beta_quota_exhausted');
        assert.deepEqual((await chat(owner, key, { question: 'First question' })).body, first.body);
        assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 0, committed_units: 15 });
        assert.equal(targetCalls, before + 15);
      });
      await t.test('PostgreSQL budget exhaustion is a safe Beta denial and saved replies remain readable', async () => {
        enable(); const owner = await fixture(), first = randomUUID();
        assert.equal((await chat(owner, first)).status, 200);
        const firstOperation = (await operations(owner))[0].id;
        const fund = (await db.query('SELECT ceiling FROM beta_spend_fund WHERE id')).rows[0];
        const total = (await db.query('SELECT sum(accounted) AS total FROM beta_spend_reservations')).rows[0].total;
        const retryKey = randomUUID(), before = targetCalls;
        try {
          await db.query('UPDATE beta_spend_fund SET ceiling=$1 WHERE id', [total]);
          const denied = await chat(owner, retryKey);
          assert.equal(denied.status, 403);
          assert.equal(denied.body.code, 'beta_budget_exhausted');
          assert.equal(denied.body.retryable, false);
          assert.equal(targetCalls, before);
          assert.equal((await read(owner, firstOperation)).status, 200);
          assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 1, committed_units: 1 });
        } finally {
          await db.query('UPDATE beta_spend_fund SET ceiling=$1 WHERE id', [fund.ceiling]);
        }
        assert.equal((await chat(owner, retryKey)).status, 200);
        assert.equal(targetCalls, before + 1);
        assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 0, committed_units: 2 });
      });
      await t.test('document chat owns its independent six-message lifetime bucket', async () => {
        const owner = await fixture();
        const doc = (await upload(owner)).body.id;
        const before = targetCalls;
        for (let i = 0; i < 6; i++) assert.equal((await chat(owner, randomUUID(), { question: 'Document question ' + i, mode: 'documents', document_ids: [doc] })).status, 200);
        assert.equal((await chat(owner, randomUUID(), { mode: 'documents', document_ids: [doc] })).body.code, 'beta_quota_exhausted');
        assert.equal((await chat(owner)).status, 200);
        assert.deepEqual(await balance(owner, 'document_message'), { reserved_units: 0, committed_units: 6 });
        assert.equal(targetCalls, before + 7);
      });
      await t.test('twenty identical concurrent chat retries dispatch and charge once', async () => {
        const owner = await fixture(), key = randomUUID(), before = targetCalls;
        const replies = await Promise.all(Array.from({ length: 20 }, () => chat(owner, key)));
        assert.ok(replies.every(reply => [200, 202].includes(reply.status)), JSON.stringify(replies.map(reply => reply.body)));
        assert.equal(targetCalls, before + 1);
        assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('twenty different keys cannot overdraw the last message', async () => {
        const owner = await fixture(), before = targetCalls;
        await db.query("UPDATE beta_allowances SET base_units=1 WHERE participant_id=$1 AND feature='general_message'", [owner.participantId]);
        const replies = await Promise.all(Array.from({ length: 20 }, () => chat(owner)));
        assert.equal(replies.filter(reply => reply.status === 200).length, 1);
        assert.equal(replies.filter(reply => reply.body.code === 'beta_quota_exhausted').length, 19);
        assert.equal(targetCalls, before + 1);
      });
      await t.test('lecture imports and raw uploads share one admission and cross-route replay', async () => {
        const owner = await fixture(), job = await ownLecture(owner), key = randomUUID(), before = targetCalls;
        const replies = await Promise.all(Array.from({ length: 10 }, () => [importLecture(owner, job, key),
          upload(owner, key, 'lecture-' + job + '.txt', 'Synthetic transcript')]).flat());
        assert.ok(replies.every(reply => [201, 202].includes(reply.status)));
        assert.equal(targetCalls, before + 1);
        assert.deepEqual(await balance(owner, 'document_ingest'), { reserved_units: 0, committed_units: 1 });
        assert.equal((await upload(owner)).body.code, 'beta_quota_exhausted');
        assert.equal((await importLecture(owner, job, randomUUID())).body.code, 'beta_quota_exhausted');
      });
      await t.test('different upload and import keys race for the same final ingestion unit', async () => {
        const owner = await fixture(), job = await ownLecture(owner), before = targetCalls;
        const replies = await Promise.all([upload(owner), importLecture(owner, job, randomUUID())]);
        assert.equal(replies.filter(reply => reply.status === 201).length, 1);
        assert.equal(replies.filter(reply => reply.body.code === 'beta_quota_exhausted').length, 1);
        assert.equal(targetCalls, before + 1);
      });
      await t.test('ownership rejects foreign documents, cached transcripts and result IDs before paid work', async () => {
        const owner = await fixture(), stranger = await fixture();
        const doc = (await upload(owner)).body.id, job = await ownLecture(owner), before = targetCalls;
        const reply = await chat(stranger, randomUUID(), { mode: 'documents', document_ids: [doc] });
        assert.equal(reply.status, 404);
        assert.equal((await importLecture(stranger, job, randomUUID())).status, 404);
        assert.equal((await read(stranger, (await operations(owner))[0].id)).status, 404);
        assert.equal((await operations(stranger)).length, 0);
        assert.equal(targetCalls, before);
      });
      await t.test('payload, session, mode and cross-feature key reuse conflict without new work', async () => {
        const owner = await fixture(), key = randomUUID();
        assert.equal((await chat(owner, key)).status, 200);
        const before = targetCalls;
        for (const body of [{ question: 'Changed question' }, { session_id: 'another' }, { mode: 'documents' }]) {
          assert.equal((await chat(owner, key, body)).status, 409);
        }
        assert.equal((await upload(owner, key)).status, 409);
        assert.equal(targetCalls, before);
      });
      await t.test('normalized document IDs and mixed-case endpoint retries reuse one charge', async () => {
        const owner = await fixture(), doc = (await upload(owner)).body.id, key = randomUUID(), before = targetCalls;
        const first = await chat(owner, key, { mode: 'documents', document_ids: [doc.toUpperCase(), doc] });
        assert.equal(first.status, 200);
        const replay = await request(app).post('/API/CHATBOT/CHAT/?display=1').set('Cookie', owner.cookie)
          .set('X-Requested-With', 'test').set('Idempotency-Key', key)
          .send({ question: 'Explain routers', mode: 'documents', document_ids: [doc] });
        assert.deepEqual(replay.body, first.body);
        assert.equal(targetCalls, before + 1);
        assert.deepEqual(await balance(owner, 'document_message'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('confirmed pre-target failure atomically refunds once and never retries that key', async () => {
        const owner = await fixture(), key = randomUUID(), before = targetCalls;
        provisionFails = true;
        try { assert.equal((await chat(owner, key)).status, 503); }
        finally { provisionFails = false; }
        assert.equal((await chat(owner, key)).status, 503);
        assert.equal(targetCalls, before);
        assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 0, committed_units: 0 });
        assert.equal((await chat(owner)).status, 200);
      });
      await t.test('target failures and permanently invalid output stay held without redispatch', async () => {
        const original = target;
        try {
          for (const outcome of ['lost', 'invalid', 'unknown-status', 'late-denial', 'busy']) {
            const owner = await fixture(), key = randomUUID(), before = targetCalls;
            target = async () => {
              if (outcome === 'lost') throw Object.assign(new Error('Lost reply'), { name: 'AbortError' });
              if (outcome === 'invalid') return json({ answer: '', sources: [] });
              if (outcome === 'unknown-status') return json({ answer: 'Synthetic malformed outcome', sources: [], status: 'unknown' });
              return json({ code: outcome === 'busy' ? 'chatbot_busy' : 'permission_denied' }, outcome === 'busy' ? 429 : 403);
            };
            assert.equal((await chat(owner, key)).status, 202);
            assert.equal((await chat(owner, key)).status, 202);
            assert.equal(targetCalls, before + 1);
            assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 1, committed_units: 0 });
          }
        } finally { target = original; }
      });
      await t.test('upload uncertainty does not free another import or a repeated upload', async () => {
        const owner = await fixture(), job = await ownLecture(owner), key = randomUUID(), before = targetCalls;
        const original = target;
        target = async () => { throw new Error('Index publication acknowledgement lost'); };
        try { assert.equal((await upload(owner, key)).status, 202); }
        finally { target = original; }
        assert.equal((await upload(owner, key)).status, 202);
        assert.equal((await importLecture(owner, job, randomUUID())).body.code, 'beta_quota_exhausted');
        assert.equal(targetCalls, before + 1);
      });
      await t.test('deleting a document never restores ingestion credit or revives its receipt', async () => {
        const owner = await fixture(), key = randomUUID(), doc = (await upload(owner, key)).body.id, before = targetCalls;
        assert.equal((await request(app).delete('/api/chatbot/documents/' + doc).set('Cookie', owner.cookie).set('X-Requested-With', 'test')).status, 200);
        assert.equal((await upload(owner, key)).status, 404);
        assert.equal((await upload(owner)).body.code, 'beta_quota_exhausted');
        assert.equal(targetCalls, before);
      });
      await t.test('no-source output is application-owned and replays without model work', async () => {
        const owner = await fixture(), key = randomUUID(), before = targetCalls;
        const first = await chat(owner, key, { mode: 'documents' });
        assert.equal(first.status, 200);
        assert.equal(first.body.answer, 'No accessible document evidence was found.');
        assert.deepEqual((await chat(owner, key, { mode: 'documents' })).body, first.body);
        assert.equal(targetCalls, before + 1);
      });
      await t.test('revoked transitive context cannot be recovered from durable receipts', async () => {
        const owner = await fixture();
        const firstDoc = (await upload(owner)).body.id;
        const secondDoc = randomUUID();
        documents.set(secondDoc, { id: secondDoc, owner: owner.sub, title: 'Synthetic granted document', chunks: 1 });
        assert.equal((await chat(owner, randomUUID(), { question: 'Context', mode: 'documents', document_ids: [firstDoc] })).status, 200);
        assert.equal((await chat(owner, randomUUID(), { question: 'Follow up', mode: 'documents', document_ids: [secondDoc] })).status, 200);
        const ops = await operations(owner), latest = ops.at(-1), before = targetCalls;
        documents.delete(firstDoc);
        const hidden = await read(owner, latest.id);
        assert.equal(hidden.status, 409);
        assert.equal(hidden.body.code, 'source_changed');
        assert.equal(hidden.body.answer, undefined);
        assert.equal((await read(owner, ops[0].id)).status, 404);
        assert.equal(targetCalls, before);
        assert.deepEqual(await balance(owner, 'document_ingest'), { reserved_units: 0, committed_units: 1 });
      });
      await t.test('durable success survives module reload, trial expiry and closed admission', async () => {
        const owner = await fixture(), first = await chat(owner), op = (await operations(owner))[0];
        delete require.cache[require.resolve('../src/beta/chatbot')];
        const restarted = require('../src/beta/chatbot');
        assert.deepEqual((await restarted.readResult({ user: { id: owner.userId, is_active: true }, betaParticipant: { id: owner.participantId } }, op.id)).body, first.body);
        await db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [owner.participantId]);
        for (const name of flags) delete process.env[name];
        const before = targetCalls;
        assert.deepEqual((await read(owner, op.id)).body, first.body);
        assert.equal(targetCalls, before);
        enable();
      });
      await t.test('cleared history cannot be bypassed with a saved general answer receipt', async () => {
        const owner = await fixture();
        assert.equal((await chat(owner)).status, 200);
        const op = (await operations(owner))[0], before = targetCalls;
        assert.equal((await request(app).delete('/api/chatbot/history/default').set('Cookie', owner.cookie).set('X-Requested-With', 'test')).status, 200);
        const reply = await read(owner, op.id);
        assert.equal(reply.status, 409);
        assert.equal(reply.body.answer, undefined);
        assert.equal(targetCalls, before);
      });
      await t.test('a browser disconnect cannot cancel durable settlement or cause redispatch', async () => {
        const owner = await fixture(), key = randomUUID(), before = targetCalls, original = target;
        let started, release;
        const entered = new Promise(resolve => { started = resolve; });
        const barrier = new Promise(resolve => { release = resolve; });
        target = async (...args) => { started(); await barrier; return service(...args); };
        const server = await new Promise(resolve => {
          const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
        });
        const req = request(server).post('/api/chatbot/chat').set('Cookie', owner.cookie)
          .set('X-Requested-With', 'test').set('Idempotency-Key', key).send({ question: 'Explain routers' });
        const pending = req.then(() => {}, () => {});
        try {
          await entered;
          req.abort();
          release();
          await pending;
          const until = Date.now() + 5000;
          while ((await balance(owner, 'general_message')).committed_units !== 1 && Date.now() < until) {
            await new Promise(resolve => setTimeout(resolve, 20));
          }
          assert.equal((await chat(owner, key)).status, 200);
          assert.equal(targetCalls, before + 1);
          assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 0, committed_units: 1 });
        } finally {
          release(); target = original;
          server.closeAllConnections();
          await new Promise(resolve => server.close(resolve));
        }
      });
      await t.test('settlement storage failure holds the credit and prevents a repeated paid call', async () => {
        const owner = await fixture(), key = randomUUID(), before = targetCalls;
        await db.query(`CREATE FUNCTION reject_chat_result() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN RAISE EXCEPTION 'synthetic receipt storage failure'; END $$;
          CREATE TRIGGER reject_chat_result BEFORE INSERT ON beta_operation_results FOR EACH ROW EXECUTE FUNCTION reject_chat_result();`);
        try { assert.equal((await chat(owner, key)).status, 202); }
        finally { await db.query('DROP TRIGGER reject_chat_result ON beta_operation_results'); await db.query('DROP FUNCTION reject_chat_result()'); }
        assert.equal((await chat(owner, key)).status, 202);
        assert.equal(targetCalls, before + 1);
        assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 1, committed_units: 0 });
      });
      await t.test('lost commit and confirmed-release acknowledgements recover durable outcomes', async () => {
        for (const status of ['committed', 'released']) {
          const owner = await fixture(), key = randomUUID(), transaction = db.transaction;
          let lost = false;
          db.transaction = async work => {
            const result = await transaction(work);
            if (!lost && result?.operation?.status === status) { lost = true; throw new Error('Acknowledgement lost'); }
            return result;
          };
          provisionFails = status === 'released';
          try {
            const first = await chat(owner, key);
            assert.equal(first.status, status === 'committed' ? 200 : 503);
            assert.deepEqual((await chat(owner, key)).body, first.body);
            assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 0, committed_units: status === 'committed' ? 1 : 0 });
          } finally { db.transaction = transaction; provisionFails = false; }
        }
      });
      await t.test('an evidence-backed terminal invalid result can settle once without retry or refund', async () => {
        const owner = await fixture(), key = randomUUID(), original = target, before = targetCalls;
        target = async () => json({ answer: '', sources: [] });
        try { assert.equal((await chat(owner, key)).status, 202); }
        finally { target = original; }
        const op = (await operations(owner))[0];
        // Simulate future separately authorized operator resolution, after the
        // old producer is fenced and its permanently invalid completion proven.
        const command = { participantId: owner.participantId, operationId: op.id, action: 'commit', receipt: {
          status: 502, body: { code: 'beta_result_unavailable', operation_id: op.id, retryable: false },
          context: { resolution: 'invalid_output', evidence: 'synthetic-review-ticket' },
        } };
        const ledger = require('../src/beta/store');
        assert.equal((await ledger.transition(command)).changed, true);
        assert.equal((await ledger.transition(command)).changed, false);
        assert.equal((await chat(owner, key)).body.code, 'beta_result_unavailable');
        assert.equal((await read(owner, op.id)).status, 502);
        assert.deepEqual(await balance(owner, 'general_message'), { reserved_units: 0, committed_units: 1 });
        assert.equal(targetCalls, before + 1);
      });
      await t.test('paused, revoked and expired participants cannot run AI or indexing', async () => {
        const owner = await fixture(), before = targetCalls;
        await db.query('UPDATE beta_campaigns SET work_enabled=false WHERE id=$1', [owner.campaignId]);
        assert.equal((await chat(owner)).body.code, 'beta_work_paused');
        await db.query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1', [owner.campaignId]);
        await db.query('UPDATE beta_participants SET revoked_at=clock_timestamp() WHERE id=$1', [owner.participantId]);
        assert.equal((await upload(owner)).body.code, 'beta_revoked');
        await db.query("UPDATE beta_participants SET revoked_at=NULL,activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [owner.participantId]);
        assert.equal((await chat(owner)).body.code, 'beta_trial_expired');
        assert.equal(targetCalls, before);
      });
      await t.test('non-beta canonical and legacy accounts keep keyless behavior and response shape', async () => {
        const owner = await fixture(false), before = targetCalls;
        for (let i = 0; i < 16; i++) assert.equal((await chat(owner, null)).body.debug_secret, 'private-provider-debug');
        const doc = await upload(owner, null);
        assert.equal(doc.status, 201); assert.equal(doc.body.debug_secret, 'private-provider-debug');
        assert.equal((await importLecture(owner, await ownLecture(owner), null)).status, 201);
        delete process.env.CHATBOT_IDENTITY_MODE;
        const fallback = await chat(owner, null);
        assert.equal(fallback.status, 200); assert.equal(fallback.body.legacy_field, true);
        const beta = await fixture();
        assert.equal((await chat(beta)).body.code, 'chatbot_configuration_error');
        process.env.CHATBOT_IDENTITY_MODE = 'rs256';
        assert.equal((await operations(owner)).length, 0);
        assert.equal(targetCalls, before + 19);
      });
    } finally {
      for (const name of flags) delete process.env[name];
      delete process.env.CHATBOT_IDENTITY_MODE;
      global.fetch = originalFetch;
      academic.respond = originalAcademic;
      await database.close();
    }
  });
}
after(async () => {
  await db.pool.end();
  // Delete only the exact synthetic key file/directory created above.
  fs.unlinkSync(keyPath);
  fs.rmdirSync(keyDirectory);
});
