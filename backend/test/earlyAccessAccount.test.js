require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
process.env.NODE_ENV = 'test';
process.env.APP_ORIGIN = 'https://edufusion.test';
process.env.GOOGLE_CLIENT_ID = 'early-access.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'synthetic-google-secret';
const db = require('../src/db');
const { openBetaDatabase } = require('./helpers/betaDatabase');
const { setGoogleClientFactory, sha256 } = require('../src/lib/googleOAuth');
const { createSession } = require('../src/lib/session');
const { authenticate: authenticateSocket } = require('../src/oralExam/realtime');
const app = require('../src/app');

const claims = new Map();
setGoogleClientFactory(() => ({
  getToken: async ({ code }) => ({ tokens: { id_token: code } }),
  verifyIdToken: async ({ idToken }) => ({ getPayload: () => claims.get(idToken) }),
}));
const cookies = res => (res.headers['set-cookie'] || []).map(value => value.split(';')[0]).join('; ');
const headers = cookie => ({ Cookie: cookie, 'X-Requested-With': 'test' });
const csrf = { 'X-Requested-With': 'test' };
async function staffCookie(role) {
  const row = (await db.query("INSERT INTO app_users(username,password_hash,role) VALUES ($1,'!',$2) RETURNING id",
    [role + '-' + randomUUID(), role])).rows[0];
  let cookie;
  await createSession({ headers: {}, get: () => undefined }, { cookie(name, value) { cookie = name + '=' + value; } },
    { id: row.id, role });
  return cookie;
}
function googleStart(intent, onboardingToken) {
  return request(app).post('/api/auth/google/start').set(csrf).send({ intent, onboardingToken, returnTo: '/dashboard/chatbot' });
}
function googleCallback(started, profile, { nonce, state } = {}) {
  const url = new URL(started.body.url);
  const code = randomUUID();
  claims.set(code, { sub: randomUUID(), email_verified: true, nonce: nonce ?? url.searchParams.get('nonce'), ...profile });
  return request(app).get('/api/auth/google/callback').set('Cookie', cookies(started))
    .query({ code, state: state ?? url.searchParams.get('state') });
}

