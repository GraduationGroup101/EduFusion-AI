require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'beta-test.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'beta-test-secret';
process.env.APP_ORIGIN = 'https://edufusion.test';
const db = require('../src/db');
const { openBetaDatabase } = require('./helpers/betaDatabase');
const { setMailSender } = require('../src/lib/mailer');
const { setGoogleClientFactory } = require('../src/lib/googleOAuth');
const { createSession } = require('../src/lib/session');
const { authenticate: authenticateSocket } = require('../src/oralExam/realtime');
const invitations = require('../src/beta/invitations');
const { policy } = require('../src/beta/policy');
const app = require('../src/app');

const issued = new Map();
setGoogleClientFactory(() => ({
  getToken: async ({ code }) => ({ tokens: { id_token: code } }),
  verifyIdToken: async ({ idToken, audience }) => {
    assert.equal(audience, process.env.GOOGLE_CLIENT_ID);
    if (!issued.has(idToken)) throw new Error('Invalid token');
    return { getPayload: () => issued.get(idToken) };
  },
}));
const cookieOf = response => (response.headers['set-cookie'] || []).map(value => value.split(';')[0]).join('; ');
const headers = cookie => ({ Cookie: cookie, 'X-Requested-With': 'test' });
const cookieFor = async user => {
  let cookie;
  await createSession({ headers: {}, get: () => undefined }, { cookie(name, value) { cookie = name + '=' + value; } }, user);
  return cookie;
};
const start = token => request(app).post('/api/auth/google/start').set('X-Requested-With', 'test').send({ intent: 'signup', betaToken: token });
const callback = (response, claims = {}, state) => {
  const url = new URL(response.body.url);
  const code = randomUUID();
  issued.set(code, { sub: randomUUID(), email: 'new@example.test', email_verified: true,
    nonce: url.searchParams.get('nonce'), ...claims });
  return request(app).get('/api/auth/google/callback').query({ code, state: state ?? url.searchParams.get('state') }).set('Cookie', cookieOf(response));
};

