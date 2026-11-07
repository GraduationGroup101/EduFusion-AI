require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { randomUUID, createHmac } = require('node:crypto');
const request = require('supertest');
const db = require('../src/db');
const { openBetaDatabase } = require('./helpers/betaDatabase');
const { createSession } = require('../src/lib/session');
const { policy } = require('../src/beta/policy');
const { saveTranscript } = require('../src/db/lectureCache');
process.env.NODE_ENV = 'test';
process.env.LECTURESCRIBE_API_URL = 'https://scribe.synthetic.test';
process.env.PRIVATE_BETA_VIDEO_SIGNING_KEY = 'synthetic-video-signing-key-at-least-32-bytes';
process.env.LEARNER_DAILY_LECTURES = '100';
const app = require('../src/app');
const flags = ['PRIVATE_BETA_ENABLED', 'PRIVATE_BETA_AI_ENABLED', 'PRIVATE_BETA_VIDEO_ENABLED', 'PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED'];
const enable = () => { for (const name of flags) process.env[name] = 'true'; };
const video = 'abcdefghijk', other = 'lmnopqrstuv';

for (const real of [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test(real ? 'Video PostgreSQL accounting' : 'Video PGlite accounting', async t => {
    const database = await openBetaDatabase(real);
    if (real) await db.query("SELECT setval(pg_get_serial_sequence('app_users','id'),30000,false)");
    const savedFetch = global.fetch;
    const provider = new Map();
    let admissions = 0, legacy = 0, loseReply = false, completeNow = false;
    let metadata = claim => ({ protocol: 1, authority: 'youtube-extractor-v1', live_status: 'not_live',
      video_id: claim.video_id, duration_seconds: claim.feature === 'lecture_source' ? 1800 : 600 });
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
    global.fetch = async (input, options) => {
      const url = new URL(input);
      if (url.hostname.endsWith('youtube.com')) return json({ title: 'Synthetic title' });
      assert.equal(url.origin, 'https://scribe.synthetic.test', 'Real provider contact forbidden');
      const token = options.headers['X-EduFusion-Video-Admission'];
      let claim;
      if (token) {
        const [payload, signature] = token.split('.');
        assert.equal(signature, createHmac('sha256', process.env.PRIVATE_BETA_VIDEO_SIGNING_KEY).update(payload).digest('hex'));
        claim = JSON.parse(Buffer.from(payload, 'base64url'));
        assert.equal(claim.subject, options.headers['X-Gateway-User']);
      }
      if (!url.pathname.startsWith('/internal/beta/video')) {
        if (options.method === 'POST') {
          legacy++;
          if (process.env.PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED === 'true') assert.equal(claim.kind, 'legacy');
          return json(url.pathname === '/jobs' ? { job_id: 'legacy-' + randomUUID(), status: 'queued' }
            : { id: randomUUID().replaceAll('-', ''), status: 'queued', legacy_field: true }, 202);
        }
        return json({});
      }
      assert.equal(claim.kind, 'beta');
      if (url.pathname.endsWith('/inspect')) { assert.equal(claim.purpose, 'inspect'); return json(metadata(claim)); }
      if (options.method === 'POST') {
        assert.equal(claim.purpose, 'admit');
        admissions++;
        assert.equal(provider.has(claim.operation_id), false, 'Gateway must never redispatch');
        provider.set(claim.operation_id, { protocol: 1, operation_id: claim.operation_id, feature: claim.feature,
          video_id: claim.video_id, duration_seconds: metadata(claim).duration_seconds, status: completeNow ? 'done' : 'queued',
          subject: claim.subject, job: claim.feature === 'lecture_source'
            ? { video_id: claim.video_id, status: 'completed', mode: claim.clean ? 'formatted' : 'fast', title: 'Synthetic lecture' }
            : { id: randomUUID().replaceAll('-', ''), video_id: claim.video_id, status: 'queued' } });
        if (loseReply) throw Object.assign(new Error('Acceptance acknowledgement lost'), { name: 'AbortError' });
        return json(provider.get(claim.operation_id), 202);
      }
      assert.equal(claim.purpose, 'read');
      const row = provider.get(claim.operation_id);
      if (!row || row.subject !== claim.subject) return json({}, 404);
      if (url.pathname.endsWith('/transcript')) return new Response('Synthetic transcript with sufficient words for isolated regression coverage.');
      return json(row);
    };
    const fixture = async (trial = true) => {
      const userId = (await db.query("SELECT edufusion_register_learner('Video fixture',$1,'university',NULL,NULL) AS id", [randomUUID() + '@example.test'])).rows[0].id;
      let cookie;
      await createSession({ headers: {}, get: () => undefined }, { cookie(name, value) { cookie = name + '=' + value; } }, { role: 'learner', id: userId });
      const result = { cookie, userId };
      if (!trial) return result;
      result.participantId = randomUUID(); result.campaignId = randomUUID();
      await db.query('INSERT INTO beta_campaigns(id,name,work_enabled) VALUES ($1,$2,true)', [result.campaignId, 'Video fixture']);
      await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES ($1,$2,$3,clock_timestamp()+interval '168 hours')", [result.participantId, result.campaignId, userId]);
      for (const [feature, limits] of Object.entries(policy)) await db.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)', [result.participantId, feature, limits.units]);
      return result;
    };
    const post = (owner, route, body, key = randomUUID()) => {
      const req = request(app).post('/api/lecture-scribe' + route).set('Cookie', owner.cookie).set('X-Requested-With', 'test');
      if (key) req.set('Idempotency-Key', key);
      return req.send(body);
    };
    const submit = (owner, feature = 'lecture_source', id = video, key = randomUUID(), extra = {}) =>
      post(owner, feature === 'lecture_source' ? '/jobs' : '/visual/requests', { youtube_url: 'https://youtu.be/' + id, ...extra }, key);
    const ops = async owner => (await db.query('SELECT * FROM beta_operations WHERE participant_id=$1 ORDER BY created_at', [owner.participantId])).rows;
    const balance = async (owner, feature) => (await db.query('SELECT reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1 AND feature=$2', [owner.participantId, feature])).rows[0];
    const read = (owner, id) => request(app).get('/api/beta/operations/' + id).set('Cookie', owner.cookie);
    const done = operation => { provider.get(operation.id).status = 'done'; };
    try {
      for (const flag of flags) delete process.env[flag];
      await t.test('disabled defaults and each independent gate deny beta paid admission', async () => {
        const owner = await fixture(), before = admissions;
        assert.equal((await submit(owner)).body.code, 'beta_launch_pending');
        enable();
        for (const flag of flags) {
          delete process.env[flag];
          assert.equal((await submit(owner)).body.code, 'beta_launch_pending'); enable();
        }
        for (const route of ['/api/lecture-study/lectures', '/api/oral-exam/sessions', '/api/lecture-scribe/jobs/a/chat', '/api/lecture-scribe/jobs/a/quizzes']) {
          const reply = await request(app).post(route).set('Cookie', owner.cookie).set('X-Requested-With', 'test').send({});
          assert.equal(reply.body.code, 'beta_launch_pending');
        }
        assert.equal(admissions, before);
      });
      await t.test('unknown, nonfinite, oversized, live and untrusted metadata never reserves or dispatches', async () => {
        const original = metadata, before = admissions;
        try {
          for (const fields of [{ duration_seconds: null }, { duration_seconds: 0 }, { duration_seconds: -1 },
            { duration_seconds: Infinity }, { duration_seconds: 3600.001 }, { authority: 'client' },
            { video_id: other }, { live_status: 'is_live' }]) {
            const owner = await fixture();
            metadata = claim => ({ ...original(claim), ...fields });
            assert.equal((await submit(owner, 'lecture_source', video, randomUUID(), { duration_seconds: 1 })).body.code, 'beta_invalid_source');
            assert.equal((await ops(owner)).length, 0);
          }
          metadata = claim => ({ ...original(claim), duration_seconds: 900.001 });
          assert.equal((await submit(await fixture(), 'visual_source')).body.code, 'beta_invalid_source');
          assert.equal(admissions, before);
        } finally { metadata = original; }
      });
      await t.test('exact 3600/900 boundaries admit independent one-source buckets and preserve Study sharing', async () => {
        const owner = await fixture(), original = metadata, before = admissions;
        completeNow = true;
        metadata = claim => ({ ...original(claim), duration_seconds: claim.max_seconds });
        try {
          assert.equal((await submit(owner)).status, 200);
          assert.equal((await submit(owner, 'visual_source', other)).status, 200);
        } finally { completeNow = false; metadata = original; }
        assert.deepEqual(await balance(owner, 'lecture_source'), { reserved_units: 0, committed_units: 1 });
        assert.deepEqual(await balance(owner, 'visual_source'), { reserved_units: 0, committed_units: 1 });
        assert.equal((await submit(owner, 'lecture_source', other)).body.code, 'beta_quota_exhausted');
        assert.equal((await submit(owner, 'visual_source', video)).body.code, 'beta_quota_exhausted');
        assert.equal(admissions, before + 2);
        assert.equal((await db.query("SELECT base_units FROM beta_allowances WHERE participant_id=$1 AND feature='lecture_message'", [owner.participantId])).rows[0].base_units, 6);
        assert.equal((await ops(owner)).filter(op => op.feature === 'lecture_source').length, 1);
      });
      await t.test('twenty identical concurrent retries produce one durable dispatch and settlement', async () => {
        const owner = await fixture(), key = randomUUID(), before = admissions;
        const replies = await Promise.all(Array.from({ length: 20 }, () => submit(owner, 'lecture_source', video, key)));
        assert.ok(replies.every(reply => reply.status === 202), JSON.stringify(replies.map(reply => reply.body)));
        assert.equal(admissions, before + 1);
        const op = (await ops(owner))[0]; done(op);
        assert.equal((await read(owner, op.id)).status, 200);
        assert.deepEqual(await balance(owner, 'lecture_source'), { reserved_units: 0, committed_units: 1 });
        assert.equal((await read(owner, op.id)).status, 200);
        assert.equal(admissions, before + 1);
      });
      await t.test('different keys and canonical URL aliases share the same source without reprocessing', async () => {
        const owner = await fixture(), before = admissions;
        const replies = await Promise.all(Array.from({ length: 20 }, () => submit(owner)));
        assert.ok(replies.every(reply => reply.status === 202));
        const alias = await post(owner, '/jobs', { youtube_url: 'https://www.youtube.com/watch?v=' + video + '&list=ignored' });
        assert.equal(alias.status, 202);
        assert.equal(admissions, before + 1);
        assert.equal((await ops(owner)).length, 1);
      });
      await t.test('different videos racing for the single source cannot overdraw', async () => {
        const owner = await fixture(), before = admissions;
        const replies = await Promise.all(Array.from({ length: 20 }, (_, i) => submit(owner, 'visual_source', String(i).padStart(11, '0'))));
        assert.equal(replies.filter(reply => reply.status === 202).length, 1);
        assert.equal(replies.filter(reply => reply.body.code === 'beta_quota_exhausted').length, 19);
        assert.equal(admissions, before + 1);
      });
      await t.test('language/mode changes and cross-source keys cannot start alternate paid work', async () => {
        const owner = await fixture(), key = randomUUID(), before = admissions;
        assert.equal((await submit(owner, 'lecture_source', video, key)).status, 202);
        assert.equal((await submit(owner, 'lecture_source', video, randomUUID(), { clean: false })).status, 409);
        assert.equal((await submit(owner, 'lecture_source', video, randomUUID(), { language: 'ar' })).status, 409);
        assert.equal((await submit(owner, 'visual_source', video, key)).status, 409);
        assert.equal(admissions, before + 1);
      });
      await t.test('lost acceptance replies recover by operation identity without re-POSTing', async () => {
        const owner = await fixture(), key = randomUUID(), before = admissions;
        loseReply = true;
        try { assert.equal((await submit(owner, 'lecture_source', video, key)).status, 202); }
        finally { loseReply = false; }
        const op = (await ops(owner))[0];
        assert.equal(op.status, 'reconciling'); done(op);
        assert.equal((await submit(owner, 'lecture_source', video, key)).status, 200);
        assert.equal(admissions, before + 1);
      });
      await t.test('visual retry/open are bound reads, and cannot select another video', async () => {
        const owner = await fixture(), before = admissions;
        const first = await submit(owner, 'visual_source');
        const op = (await ops(owner))[0], rid = op.id.replaceAll('-', ''); done(op);
        assert.equal((await post(owner, '/visual/requests/' + rid + '/retry', {})).status, 200);
        const opened = await post(owner, '/visual/open', { video_id: video });
        assert.equal(opened.body.id, provider.get(op.id).job.id);
        assert.equal((await post(owner, '/visual/open', { video_id: other })).status, 404);
        assert.equal((await post(owner, '/visual/requests/' + 'a'.repeat(32) + '/retry', {})).status, 404);
        assert.equal(first.body.id, rid);
        assert.equal(admissions, before + 1);
      });
      await t.test('foreign operation, job, transcript, reader-open and retry cannot expose results', async () => {
        const owner = await fixture(), stranger = await fixture();
        await submit(owner); const op = (await ops(owner))[0]; done(op);
        assert.equal((await read(stranger, op.id)).status, 404);
        for (const suffix of ['', '/transcript']) assert.equal((await request(app).get('/api/lecture-scribe/jobs/beta-' + op.id + suffix).set('Cookie', stranger.cookie)).status, 404);
        assert.equal((await post(stranger, '/visual/open', { video_id: video })).status, 404);
      });
      await t.test('provider failure or invalid terminal metadata holds credit without refund/retry', async () => {
        const owner = await fixture(), key = randomUUID(), before = admissions;
        await submit(owner, 'lecture_source', video, key); const op = (await ops(owner))[0];
        provider.get(op.id).status = 'failed';
        assert.equal((await submit(owner, 'lecture_source', video, key)).status, 202);
        provider.get(op.id).status = 'done'; provider.get(op.id).duration_seconds = 3601;
        assert.equal((await read(owner, op.id)).status, 202);
        assert.deepEqual(await balance(owner, 'lecture_source'), { reserved_units: 1, committed_units: 0 });
        assert.equal(admissions, before + 1);
      });
      await t.test('failed primary receipt persistence recovers later without duplicate processing', async () => {
        const owner = await fixture(), before = admissions;
        await submit(owner); const op = (await ops(owner))[0]; done(op);
        await db.query(`CREATE FUNCTION reject_video_receipt() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic receipt failure'; END $$;
          CREATE TRIGGER reject_video_receipt BEFORE INSERT ON beta_operation_results FOR EACH ROW EXECUTE FUNCTION reject_video_receipt();`);
        try { assert.equal((await read(owner, op.id)).status, 202); }
        finally { await db.query('DROP TRIGGER reject_video_receipt ON beta_operation_results'); await db.query('DROP FUNCTION reject_video_receipt()'); }
        assert.deepEqual(await balance(owner, 'lecture_source'), { reserved_units: 1, committed_units: 0 });
        assert.equal((await read(owner, op.id)).status, 200);
        assert.equal(admissions, before + 1);
      });
      await t.test('completed results survive closed gates, expiry and provider outage', async () => {
        const owner = await fixture(); await submit(owner); const op = (await ops(owner))[0]; done(op);
        const first = await read(owner, op.id);
        assert.equal(first.status, 200);
        await db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1", [owner.participantId]);
        for (const name of flags) delete process.env[name];
        provider.delete(op.id);
        assert.deepEqual((await read(owner, op.id)).body, first.body);
        const transcript = await request(app).get('/api/lecture-scribe/jobs/beta-' + op.id + '/transcript').set('Cookie', owner.cookie);
        assert.equal(transcript.status, 200);
        enable();
      });
      await t.test('shared legacy cache never bypasses beta metadata, binding or admission', async () => {
        const owner = await fixture(), before = admissions;
        await saveTranscript('legacy-shared-cache', 'cleaned', 'Synthetic old cached source', { videoId: video, language: 'auto', mode: 'formatted', formatVersion: 'source-language-v2' });
        assert.equal((await submit(owner)).status, 202);
        assert.equal(admissions, before + 1);
        assert.equal((await db.query('SELECT * FROM edufusion_lecture_jobs WHERE owner_key=$1', ['user:' + owner.userId])).rowCount, 0);
      });
      await t.test('runtime cannot change canonical source identity or fixed options', async () => {
        const owner = await fixture(); await submit(owner);
        await assert.rejects(db.transaction(async client => {
          await client.query('SET LOCAL ROLE edufusion_backend_runtime');
          await client.query("UPDATE beta_operations SET source_options='{}'::jsonb WHERE participant_id=$1", [owner.participantId]);
        }), /permission denied/);
      });
      await t.test('non-beta users retain keyless submissions, source options, limits and signed classification', async () => {
        const owner = await fixture(false), before = legacy;
        delete process.env.LEARNER_DAILY_LECTURES;
        try {
          const first = await submit(owner, 'lecture_source', 'xyzxyzxyzxy', null, { clean: false, language: 'ar' });
          assert.equal(first.status, 202);
          assert.equal(first.body.language, 'ar'); assert.equal(first.body.mode, 'fast');
          assert.equal((await submit(owner, 'visual_source', other, null)).body.legacy_field, true);
          assert.equal((await submit(owner, 'visual_source', video, null)).status, 202);
          assert.equal((await submit(owner, 'visual_source', video, null)).body.code, 'learner_quota_reached');
          assert.equal((await ops(owner)).length, 0);
          assert.equal(legacy, before + 3);
        } finally { process.env.LEARNER_DAILY_LECTURES = '100'; }
      });
    } finally {
      global.fetch = savedFetch;
      for (const name of flags) delete process.env[name];
      await database.close();
    }
  });
}
after(() => db.pool.end());