for (const real of [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test('Account-only Early Access workflow (' + (real ? 'PostgreSQL' : 'PGlite') + ')', async t => {
    const database = await openBetaDatabase(real, { spendFixtures: false });
    const oldFetch = global.fetch;
    let outbound = 0;
    global.fetch = async () => { outbound++; throw new Error('Unexpected outbound request'); };
    const paidFlags = ['ENABLED','AI_ENABLED','SPEND_ENABLED','MAIL_ENABLED','SPEND_LAUNCH_APPROVED',
      'ACTIVATION_LAUNCH_ENABLED','MAIL_KEY','ACCOUNT_ONBOARDING_ENABLED'];
    for (const flag of paidFlags) delete process.env['PRIVATE_BETA_' + flag];
    process.env.PRIVATE_BETA_APPLICATIONS_ENABLED = 'true';
    delete process.env.GOOGLE_SIGNUP_ENABLED;
    try {
      const admin = await staffCookie('admin');
      const advisor = await staffCookie('advisor');
      const adminPost = (path, body, cookie = admin) => request(app).post('/api/admin/beta' + path).set(headers(cookie)).send(body);
      const manage = (id, action, body = { reason: 'Synthetic test' }, cookie = admin) =>
        adminPost('/applications/' + id + '/' + action, body, cookie);
      const campaign = async (capacity = 1) => {
        const res = await adminPost('/campaigns', { name: 'Account-only fixture', reason: 'Fixture',
          capacity, applications_open: true, approvals_open: true, activation_open: false, invite_required: false });
        assert.equal(res.status, 201);
        return res.body.id;
      };
      const apply = async (campaignId, email = randomUUID() + '@example.test') => {
        const res = await request(app).post('/api/beta/applications').set(csrf).send({ campaign_id: campaignId, email,
          name: 'Approved Learner', education_level: 'university', intended_use: 'Review the available Early Access account features.', lang: 'ar' });
        assert.equal(res.status, 202);
        return (await db.query('SELECT id,email FROM beta_applications WHERE campaign_id=$1 AND email=$2', [campaignId,email])).rows[0];
      };
      const snapshot = async () => (await db.query(`SELECT
        (SELECT count(*)::int FROM beta_participants) AS participants,
        (SELECT count(*)::int FROM beta_allowances) AS allowances,
        (SELECT count(*)::int FROM beta_spend_reservations) AS reservations,
        (SELECT to_jsonb(f) FROM beta_spend_fund f WHERE id) AS fund,
        (SELECT count(*)::int FROM beta_invitations) AS invitations,
        (SELECT count(*)::int FROM beta_invitation_mail) AS mail`)).rows[0];
      const financialBefore = await snapshot();
      assert.equal(financialBefore.fund.paused, true);
      await t.test('approval emails the existing setup grant once and preserves paid gates', async () => {
        const mailer = require('../src/lib/mailer');
        const messages = [];
        const flags = ['PRIVATE_BETA_ACCOUNT_ONBOARDING_ENABLED','PRIVATE_BETA_ACCOUNT_ONBOARDING_MAIL_ENABLED'];
        const saved = Object.fromEntries(flags.map(name => [name,process.env[name]]));
        for (const name of flags) process.env[name] = 'true';
        mailer.setMailSender(async message => { messages.push(message); });
        try {
          const applicant = await apply(await campaign());
          const approvals = await Promise.all([manage(applicant.id,'approve'),manage(applicant.id,'approve')]);
          assert.deepEqual(approvals.map(result => result.status),[200,200]);
          assert.equal(messages.length,1);
          assert.equal(messages[0].to,applicant.email);
          const token = messages[0].text.match(/https:\/\/edufusion\.test\/beta\/onboard#token=([A-Za-z0-9_-]{43})/)[1];
          assert.equal(JSON.stringify(approvals.map(result => result.body)).includes(token),false);
          assert.equal((await db.query('SELECT onboarding_hash FROM beta_applications WHERE id=$1',[applicant.id])).rows[0].onboarding_hash,sha256(token));
          const started = await googleStart('early_access',token);
          assert.equal(started.status,200);
          assert.equal((await googleCallback(started,{email:applicant.email})).status,303);
          assert.equal((await db.query('SELECT status FROM beta_applications WHERE id=$1',[applicant.id])).rows[0].status,'active');
          assert.equal((await googleStart('early_access',token)).status,410);
          assert.deepEqual(await snapshot(),financialBefore);
          mailer.setMailSender(async message => { messages.push(message); throw new Error('Synthetic lost SMTP response'); });
          const uncertain = await apply(await campaign());
          assert.equal((await manage(uncertain.id,'approve')).body.account_setup_delivery,'uncertain');
          await manage(uncertain.id,'approve');
          assert.equal(messages.length,2);
        } finally {
          mailer.setMailSender();
          for (const name of flags) {
            if (saved[name] === undefined) delete process.env[name];
            else process.env[name] = saved[name];
          }
        }
      });
      let approved, loser, granted;
      await t.test('approval reserves capacity with no invitation, encryption or fund write', async () => {
        const id = await campaign();
        const rows = [await apply(id), await apply(id)];
        assert.equal((await manage(rows[0].id, 'approve', { reason: 'Denied' }, advisor)).status, 403);
        assert.equal((await manage(rows[0].id, 'approve', {})).status, 400);
        const results = await Promise.all(rows.map(row => manage(row.id, 'approve')));
        assert.deepEqual(results.map(response => response.status).sort(), [200, 409]);
        const winningIndex = results.findIndex(response => response.status === 200);
        approved = rows[winningIndex];
        loser = rows[1 - winningIndex];
        assert.equal(results[winningIndex].body.invitation_id, null);
        assert.equal(results[1 - winningIndex].body.code, 'beta_capacity_reached');
        assert.equal((await manage(approved.id, 'approve')).status, 200);
        const audit = (await db.query('SELECT action FROM beta_review_events WHERE application_id=$1', [approved.id])).rows;
        assert.deepEqual(audit.map(row => row.action), ['approve']);
        assert.equal((await manage(approved.id, 'authorize-account')).status, 404);
        assert.deepEqual(await snapshot(), financialBefore);
      });
      await t.test('an explicit Admin grant is one-time, private and revocable before redemption', async () => {
        process.env.PRIVATE_BETA_ACCOUNT_ONBOARDING_ENABLED = 'true';
        assert.equal((await manage(loser.id, 'authorize-account')).body.code, 'ea_approval_required');
        assert.equal((await manage(approved.id, 'authorize-account', { reason: 'Denied' }, advisor)).status, 403);
        const grants = await Promise.all([manage(approved.id, 'authorize-account'), manage(approved.id, 'authorize-account')]);
        assert.deepEqual(grants.map(response => response.status).sort(), [201,409]);
        granted = grants.find(response => response.status === 201).body;
        const row = (await db.query('SELECT campaign_id,onboarding_hash FROM beta_applications WHERE id=$1', [approved.id])).rows[0];
        assert.equal(row.onboarding_hash, sha256(granted.token));
        const queue = await request(app).get('/api/admin/beta/applications').query({ campaign_id: row.campaign_id }).set(headers(admin));
        assert.equal(queue.body.applications.find(item => item.id === approved.id).account_status, 'authorized');
        assert.equal(JSON.stringify(queue.body).includes(row.onboarding_hash), false);
        assert.equal(JSON.stringify(queue.body).includes(granted.token), false);
        const oldFlow = await googleStart('early_access', granted.token);
        const rotatedState = (await db.query(`UPDATE beta_applications
          SET onboarding_authorized_at=statement_timestamp()-interval '2 minutes',
            onboarding_expires_at=statement_timestamp()+interval '71 hours'
          WHERE id=$1 RETURNING onboarding_expires_at`, [approved.id])).rows[0];
        const replacement = { reason: 'Replace synthetic grant', previous_expiry: rotatedState.onboarding_expires_at };
        const replaced = await manage(approved.id, 'authorize-account', replacement);
        assert.equal(replaced.status, 201, replaced.body.code);
        assert.notEqual(replaced.body.token, granted.token);
        assert.equal((await manage(approved.id, 'authorize-account', replacement)).body.code, 'ea_authorization_changed');
        assert.match((await googleCallback(oldFlow, { email: approved.email })).headers.location, /ea_invalid_link/);
        granted = replaced.body;
        const started = await googleStart('early_access', granted.token);
        assert.equal(started.status, 200);
        assert.equal((await manage(approved.id, 'resend')).body.code, 'ea_paid_invitation_conflict');
        assert.equal((await manage(approved.id, 'reject')).status, 200);
        assert.match((await googleCallback(started, { email: approved.email })).headers.location, /ea_invalid_link/);
        assert.equal((await googleStart('early_access', granted.token)).status, 410);
        assert.equal((await manage(loser.id, 'approve')).status, 200);
        assert.deepEqual(await snapshot(), financialBefore);
      });
      let activatedCookie, subject;
      await t.test('verified exact email and one OAuth redemption create only a restricted account', async () => {
        granted = (await manage(loser.id, 'authorize-account')).body;
        const start = () => googleStart('early_access', granted.token);
        const wrong = await googleCallback(await start(), { email: 'wrong@example.test' });
        assert.match(wrong.headers.location, /ea_email_mismatch/);
        const unverified = await googleCallback(await start(), { email: loser.email, email_verified: false });
        assert.match(unverified.headers.location, /email_unverified/);
        const forged = await googleCallback(await start(), { email: loser.email }, { state: 'forged' });
        assert.match(forged.headers.location, /flow_expired/);
        const stale = await start();
        delete process.env.PRIVATE_BETA_ACCOUNT_ONBOARDING_ENABLED;
        assert.match((await googleCallback(stale, { email: loser.email })).headers.location, /ea_onboarding_unavailable/);
        process.env.PRIVATE_BETA_ACCOUNT_ONBOARDING_ENABLED = 'true';
        const starts = await Promise.all([start(), start(), start()]);
        subject = randomUUID();
        const callbacks = await Promise.all(starts.map(flow => googleCallback(flow, { sub: subject, email: loser.email })));
        const success = callbacks.filter(res => res.headers.location === '/beta/account');
        assert.equal(success.length, 1);
        assert.equal(callbacks.filter(res => /ea_invalid_link/.test(res.headers.location)).length, 2);
        activatedCookie = cookies(success[0]).split('; ').find(cookie => cookie.startsWith('ef_early_access='));
        assert.ok(activatedCookie);
        assert.equal(cookies(success[0]).includes('ef_session='), false);
        const appRow = (await db.query(`SELECT a.status,a.onboarding_hash,u.early_access_only,u.is_active
          FROM beta_applications a JOIN app_users u ON u.id=a.account_user_id WHERE a.id=$1`, [loser.id])).rows[0];
        assert.deepEqual(appRow, { status: 'active', onboarding_hash: null, early_access_only: true, is_active: false });
        await assert.rejects(db.query(`UPDATE app_users SET is_active=TRUE
          WHERE id=(SELECT account_user_id FROM beta_applications WHERE id=$1)`, [loser.id]), { code: '23514' });
        assert.equal((await googleStart('early_access', granted.token)).status, 410);
        assert.deepEqual(await snapshot(), financialBefore);
      });
      await t.test('only the account scope is accessible, with Google re-login and separate logout', async () => {
        const current = await request(app).get('/api/beta/onboarding/account').set('Cookie', activatedCookie);
        assert.deepEqual(current.body, { account: { display_name: 'Approved Learner', access: 'account_only' } });
        for (const path of ['/api/auth/me', '/api/beta/me', '/api/admin/beta/campaigns', '/api/chatbot/health']) {
          assert.equal((await request(app).get(path).set('Cookie', activatedCookie)).status, 401, path);
        }
        assert.equal((await request(app).post('/api/chatbot/chat').set(headers(activatedCookie)).send({ question: 'No paid request' })).status, 401);
        await assert.rejects(authenticateSocket({ headers: { cookie: activatedCookie } }));
        assert.equal((await request(app).post('/api/beta/onboarding/logout').set('Cookie', activatedCookie)).status, 403);
        assert.equal((await request(app).post('/api/beta/onboarding/logout').set(headers(activatedCookie))).status, 204);
        assert.equal((await request(app).get('/api/beta/onboarding/account').set('Cookie', activatedCookie)).status, 401);
        const login = await googleCallback(await googleStart('login'), { sub: subject, email: loser.email });
        assert.equal(login.headers.location, '/beta/account');
        const mismatch = await googleCallback(await googleStart('login'), { sub: subject, email: 'changed@example.test' });
        assert.match(mismatch.headers.location, /ea_email_mismatch/);
        assert.equal((await googleStart('signup')).body.code, 'signup_disabled');
        process.env.GOOGLE_SIGNUP_ENABLED = 'true';
        try {
          const ordinary = await googleStart('signup');
          assert.equal((await googleCallback(ordinary, { email: loser.email })).headers.location, '/auth/google/complete');
          const duplicate = await request(app).post('/api/auth/google/complete-signup').set(headers(cookies(ordinary)))
            .send({ display_name: 'Duplicate learner', education_level: 'university' });
          assert.equal(duplicate.body.code, 'email_taken');
        } finally { delete process.env.GOOGLE_SIGNUP_ENABLED; }
        assert.deepEqual(await snapshot(), financialBefore);
        assert.equal(outbound, 0);
      });
      await t.test('a duplicate email or existing Google subject is rejected without rebinding it', async () => {
        const second = await apply(await campaign(), loser.email);
        const other = await apply(await campaign());
        for (const [row, sub] of [[second, randomUUID()], [other, subject]]) {
          assert.equal((await manage(row.id, 'approve')).status, 200);
          const { token } = (await manage(row.id, 'authorize-account')).body;
          const callback = await googleCallback(await googleStart('early_access', token), { sub, email: row.email });
          assert.match(callback.headers.location, /ea_existing_account/);
          assert.equal((await db.query('SELECT account_user_id FROM beta_applications WHERE id=$1', [row.id])).rows[0].account_user_id, null);
        }
        assert.deepEqual(await snapshot(), financialBefore);
      });
    } finally {
      global.fetch = oldFetch;
      claims.clear();
      await database.close();
    }
  });
}
