require('./helpers/serviceKeys');
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, generateKeyPairSync } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const originalEnvironment = { ...process.env };
process.env.NODE_ENV = 'test';
process.env.APP_ORIGIN = 'https://journey.example.test';
process.env.GOOGLE_CLIENT_ID = 'synthetic-journey.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'synthetic-journey-google-secret';
process.env.CHATBOT_API_URL = 'https://chatbot.journey.invalid';
const db = require('../src/db');
const { openBetaDatabase } = require('./helpers/betaDatabase');
const { createSession } = require('../src/lib/session');
const { setGoogleClientFactory, sha256 } = require('../src/lib/googleOAuth');
const { fingerprint } = require('../src/lectureStudy/validation');
const { manifest } = require('../src/beta/spend/contracts');
const chatbotProfile = require('../src/beta/spend/chatbotProfile');
const mailer = require('../src/lib/mailer');
const app = require('../src/app');

const cookies = response => (response.headers['set-cookie'] || []).map(value => value.split(';')[0]).join('; ');
const ajax = { 'X-Requested-With': 'test' };
const expectedAllowances = {
  document_generation: 2, document_ingest: 1, document_message: 6, general_message: 15,
  lecture_message: 6, lecture_quiz: 1, lecture_source: 1, oral_session: 1, visual_source: 1,
};