for (const real of [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test(real ? 'Phase 2 PostgreSQL concurrency/security' : 'Phase 2 PGlite regression/security', async t => {
    const database = await openBetaDatabase(real);
    const sent = [];
    const originalFetch = global.fetch;
    let upstreamCalls = 0;
    global.fetch = async () => { upstreamCalls++; throw new Error('External calls forbidden'); };
    setMailSender(async message => { sent.push(message); });
    delete process.env.PRIVATE_BETA_APPLICATIONS_ENABLED;
    delete process.env.PRIVATE_BETA_MAIL_ENABLED;
    delete process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED;
    process.env.PRIVATE_BETA_MAIL_KEY = Buffer.alloc(32, 17).toString('base64');
    try {
      const admin = (await db.query("INSERT INTO app_users(username,password_hash,role) VALUES ('beta-admin','!','admin') RETURNING id")).rows[0].id;
      const advisor = (await db.query("INSERT INTO app_users(username,password_hash,role) VALUES ('beta-advisor','!','advisor') RETURNING id")).rows[0].id;
      const adminCookie = await cookieFor({ role: 'admin', id: admin });
      const advisorCookie = await cookieFor({ role: 'advisor', id: advisor });
      const config = async (capacity = 20) => {
        const id = await invitations.configure(admin, null, { name: 'Synthetic campaign', reason: 'Automated fixture' });
        await invitations.configure(admin, id, { capacity, applications_open: true, approvals_open: true,
          activation_open: true, invite_required: true, reason: 'Automated fixture' });
        return id;
      };
      const body = campaignId => ({ campaign_id: campaignId, name: 'Beta Learner', email: randomUUID() + '@example.test',
        education_level: 'university', intended_use: 'Study lecture notes in Arabic and English.', lang: 'en' });
      const approved = async (campaignId, overrides = {}) => {
        const values = { ...body(campaignId), ...overrides };
        await invitations.apply(values);
        const row = (await db.query('SELECT * FROM beta_applications WHERE campaign_id=$1 AND email=$2', [campaignId, values.email])).rows[0];
        await invitations.review(admin, row.id, 'approve', 'Synthetic approval');
        const id = await invitations.review(admin, row.id, 'resend', 'Explicit paid invitation fixture');
        return { row, id };
      };
      const deliverToken = async invitation => {
        process.env.PRIVATE_BETA_MAIL_ENABLED = 'true';
        await invitations.deliver(admin, invitation.id);
        return new URL(sent.at(-1).text.split('\n').at(-1)).hash.slice('#token='.length);
      };
      await t.test('features default closed, admin permissions and public input protection', async () => {
        assert.deepEqual((await request(app).get('/api/beta/campaign')).body, { enabled: false, campaigns: [] });
        assert.equal((await request(app).post('/api/beta/applications').send({})).status, 404);
        assert.equal((await request(app).get('/api/admin/beta/campaigns').set(headers(adminCookie))).status, 404);
        process.env.PRIVATE_BETA_APPLICATIONS_ENABLED = 'true';
        assert.equal((await request(app).get('/api/admin/beta/campaigns')).status, 401);
        assert.equal((await request(app).get('/api/admin/beta/campaigns').set(headers(advisorCookie))).status, 403);
        assert.equal((await request(app).post('/api/admin/beta/campaigns').set(headers(adminCookie)).send({ name: 'Review', reason: 'Fixture' })).status, 201);
        const paused = (await db.query("SELECT * FROM beta_campaigns WHERE name='Review'")).rows[0];
        const adminCampaigns = await request(app).get('/api/admin/beta/campaigns').set(headers(adminCookie));
        assert.equal(adminCampaigns.status, 200);
        assert.equal(adminCampaigns.headers['cache-control'], 'no-store');
        assert.equal(adminCampaigns.body.activation_configured, false);
        assert.equal(adminCampaigns.body.mail_enabled, false);
        assert.equal(adminCampaigns.body.campaigns[0].id, paused.id);
        assert.equal(paused.applications_open, false);
        assert.equal(paused.activation_open, false);
        assert.equal(paused.work_enabled, false);
        assert.deepEqual((await request(app).get('/api/beta/campaign')).body.campaigns, []);
        await assert.rejects(invitations.configure(admin, paused.id, { activation_open: true, reason: 'Unsafe configuration' }),
          { code: 'beta_invitation_gate_required' });
        assert.equal((await request(app).post('/api/beta/applications').send({})).status, 403);
        process.env.GOOGLE_SIGNUP_ENABLED = 'true';
        const publicFlow = await request(app).post('/api/auth/google/start').set('X-Requested-With', 'test').send({ intent: 'signup' });
        const pendingSignup = await callback(publicFlow, { email: 'pending@example.test' });
        assert.equal(pendingSignup.headers.location, '/auth/google/complete');
        const campaignId = await config();
        const bypass = await request(app).post('/api/auth/google/complete-signup').set(headers(cookieOf(pendingSignup) || cookieOf(publicFlow)))
          .send({ display_name: 'Pending', education_level: 'university' });
        assert.equal(bypass.body.code, 'beta_invitation_required');
        const values = body(campaignId);
        const post = values => request(app).post('/api/beta/applications').set('X-Requested-With', 'test').send(values);
        assert.equal((await post(values)).status, 202);
        assert.equal((await post({ ...values, email: values.email.toUpperCase() })).status, 202);
        const queueUrl = '/api/admin/beta/applications?campaign_id=' + campaignId;
        const queue = await request(app).get(queueUrl).set(headers(adminCookie));
        assert.equal(queue.status, 200);
        assert.equal(queue.headers['cache-control'], 'no-store');
        assert.equal(queue.body.applications.length, 1);
        assert.equal(queue.body.applications[0].status, 'pending');
        assert.equal(queue.body.applications[0].email, values.email);
        assert.equal((await request(app).get(queueUrl).set(headers(advisorCookie))).status, 403);
        assert.doesNotMatch(JSON.stringify((await request(app).get('/api/beta/campaign')).body), /example\.test/);
        assert.equal((await db.query('SELECT 1 FROM learner_profiles WHERE email=$1', [values.email])).rowCount, 0);
        assert.equal((await post({ ...values, intended_use: '' })).status, 400);
        assert.equal((await post(values)).status, 429);
      });
      await t.test('concurrent approvals and resends respect one invitation and cohort capacity', async () => {
        const campaignId = await config(1);
        const values = Array.from({ length: 12 }, () => body(campaignId));
        for (const value of values) await invitations.apply(value);
        const rows = (await db.query('SELECT * FROM beta_applications WHERE campaign_id=$1', [campaignId])).rows;
        const results = await Promise.allSettled(rows.map(row => invitations.review(admin, row.id, 'approve', 'Capacity race')));
        assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
        const row = (await db.query("SELECT * FROM beta_applications WHERE campaign_id=$1 AND status='approved'", [campaignId])).rows[0];
        const replies = await Promise.all(Array.from({ length: 10 }, () => invitations.review(admin, row.id, 'approve', 'Replay')));
        assert.deepEqual(new Set(replies), new Set([null]));
        assert.equal((await db.query('SELECT * FROM beta_invitations WHERE application_id=$1', [row.id])).rowCount, 0);
        const invitationsIssued = await Promise.allSettled(Array.from({ length: 4 }, () =>
          invitations.review(admin, row.id, 'resend', 'Explicit paid invitation')));
        assert.equal(invitationsIssued.filter(reply => reply.status === 'fulfilled').length, 1);
        assert.equal((await db.query('SELECT * FROM beta_invitations WHERE application_id=$1', [row.id])).rowCount, 1);
        await assert.rejects(invitations.review(admin, row.id, 'resend', 'Rotate'), { code: 'beta_resend_too_soon' });
      });
      await t.test('SMTP stays mocked, encrypted tokens have 72 hours, delivery claims once, GET cannot consume', async () => {
        const invitation = await approved(await config(), { lang: 'ar' });
        delete process.env.PRIVATE_BETA_MAIL_ENABLED;
        await assert.rejects(invitations.deliver(admin, invitation.id), { code: 'beta_mail_disabled' });
        const count = sent.length;
        process.env.PRIVATE_BETA_MAIL_ENABLED = 'true';
        const deliveries = await Promise.allSettled(Array.from({ length: 10 }, () => invitations.deliver(admin, invitation.id)));
        assert.equal(deliveries.filter(result => result.status === 'fulfilled').length, 1);
        assert.equal(sent.length, count + 1);
        assert.match(sent.at(-1).text, /72/);
        const token = new URL(sent.at(-1).text.split('\n').at(-1)).hash.slice(7);
        const row = (await db.query('SELECT * FROM beta_invitations WHERE id=$1', [invitation.id])).rows[0];
        assert.notEqual(row.token_hash, token);
        assert.equal(new Date(row.expires_at) - new Date(row.issued_at), 72 * 60 * 60 * 1000);
        assert.equal((await db.query('SELECT encrypted_token FROM beta_invitation_mail WHERE invitation_id=$1', [invitation.id])).rows[0].encrypted_token, null);
        await request(app).get('/api/beta/invitations/' + token);
        assert.equal((await db.query('SELECT consumed_at FROM beta_invitations WHERE id=$1', [invitation.id])).rows[0].consumed_at, null);
      });
      await t.test('OAuth checks state, nonce and verified email without consuming the invitation', async () => {
        process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED = 'true';
        const invitation = await approved(await config());
        const token = await deliverToken(invitation);
        const badState = await callback(await start(token), { email: invitation.row.email }, 'forged');
        assert.match(badState.headers.location, /flow_expired/);
        const badNonce = await callback(await start(token), { email: invitation.row.email, nonce: 'forged' });
        assert.match(badNonce.headers.location, /flow_expired/);
        const unverified = await callback(await start(token), { email: invitation.row.email, email_verified: false });
        assert.match(unverified.headers.location, /email_unverified/);
        const wrong = await callback(await start(token), { email: 'wrong@example.test' });
        assert.match(wrong.headers.location, /beta_identity_mismatch/);
        assert.equal((await db.query('SELECT consumed_at FROM beta_invitations WHERE id=$1', [invitation.id])).rows[0].consumed_at, null);
      });
      let activatedCookie;
      let activatedId;
      await t.test('activation launch defaults closed and blocks a flow started while enabled', async () => {
        delete process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED;
        const invitation = await approved(await config());
        const token = await deliverToken(invitation);
        const count = (await db.query('SELECT count(*)::int AS n FROM app_users')).rows[0].n;
        const blocked = await callback(await start(token), { email: invitation.row.email });
        assert.match(blocked.headers.location, /beta_activation_launch_pending/);
        process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED = 'true';
        const flow = await start(token);
        process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED = 'false';
        assert.match((await callback(flow, { email: invitation.row.email })).headers.location, /beta_activation_launch_pending/);
        assert.equal((await db.query('SELECT count(*)::int AS n FROM app_users')).rows[0].n, count);
        assert.equal((await db.query('SELECT * FROM beta_participants WHERE application_id=$1', [invitation.row.id])).rowCount, 0);
        assert.equal((await db.query('SELECT consumed_at FROM beta_invitations WHERE id=$1', [invitation.id])).rows[0].consumed_at, null);
        process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED = 'true';
      });
      await t.test('parallel Google activations create exactly one account/trial and all nine allowances', async () => {
        const invitation = await approved(await config());
        const token = await deliverToken(invitation);
        const flows = await Promise.all(Array.from({ length: 6 }, () => start(token)));
        const subject = randomUUID();
        const replies = await Promise.all(flows.map(flow => callback(flow, { sub: subject, email: invitation.row.email })));
        const success = replies.filter(response => response.headers.location === '/dashboard/beta');
        assert.equal(success.length, 1);
        activatedCookie = cookieOf(success[0]);
        const participants = (await db.query('SELECT * FROM beta_participants WHERE application_id=$1', [invitation.row.id])).rows;
        assert.equal(participants.length, 1);
        activatedId = participants[0].app_user_id;
        assert.equal(new Date(participants[0].expires_at) - new Date(participants[0].activated_at), 7 * 24 * 60 * 60 * 1000);
        const balances = (await db.query('SELECT feature,base_units FROM beta_allowances WHERE participant_id=$1', [participants[0].id])).rows;
        assert.deepEqual(Object.fromEntries(balances.map(row => [row.feature, row.base_units])), Object.fromEntries(Object.entries(policy).map(([key, value]) => [key, value.units])));
        assert.equal((await start(token)).status, 410);
        assert.equal((await request(app).get('/api/auth/me').set(headers(activatedCookie))).body.user.role, 'learner');
      });
      await t.test('beta accounts are blocked on all AI write paths and WebSockets even with flags off', async () => {
        delete process.env.PRIVATE_BETA_APPLICATIONS_ENABLED;
        delete process.env.PRIVATE_BETA_ENABLED;
        const paths = ['/chatbot/chat', '/CHATBOT/CHAT', '/chatbot/documents', '/chatbot/documents/from-lecture/known-job',
          '/lecture-scribe/jobs', '/lecture-scribe/jobs/known-job/chat', '/lecture-scribe/jobs/known-job/quizzes',
          '/lecture-scribe/visual/requests', '/lecture-scribe/visual/requests/known-job/retry', '/lecture-scribe/visual/open',
          '/lecture-study/lectures', '/lecture-study/import', '/lecture-study/lectures/known/messages',
          '/lecture-study/lectures/known/quizzes', '/lecture-study/jobs/known/retry',
          '/question-generator/generate', '/oral-exam/materials/extract', '/oral-exam/sessions',
          '/oral-exam/sessions/known/start', '/oral-exam/sessions/known/evaluation'];
        for (const value of paths) {
          const response = await request(app).post('/api' + value).set(headers(activatedCookie)).send({});
          assert.equal(response.status, 403, value);
          assert.equal(response.body.code, 'beta_launch_pending', value);
        }
        assert.equal((await request(app).post('/API/CHATBOT/CHAT').set(headers(activatedCookie)).send({})).body.code, 'beta_launch_pending');
        await assert.rejects(authenticateSocket({ headers: { cookie: activatedCookie } }), { code: 'beta_launch_pending' });
        assert.equal((await request(app).get('/api/chatbot/history/default').set(headers(activatedCookie))).status, 200);
        assert.equal((await request(app).get('/api/beta/me').set(headers(activatedCookie))).body.ai_access, 'awaiting_launch');
        assert.equal(upstreamCalls, 0);
        process.env.PRIVATE_BETA_ENABLED = 'true';
        await db.query('UPDATE beta_campaigns SET work_enabled=true');
        assert.equal((await request(app).post('/api/chatbot/chat').set(headers(activatedCookie)).send({ question: 'Hello' })).body.code, 'beta_launch_pending');
        delete process.env.PRIVATE_BETA_ENABLED;
        process.env.PRIVATE_BETA_APPLICATIONS_ENABLED = 'true';
      });
      await t.test('existing identities sign in normally and never acquire a restrictive trial', async () => {
        const invitation = await approved(await config());
        const token = await deliverToken(invitation);
        delete process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED;
        const response = await callback(await start(token), { sub: (await db.query('SELECT google_subject FROM beta_participants WHERE app_user_id=$1', [activatedId])).rows[0].google_subject, email: invitation.row.email });
        assert.equal(response.headers.location, '/dashboard');
        assert.equal((await db.query('SELECT * FROM beta_participants WHERE application_id=$1', [invitation.row.id])).rowCount, 0);
        process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED = 'true';
        const collision = await approved(await config(), { email: 'existing@example.test' });
        await db.query("INSERT INTO students(id_student,student_name,email,pin_hash) VALUES (777,'Existing student','existing@example.test','legacy')");
        const rejected = await callback(await start(await deliverToken(collision)), { email: 'existing@example.test' });
        assert.match(rejected.headers.location, /beta_existing_account/);
        assert.equal((await db.query('SELECT pin_hash FROM students WHERE id_student=777')).rows[0].pin_hash, 'legacy');
      });
      await t.test('expiry is rechecked after OAuth, resend rotates, revocation wins, signup stays closed on shutdown', async () => {
        const invitation = await approved(await config());
        const token = await deliverToken(invitation);
        const flow = await start(token);
        await db.query("UPDATE beta_invitations SET issued_at=clock_timestamp()-interval '73 hours',expires_at=clock_timestamp()-interval '1 hour' WHERE id=$1", [invitation.id]);
        assert.match((await callback(flow, { email: invitation.row.email })).headers.location, /beta_invitation_invalid/);
        const replacements = await Promise.allSettled(Array.from({ length: 10 }, () =>
          invitations.review(admin, invitation.row.id, 'resend', 'Replace expired invitation')));
        assert.equal(replacements.filter(result => result.status === 'fulfilled').length, 1);
        const newId = replacements.find(result => result.status === 'fulfilled').value;
        assert.notEqual(newId, invitation.id);
        assert.equal((await start(token)).status, 410);
        await invitations.review(admin, invitation.row.id, 'reject', 'Closed');
        assert.equal((await db.query('SELECT revoked_at FROM beta_invitations WHERE id=$1', [newId])).rows[0].revoked_at !== null, true);
        const campaignId = await config();
        await invitations.configure(admin, campaignId, { invite_required: true, reason: 'Closed public signup' });
        delete process.env.PRIVATE_BETA_APPLICATIONS_ENABLED;
        process.env.GOOGLE_SIGNUP_ENABLED = 'true';
        const regular = await request(app).post('/api/auth/google/start').set('X-Requested-With', 'test').send({ intent: 'signup' });
        assert.equal(regular.body.code, 'beta_invitation_required');
        process.env.PRIVATE_BETA_APPLICATIONS_ENABLED = 'true';
      });
      await t.test('activation rolls back new accounts and token consumption when allowance initialization fails', async () => {
        const invitation = await approved(await config());
        const token = await deliverToken(invitation);
        const flow = await start(token);
        const before = (await db.query('SELECT count(*)::int AS n FROM app_users')).rows[0].n;
        await db.query(`CREATE FUNCTION fail_beta_allowance() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN RAISE EXCEPTION 'synthetic allowance failure'; END $$;
          CREATE TRIGGER fail_beta_allowance BEFORE INSERT ON beta_allowances FOR EACH ROW EXECUTE FUNCTION fail_beta_allowance();`);
        try {
          await callback(flow, { email: invitation.row.email });
          assert.equal((await db.query('SELECT count(*)::int AS n FROM app_users')).rows[0].n, before);
          assert.equal((await db.query('SELECT consumed_at FROM beta_invitations WHERE id=$1', [invitation.id])).rows[0].consumed_at, null);
        } finally {
          await db.query('DROP TRIGGER fail_beta_allowance ON beta_allowances');
          await db.query('DROP FUNCTION fail_beta_allowance()');
        }
      });
      await t.test('uncertain SMTP delivery cannot auto-retry or retain a recoverable token', async () => {
        const invitation = await approved(await config());
        setMailSender(async () => { throw new Error('SMTP acknowledgement lost'); });
        try {
          await assert.rejects(invitations.deliver(admin, invitation.id), { code: 'beta_mail_uncertain' });
          const mail = (await db.query('SELECT status,encrypted_token FROM beta_invitation_mail WHERE invitation_id=$1', [invitation.id])).rows[0];
          assert.deepEqual(mail, { status: 'uncertain', encrypted_token: null });
          await assert.rejects(invitations.deliver(admin, invitation.id), { code: 'beta_mail_not_pending' });
        } finally { setMailSender(async message => { sent.push(message); }); }
      });
      await t.test('a post-activation session failure recovers through normal Google sign-in', async () => {
        const invitation = await approved(await config());
        const flow = await start(await deliverToken(invitation));
        const subject = randomUUID();
        await db.query(`CREATE FUNCTION fail_beta_session() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN RAISE EXCEPTION 'synthetic session failure'; END $$;
          CREATE TRIGGER fail_beta_session BEFORE INSERT ON auth_sessions FOR EACH ROW EXECUTE FUNCTION fail_beta_session();`);
        try {
          const failed = await callback(flow, { sub: subject, email: invitation.row.email });
          assert.notEqual(failed.headers.location, '/dashboard/beta');
          assert.equal((await db.query('SELECT * FROM beta_participants WHERE application_id=$1', [invitation.row.id])).rowCount, 1);
        } finally {
          await db.query('DROP TRIGGER fail_beta_session ON auth_sessions');
          await db.query('DROP FUNCTION fail_beta_session()');
        }
        const login = await request(app).post('/api/auth/google/start').set('X-Requested-With', 'test').send({ intent: 'login' });
        const recovered = await callback(login, { sub: subject, email: invitation.row.email });
        assert.equal(recovered.headers.location, '/dashboard');
        const response = await request(app).post('/api/chatbot/chat').set(headers(cookieOf(recovered))).send({ question: 'Hello' });
        assert.equal(response.body.code, 'beta_launch_pending');
      });
      await t.test('restricted runtime role can review, deliver and atomically activate without primary-key privileges', async () => {
        const saved = { query: db.pool.query, connect: db.pool.connect };
        const connection = await db.pool.connect();
        const execute = connection.query.bind(connection);
        db.pool.query = execute;
        db.pool.connect = async () => ({ query: execute, release() {} });
        await execute('SET ROLE edufusion_backend_runtime');
        try {
          const invitation = await approved(await config());
          const response = await callback(await start(await deliverToken(invitation)), { email: invitation.row.email });
          assert.equal(response.headers.location, '/dashboard/beta');
          for (const table of ['beta_campaigns','beta_participants']) {
            await assert.rejects(execute('UPDATE ' + table + ' SET id=id'), { code: '42501' });
          }
          const list = await request(app).get('/api/admin/beta/applications').query({ campaign_id: invitation.row.campaign_id }).set(headers(adminCookie));
          assert.equal(list.status, 200);
          assert.equal(JSON.stringify(list.body).includes('token_hash'), false);
          assert.equal(JSON.stringify(list.body).includes('encrypted_token'), false);
        } finally {
          await execute('RESET ROLE');
          db.pool.query = saved.query;
          db.pool.connect = saved.connect;
          connection.release();
        }
      });
    } finally {
      global.fetch = originalFetch;
      setMailSender(null);
      delete process.env.PRIVATE_BETA_APPLICATIONS_ENABLED;
      delete process.env.PRIVATE_BETA_MAIL_ENABLED;
      delete process.env.PRIVATE_BETA_MAIL_KEY;
      delete process.env.PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED;
      delete process.env.GOOGLE_SIGNUP_ENABLED;
      await database.close();
    }
  });
}
after(() => db.pool.end());