for (const real of process.env.BETA_TEST_PG_ONLY === 'true' ? [true] : [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test('approved learner follows emailed Google onboarding into a database-admitted tool (' + (real ? 'PostgreSQL' : 'PGlite') + ')', async () => {
    const saved = { ...process.env };
    const database = await openBetaDatabase(real, { spendFixtures: false });
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'edufusion-database-journey-'));
    const keyFile = path.join(directory, 'synthetic-signing.pem');
    const originalFetch = global.fetch;
    const messages = [], googleClaims = new Map(), turns = new Map(), producerEvents = [];
    let paidSends = 0;
    let producerFailure;
    try {
      // Only this disposable fixture uses the narrower, existing general-chat
      // pilot ceiling. The normal nine entitlements still come from enrollment.
      for (const name of Object.keys(process.env)) {
        if (name.startsWith('PRIVATE_BETA_') || name.startsWith('BETA_SPEND_WITNESS_')) delete process.env[name];
      }
      for (const name of ['ENABLED', 'AI_ENABLED', 'SPEND_ENABLED', 'DATABASE_SPEND_ENABLED', 'CHATBOT_ENABLED',
        'CHATBOT_PILOT_ONLY', 'CLIENT_ENABLED', 'ACTIVATION_LAUNCH_ENABLED', 'SPEND_LAUNCH_APPROVED',
        'APPLICATIONS_ENABLED', 'ACCOUNT_ONBOARDING_ENABLED', 'ACCOUNT_ONBOARDING_MAIL_ENABLED', 'ACCOUNT_TRIAL_ENABLED']) {
        process.env['PRIVATE_BETA_' + name] = 'true';
      }
      delete process.env.GOOGLE_SIGNUP_ENABLED;
      const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
      fs.writeFileSync(keyFile, rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }));
      Object.assign(process.env, {
        CHATBOT_IDENTITY_MODE: 'rs256', CHATBOT_SIGNING_KEY_FILE: keyFile,
        CHATBOT_JWT_ISSUER: 'https://journey.example.test',
        BETA_DATABASE_SPEND_CHATBOT_TOKEN: 'synthetic-journey-chatbot-redemption-token',
      });
      mailer.setMailSender(async message => { messages.push(message); });
      setGoogleClientFactory(() => ({
        getToken: async ({ code }) => ({ tokens: { id_token: code } }),
        verifyIdToken: async ({ idToken }) => ({ getPayload: () => googleClaims.get(idToken) }),
      }));

      const admin = (await db.query("INSERT INTO app_users(username,password_hash,role) VALUES($1,'!','admin') RETURNING id",
        ['journey-admin-' + randomUUID()])).rows[0].id;
      let adminCookie;
      await createSession({ headers: {}, get: () => undefined }, { cookie(name, value) { adminCookie = name + '=' + value; } },
        { id: admin, role: 'admin' });
      const adminPost = (url, body) => request(app).post('/api/admin/beta' + url).set(ajax).set('Cookie', adminCookie).send(body);
      const campaignResponse = await adminPost('/campaigns', { name: 'Synthetic database learner journey', reason: 'Isolated test fixture',
        capacity: 5, applications_open: true, approvals_open: true, activation_open: false, invite_required: false });
      assert.equal(campaignResponse.status, 201, JSON.stringify(campaignResponse.body));
      const campaign = campaignResponse.body.id;
      process.env.PRIVATE_BETA_ACCOUNT_TRIAL_CAMPAIGN_ID = campaign;
      await db.query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1', [campaign]);
      const epoch = (await db.query('SELECT epoch FROM beta_spend_fund')).rows[0].epoch;
      process.env.BETA_SPEND_EPOCH = epoch;
      const target = { provider: 'openrouter', endpoint: 'https://openrouter.ai/api/v1/chat/completions', model: 'openai/gpt-oss-120b' };
      const revision = 'f'.repeat(40);
      const pricing = { boundary: 'general_chat', producer_revision: revision, chatbot: chatbotProfile.transport,
        storage_sha256: 'a'.repeat(64), storage_evidence_sha256: 'b'.repeat(64), generation_key_sha256: 'c'.repeat(64),
        costs: { chatbot_generation: chatbotProfile.amount, chatbot_storage: 0 },
        calls: { generation: { ...target, credential_sha256: 'c'.repeat(64), maximum_calls: 1, maximum_micro_usd: chatbotProfile.amount } } };
      const profileId = fingerprint(pricing);
      await db.query(`INSERT INTO beta_spend_profiles(id,boundary,manifest,amount,provider,provider_ceiling,feature_ceiling,profile,evidence,expires_at,actor_id)
        VALUES($1,'general_chat',$2,$3,'openrouter',$4,$4,$5::jsonb,'{"synthetic":true}',clock_timestamp()+interval '1 hour',$6)`,
      [profileId, manifest('general_chat'), chatbotProfile.amount, chatbotProfile.campaignCeiling, JSON.stringify(pricing), admin]);
      await db.query("INSERT INTO beta_spend_profile_providers(profile_id,provider,amount,ceiling) VALUES($1,'openrouter',$2,$3)",
        [profileId, chatbotProfile.amount, chatbotProfile.campaignCeiling]);
      await db.query('INSERT INTO beta_database_spend_campaign(campaign_id,epoch) VALUES($1,$2)', [campaign, epoch]);
      await db.query('UPDATE beta_spend_fund SET paused=false,ceiling=$1,participant_ceiling=$2',
        [chatbotProfile.campaignCeiling, chatbotProfile.participantCeiling]);
      await db.query("INSERT INTO beta_spend_audit(event,data) VALUES('monitor','{\"active\":[]}')");
      await db.query(`INSERT INTO beta_database_spend_headroom(epoch,provider,remaining_micro_usd,ordinary_pending_micro_usd,observed_at,evidence_reference)
        VALUES($1,'openrouter',50000000,0,clock_timestamp(),'Synthetic disposable provider headroom')`, [epoch]);
      const ceilings = async () => (await db.query('SELECT ceiling::text,participant_ceiling::text,cohort_limit FROM beta_spend_fund')).rows[0];
      assert.deepEqual(await ceilings(), { ceiling: '1600000', participant_ceiling: '320000', cohort_limit: 5 });

      const finance = async (action, body) => {
        const response = await request(app).post('/internal/beta/database-spend/' + action)
          .set('Authorization', 'Bearer ' + process.env.BETA_DATABASE_SPEND_CHATBOT_TOKEN).send(body);
        assert.equal(response.status, 200, action + ': ' + JSON.stringify(response.body));
        producerEvents.push(action);
        return response.body;
      };
      global.fetch = async (input, options = {}) => {
        try {
        const url = new URL(input);
        assert.equal(url.origin, 'https://chatbot.journey.invalid', 'Unexpected external network target');
        const authorization = options.headers?.Authorization;
        assert.match(authorization, /^Bearer /);
        const identity = jwt.verify(authorization.slice(7), rsa.publicKey, { algorithms: ['RS256'],
          issuer: 'https://journey.example.test', audience: url.pathname.startsWith('/internal/') ? 'edufusion-chatbot:provision' : 'edufusion-chatbot' });
        const reply = value => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
        if (url.pathname === '/internal/beta/chatbot/general_chat/ready') {
          assert.equal(identity.purpose, 'individual-provision');
          return reply({ protocol: 2, boundary: 'general_chat', revision, profile_id: profileId, database_consume: true });
        }
        if (url.pathname === '/internal/individual-grant') return reply({ ready: true });
        if (url.pathname.startsWith('/api/conversations/')) return reply({ turns: turns.get(identity.sub) || [] });
        assert.equal(url.pathname, '/api/chat/gateway');
        assert.equal(options.method, 'POST');
        const payload = JSON.parse(options.body), permit = identity.beta_financial;
        assert.equal(permit.protocol, 'postgresql');
        assert.equal(permit.subject, identity.sub);
        assert.equal(permit.participant_id, identity.beta_participant);
        assert.equal(permit.operation_id, options.headers['X-Request-ID']);
        assert.equal(permit.profile_id, profileId);
        assert.equal(permit.producer_revision, revision);
        assert.equal(permit.payload_digest, fingerprint(payload));
        const claim = Object.fromEntries(['ticket', 'boundary', 'profile_id', 'subject', 'payload_digest', 'producer_revision'].map(name => [name, permit[name]]));
        await finance('consume', claim);
        const providerPayload = { model: target.model, messages: [{ role: 'user', content: payload.question }],
          max_tokens: 2400, provider: { only: ['groq'], allow_fallbacks: false } };
        const requestDigest = fingerprint(providerPayload);
        const authorizationResult = await finance('call', { ...claim, call_key: 'generation:1', kind: 'generation', request_digest: requestDigest, target });
        // The only simulated paid side effect occurs after real SQL admission.
        paidSends++;
        producerEvents.push('synthetic-provider');
        const answer = 'A router selects a network path for packets.';
        turns.set(identity.sub, [{ question: payload.question, answer, sources: [], mode: 'general', created_at: new Date().toISOString() }]);
        await finance('report', { ...claim, call_id: authorizationResult.call_id, request_digest: requestDigest, outcome: 'confirmed',
          provider_reference: 'synthetic-journey-' + randomUUID(), actual_micro_usd: 11, usage: { input_tokens: 10, output_tokens: 5, requests: 1 } });
        await finance('complete', { ...claim, outcome: 'completed' });
        return reply({ answer, sources: [], status: 'answered' });
        } catch (error) { producerFailure = error; throw error; }
      };

      const email = 'journey-' + randomUUID() + '@example.test';
      const applicationResponse = await request(app).post('/api/beta/applications').set(ajax).send({ campaign_id: campaign, email,
        name: 'Journey Learner', education_level: 'university', intended_use: 'Review synthetic networking notes during the approved trial.', lang: 'en' });
      assert.equal(applicationResponse.status, 202, JSON.stringify(applicationResponse.body));
      const application = (await db.query('SELECT id,status FROM beta_applications WHERE campaign_id=$1 AND email=$2', [campaign, email])).rows[0];
      assert.equal(application.status, 'pending');
      assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_participants')).rows[0].n, 0);
      const approval = await adminPost('/applications/' + application.id + '/approve', { reason: 'Approve this synthetic learner journey' });
      assert.equal(approval.status, 200, JSON.stringify(approval.body));
      assert.equal(approval.body.account_setup_delivery, 'sent');
      assert.equal(messages.length, 1);
      assert.equal(messages[0].to, email);
      const link = messages[0].text.match(/https:\/\/journey\.example\.test\/beta\/onboard#token=([A-Za-z0-9_-]{43})/);
      assert.ok(link, 'Approval email contains the existing onboarding link');
      const token = link[1];
      assert.equal(JSON.stringify(approval.body).includes(token), false);
      assert.equal((await db.query('SELECT onboarding_hash FROM beta_applications WHERE id=$1', [application.id])).rows[0].onboarding_hash, sha256(token));
      assert.equal((await adminPost('/applications/' + application.id + '/approve', { reason: 'Repeated review is not a resend' })).status, 200);
      assert.equal(messages.length, 1);

      const started = await request(app).post('/api/auth/google/start').set(ajax).send({ intent: 'early_access', onboardingToken: token });
      assert.equal(started.status, 200, JSON.stringify(started.body));
      const googleUrl = new URL(started.body.url), code = randomUUID(), subject = 'synthetic-google-' + randomUUID();
      googleClaims.set(code, { sub: subject, email, email_verified: true, nonce: googleUrl.searchParams.get('nonce') });
      const signedIn = await request(app).get('/api/auth/google/callback').set('Cookie', cookies(started))
        .query({ code, state: googleUrl.searchParams.get('state') });
      assert.equal(signedIn.status, 303);
      assert.equal(signedIn.headers.location, '/dashboard');
      const learnerCookie = cookies(signedIn).split('; ').find(value => value.startsWith('ef_session='));
      assert.ok(learnerCookie, 'Verified enrollment creates the scoped trial session');
      const participant = (await db.query(`SELECT p.*,a.status,a.onboarding_hash,u.early_access_only,u.is_active,i.email_verified,
        extract(epoch FROM p.expires_at-p.activated_at)::int AS trial_seconds
        FROM beta_participants p JOIN beta_applications a ON a.id=p.application_id
        JOIN app_users u ON u.id=p.app_user_id JOIN auth_identities i ON i.app_user_id=p.app_user_id AND i.provider='google'
        WHERE p.application_id=$1`, [application.id])).rows[0];
      assert.ok(participant);
      assert.equal(participant.campaign_id, campaign);
      assert.equal(participant.google_subject, subject);
      assert.equal(participant.status, 'active');
      assert.equal(participant.onboarding_hash, null);
      assert.equal(participant.early_access_only, true);
      assert.equal(participant.is_active, false);
      assert.equal(participant.email_verified, true);
      assert.equal(participant.trial_seconds, 604800);
      const allowances = (await db.query('SELECT feature,base_units,reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1', [participant.id])).rows;
      assert.deepEqual(Object.fromEntries(allowances.map(row => [row.feature, row.base_units])), expectedAllowances);
      assert.ok(allowances.every(row => row.reserved_units === 0 && row.committed_units === 0));
      assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_invitations')).rows[0].n, 0);
      assert.equal((await request(app).post('/api/auth/google/start').set(ajax).send({ intent: 'early_access', onboardingToken: token })).status, 410);
      const me = () => request(app).get('/api/beta/me').set('Cookie', learnerCookie);
      const before = await me();
      assert.equal(before.status, 200, JSON.stringify(before.body));
      assert.equal(before.body.client.tools.general_chat.new_work_enabled, true);
      assert.equal(before.body.client.allowances.length, 9);
      assert.equal((await request(app).get('/api/admin/beta/campaigns').set('Cookie', learnerCookie)).status, 403);
      assert.equal(paidSends, 0);

      const operationKey = randomUUID();
      const chat = (key = operationKey) => request(app).post('/api/chatbot/chat').set(ajax).set('Cookie', learnerCookie)
        .set('Idempotency-Key', key).send({ question: 'How does a router select a path?', mode: 'general', session_id: 'database-journey' });
      const answered = await chat();
      assert.equal(answered.status, 200, producerFailure?.stack || JSON.stringify(answered.body));
      assert.equal(answered.body.answer, 'A router selects a network path for packets.');
      assert.equal((await chat()).status, 200);
      assert.equal(paidSends, 1);
      assert.deepEqual(producerEvents, ['consume', 'call', 'synthetic-provider', 'report', 'complete']);
      const receipt = (await db.query(`SELECT o.status,r.state,r.amount::text,r.accounted::text,r.witness,t.outcome,
        t.consumed_at IS NOT NULL AS consumed,t.completed_at IS NOT NULL AS fenced,c.state AS call_state,c.report
        FROM beta_operations o JOIN beta_spend_reservations r ON r.target_id=o.id
        JOIN beta_spend_dispatches d ON d.reservation_id=r.id JOIN beta_database_spend_tickets t ON t.call_id=d.id
        JOIN beta_database_spend_calls c ON c.dispatch_id=t.call_id WHERE o.participant_id=$1`, [participant.id])).rows[0];
      assert.equal(receipt.status, 'committed');
      assert.equal(receipt.state, 'completed');
      assert.equal(receipt.witness, null);
      assert.equal(receipt.amount, '21101');
      assert.equal(receipt.accounted, '21101', 'Provider usage does not auto-settle retained financial liability');
      assert.equal(receipt.outcome, 'completed');
      assert.equal(receipt.consumed, true);
      assert.equal(receipt.fenced, true);
      assert.equal(receipt.call_state, 'confirmed');
      assert.equal(receipt.report.actual_micro_usd, 11);
      assert.equal((await me()).body.client.allowances.find(row => row.feature === 'general_message').remaining, 14);

      await db.query('UPDATE beta_spend_fund SET paused=true');
      assert.equal((await me()).body.client.tools.general_chat.new_work_enabled, false);
      const blocked = await chat(randomUUID());
      assert.equal(blocked.status, 403, JSON.stringify(blocked.body));
      assert.equal(blocked.body.code, 'beta_financially_blocked');
      const savedAnswer = await chat();
      assert.equal(savedAnswer.status, 200, JSON.stringify(savedAnswer.body));
      assert.equal(savedAnswer.body.answer, answered.body.answer);
      assert.equal(paidSends, 1);
      assert.equal((await me()).body.client.allowances.find(row => row.feature === 'general_message').remaining, 14);
      assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_operations WHERE participant_id=$1', [participant.id])).rows[0].n, 1);
      assert.equal(messages.length, 1);
      assert.deepEqual(await ceilings(), { ceiling: '1600000', participant_ceiling: '320000', cohort_limit: 5 });
      assert.equal((await db.query('SELECT witness_sequence::text FROM beta_spend_fund')).rows[0].witness_sequence, '0');
    } finally {
      global.fetch = originalFetch;
      mailer.setMailSender();
      googleClaims.clear();
      for (const name of Object.keys(process.env)) if (!(name in saved)) delete process.env[name];
      Object.assign(process.env, saved);
      await database.close();
      if (fs.existsSync(keyFile)) fs.unlinkSync(keyFile);
      fs.rmdirSync(directory);
    }
  });
}

after(async () => {
  for (const name of Object.keys(process.env)) if (!(name in originalEnvironment)) delete process.env[name];
  Object.assign(process.env, originalEnvironment);
  await db.pool.end();
});
