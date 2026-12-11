// Monthly free-tier accounting, exercised on the real PL/pgSQL functions.
//
// Every price, provider name and approval in this file is a SYNTHETIC TEST
// FIXTURE. Nothing here is a real provider rate and nothing here is seeded by
// the migration: production starts paused, with no cost profile at all.
require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { test } = require('node:test');
process.env.NODE_ENV = 'test';
const db = require('../src/db');
const { openBetaDatabase } = require('./helpers/betaDatabase');

const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const value = async (sql, params = []) => Object.values(await one(sql, params))[0];
const hash = (text) => createHash('sha256').update(text).digest('hex');
const key = () => randomUUID();
const UNIT = 100000; // synthetic fixture: 0.10 USD envelope per unit

for (const real of [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test(real ? 'Free-tier accounting on PostgreSQL' : 'Free-tier accounting on PGlite', async (t) => {
    const database = await openBetaDatabase(real, { spendFixtures: false });
    t.after(async () => { await database.close(); });

    let subjects = 0;
    // A verified public learner created after the rollout cutoff.
    const account = async () => {
      const email = `${randomUUID()}@free.test`;
      const id = await value("SELECT public.edufusion_register_learner('Synthetic', $1, 'university', NULL, NULL)", [email]);
      await db.query(`INSERT INTO auth_identities(provider, provider_subject, email, email_verified, app_user_id)
        VALUES ('google', $1, $2, true, $3)`, [`synthetic-sub-${++subjects}-${randomUUID()}`, email, id]);
      assert.equal(await value('SELECT public.free_tier_classify($1)', [id]), 'assigned');
      return id;
    };
    const approve = (feature, { provider = 'synthetic_provider', unit = UNIT, calls = 2, ceiling = 100000000 } = {}) => value(
      `SELECT public.free_tier_approve_profile($1, $2, $3, $4, $5, 'SYNTHETIC-TEST-FIXTURE-NOT-A-REAL-RATE', 'synthetic-test-operator',
        clock_timestamp() + interval '7 days')`, [feature, provider, unit, calls, ceiling]);
    const reserve = (user, feature, requestKey = key(), payload = requestKey) => value(
      'SELECT public.free_tier_reserve($1, $2, $3, $4)', [user, feature, requestKey, hash(payload)]);
    const claim = (operation, call = 'call-1') => value('SELECT public.free_tier_claim($1, $2)', [operation, call]);
    const report = (operation, outcome, actual = null, evidence = null) => value(
      'SELECT public.free_tier_report($1, $2, $3, $4)', [operation, outcome, actual, evidence]);
    const accountMonth = (user) => one(`SELECT reserved_micro_usd::int AS reserved, settled_micro_usd::int AS settled
      FROM free_tier_account_months WHERE app_user_id = $1 AND period = public.free_tier_period()`, [user]);
    const platformMonth = () => one(`SELECT reserved_micro_usd::int AS reserved, settled_micro_usd::int AS settled
      FROM free_tier_platform_months WHERE period = public.free_tier_period()`);
    const usageOf = async (user, feature) => (await value('SELECT public.free_tier_usage($1)', [user])).features.find((f) => f.feature === feature);
    // Test-only clock control: moves all recorded activity one month into the past.
    const rollover = async () => {
      for (const table of ['free_tier_operations', 'free_tier_account_months', 'free_tier_account_features',
        'free_tier_platform_months', 'free_tier_provider_months']) {
        await db.query(`UPDATE ${table} SET period = (period - interval '1 month')::date`);
      }
    };

    await t.test('the migration starts closed: paused, no cost profile, no rollout, policy ceilings only', async () => {
      assert.deepEqual(await one(`SELECT paused, account_month_ceiling_micro_usd::int AS account, platform_month_ceiling_micro_usd::int AS platform
        FROM free_tier_fund`), { paused: true, account: 500000, platform: 150000000 });
      assert.equal(await value('SELECT count(*)::int FROM free_tier_profiles'), 0);
      assert.equal(await value('SELECT count(*)::int FROM free_tier_rollout'), 0);
      const policy = Object.fromEntries((await db.query('SELECT feature, target_units FROM free_tier_policy')).rows.map((r) => [r.feature, r.target_units]));
      assert.deepEqual({ file_quiz: policy.file_quiz, transcript: policy.transcript, lecture_chat: policy.lecture_chat, lecture_quiz: policy.lecture_quiz },
        { file_quiz: 4, transcript: 2, lecture_chat: 20, lecture_quiz: 2 });
      for (const feature of ['general_chat', 'document_ingest', 'document_chat', 'study_preparation', 'study_chat', 'study_quiz',
        'visual_notes', 'oral_session', 'paid_fallback']) assert.equal(policy[feature], 0, feature);
      assert.deepEqual((await one("SELECT bounds FROM free_tier_policy WHERE feature = 'file_quiz'")).bounds, { max_questions: 10, max_upload_bytes: 4194304 });
      assert.deepEqual((await one("SELECT bounds FROM free_tier_policy WHERE feature = 'transcript'")).bounds, { max_minutes: 60 });
      // The ceilings can only be lowered.
      await assert.rejects(db.query('UPDATE free_tier_fund SET account_month_ceiling_micro_usd = 500001'));
      await assert.rejects(db.query('UPDATE free_tier_fund SET platform_month_ceiling_micro_usd = 150000001'));
    });

    await t.test('without a rollout cutoff nobody is classified; the cutoff is explicit, never backdated and immutable', async () => {
      const email = `${randomUUID()}@free.test`;
      const before = await value("SELECT public.edufusion_register_learner('Earlier', $1, 'university', NULL, NULL)", [email]);
      await db.query(`INSERT INTO auth_identities(provider, provider_subject, email, email_verified, app_user_id)
        VALUES ('google', $1, $2, true, $3)`, [`earlier-${randomUUID()}`, email, before]);
      assert.equal(await value('SELECT public.free_tier_classify($1)', [before]), 'not_applicable');
      await assert.rejects(db.query("SELECT public.free_tier_set_rollout(now() - interval '1 second')"), /free_tier_cutoff_in_past/);
      await db.query('SELECT public.free_tier_set_rollout(now())');
      await assert.rejects(db.query("SELECT public.free_tier_set_rollout(now() + interval '1 day')"), /free_tier_rollout_already_set/);
      await assert.rejects(db.query("UPDATE free_tier_rollout SET cutoff_at = cutoff_at - interval '1 year'"), /free_tier_immutable/);
      await assert.rejects(db.query('DELETE FROM free_tier_rollout'), /free_tier_immutable/);
      // The earlier account stays outside the cohort: no backfill.
      assert.equal(await value('SELECT public.free_tier_classify($1)', [before]), 'not_applicable');
      assert.equal(await value('SELECT count(*)::int FROM free_tier_assignments'), 0);
      const user = await account();
      assert.equal(await value('SELECT public.free_tier_classify($1)', [user]), 'assigned');
      assert.equal(await value('SELECT count(*)::int FROM free_tier_assignments WHERE app_user_id = $1', [user]), 1);
      await assert.rejects(db.query('UPDATE free_tier_assignments SET assigned_at = assigned_at'), /free_tier_immutable/);
      await assert.rejects(db.query('DELETE FROM free_tier_assignments'), /free_tier_immutable/);
    });

    await t.test('reservation needs an open fund and a live, approved, positive cost profile', async () => {
      const user = await account();
      assert.deepEqual(await reserve(user, 'file_quiz'), { ok: false, reason: 'paused' });
      await db.query("SELECT public.free_tier_set_paused(false, 'synthetic test window')");
      assert.deepEqual(await reserve(user, 'file_quiz'), { ok: false, reason: 'cost_unverified' });
      assert.deepEqual(await reserve(user, 'general_chat'), { ok: false, reason: 'feature_disabled' });
      // Approval prerequisites.
      await assert.rejects(approve('file_quiz', { unit: 0 }));
      await assert.rejects(approve('file_quiz', { unit: 500001 }), /free_tier_envelope_exceeds_account_ceiling/);
      await assert.rejects(approve('general_chat'), /free_tier_feature_has_no_allowance/);
      await assert.rejects(db.query(`SELECT public.free_tier_approve_profile('file_quiz', 'synthetic_provider', 1000, 1, 1000000,
        'SYNTHETIC-TEST-FIXTURE', 'synthetic-test-operator', clock_timestamp() + interval '90 days')`), /free_tier_profile_expiry_out_of_range/);
      await assert.rejects(db.query(`SELECT public.free_tier_approve_profile('file_quiz', 'synthetic_provider', 1000, 1, 1000000,
        NULL, 'synthetic-test-operator', clock_timestamp() + interval '7 days')`));
      const profile = await approve('file_quiz');
      assert.equal((await reserve(user, 'file_quiz')).ok, true);
      // An expired approval closes the feature again (fixture: age the approval).
      await db.query(`UPDATE free_tier_profiles SET approved_at = clock_timestamp() - interval '30 days',
        expires_at = clock_timestamp() - interval '1 second' WHERE id = $1`, [profile]);
      assert.deepEqual(await reserve(user, 'file_quiz'), { ok: false, reason: 'cost_unverified' });
      await approve('file_quiz');
      assert.equal((await reserve(user, 'file_quiz')).ok, true);
      await db.query("SELECT public.free_tier_revoke_profile(id) FROM free_tier_profiles WHERE feature = 'file_quiz' AND revoked_at IS NULL");
      assert.deepEqual(await reserve(user, 'file_quiz'), { ok: false, reason: 'cost_unverified' });
      // Only classified accounts can reserve at all.
      await assert.rejects(reserve(999999, 'file_quiz'), /free_tier_not_assigned/);
    });

    await t.test('one request key debits once; a different payload under the same key is rejected', async () => {
      const user = await account();
      await approve('file_quiz');
      const requestKey = key();
      const first = await reserve(user, 'file_quiz', requestKey, 'payload-a');
      assert.equal(first.ok, true); assert.equal(first.replayed, false); assert.equal(first.state, 'reserved');
      const again = await reserve(user, 'file_quiz', requestKey, 'payload-a');
      assert.deepEqual(again, { ok: true, replayed: true, operation_id: first.operation_id, state: 'reserved' });
      assert.deepEqual(await reserve(user, 'file_quiz', requestKey, 'payload-b'), { ok: false, reason: 'request_conflict' });
      assert.deepEqual(await accountMonth(user), { reserved: UNIT, settled: 0 });
      assert.deepEqual(await usageOf(user, 'file_quiz'), { feature: 'file_quiz', limit: 4, used: 0, pending: 1, available: true });
      // Another account may use the same key: keys are scoped to their owner.
      const other = await account();
      assert.equal((await reserve(other, 'file_quiz', requestKey, 'payload-b')).replayed, false);
    });

    await t.test('races: the last unit, the account-month total and the platform-month total each admit exactly once', async () => {
      await approve('file_quiz'); await approve('lecture_quiz'); await approve('lecture_chat', { unit: 150000 });
      // Last unit of a feature (lecture_quiz allows 2 a month).
      const user = await account();
      assert.equal((await reserve(user, 'lecture_quiz')).ok, true);
      const lastUnit = await Promise.all([reserve(user, 'lecture_quiz'), reserve(user, 'lecture_quiz'), reserve(user, 'lecture_quiz')]);
      assert.equal(lastUnit.filter((r) => r.ok).length, 1);
      assert.ok(lastUnit.filter((r) => !r.ok).every((r) => r.reason === 'quota_exhausted'));
      // Account-month aggregate spans features: 2 x 0.10 (above) + 0.15 + 0.15 = 0.50 exactly.
      assert.equal((await reserve(user, 'lecture_chat')).ok, true);
      const lastCents = await Promise.all([reserve(user, 'lecture_chat'), reserve(user, 'file_quiz'), reserve(user, 'lecture_chat')]);
      assert.equal(lastCents.filter((r) => r.ok).length, 1);
      assert.ok(lastCents.filter((r) => !r.ok).every((r) => r.reason === 'account_budget'));
      assert.ok((await accountMonth(user)).reserved <= 500000);
      // Platform-month aggregate spans accounts and providers (fixture: a lowered ceiling).
      const spent = await platformMonth();
      await db.query('UPDATE free_tier_fund SET platform_month_ceiling_micro_usd = $1', [spent.reserved + spent.settled + UNIT]);
      const [a, b, c] = [await account(), await account(), await account()];
      const lastPlatform = await Promise.all([reserve(a, 'file_quiz'), reserve(b, 'lecture_quiz'), reserve(c, 'file_quiz')]);
      assert.equal(lastPlatform.filter((r) => r.ok).length, 1);
      assert.ok(lastPlatform.filter((r) => !r.ok).every((r) => r.reason === 'platform_budget'));
      await db.query('UPDATE free_tier_fund SET platform_month_ceiling_micro_usd = 150000000');
      // Provider bucket (fixture: a ceiling that fits one more unit for this provider only).
      await approve('transcript', { provider: 'synthetic_other', ceiling: UNIT });
      assert.equal((await reserve(a, 'transcript')).ok, true);
      assert.deepEqual(await reserve(b, 'transcript'), { ok: false, reason: 'provider_budget' });
      assert.equal((await reserve(b, 'file_quiz')).ok, true);
    });

    await t.test('per-call claims are durable before a send and never debit or send twice', async () => {
      const user = await account();
      const operation = (await reserve(user, 'file_quiz')).operation_id;
      assert.deepEqual(await claim(operation, 'call-1'), { ok: true, send: true, state: 'dispatched' });
      assert.equal(await value('SELECT count(*)::int FROM free_tier_claims WHERE operation_id = $1', [operation]), 1);
      // A repeated claim returns the existing state and must not be sent again.
      assert.deepEqual(await claim(operation, 'call-1'), { ok: true, send: false, state: 'dispatched' });
      const racing = (await reserve(user, 'file_quiz')).operation_id;
      const duplicate = await Promise.all([claim(racing, 'call-1'), claim(racing, 'call-1')]);
      assert.equal(duplicate.filter((r) => r.send).length, 1);
      assert.deepEqual(await claim(operation, 'call-2'), { ok: true, send: true, state: 'dispatched' });
      assert.deepEqual(await claim(operation, 'call-3'), { ok: false, reason: 'call_limit', state: 'dispatched' });
      assert.deepEqual(await accountMonth(user), { reserved: 2 * UNIT, settled: 0 });
      await assert.rejects(db.query('UPDATE free_tier_claims SET call_key = call_key'), /free_tier_immutable/);
      await assert.rejects(db.query('DELETE FROM free_tier_claims'), /free_tier_immutable/);
      // A pause or a lapsed approval stops further sends of a reserved operation.
      const waiting = (await reserve(user, 'file_quiz')).operation_id;
      await db.query("SELECT public.free_tier_set_paused(true, 'synthetic pause')");
      assert.deepEqual(await claim(waiting, 'call-1'), { ok: false, reason: 'paused', state: 'reserved' });
      await db.query("SELECT public.free_tier_set_paused(false, 'synthetic test window')");
      assert.deepEqual(await claim(waiting, 'call-1'), { ok: true, send: true, state: 'dispatched' });
      // Settled with a trusted receipt below the envelope: only the evidenced difference is released.
      assert.deepEqual(await report(operation, 'settled', 40000, 'SYNTHETIC-RECEIPT-0001'), { ok: true, state: 'settled', charged_micro_usd: 40000 });
      // Settled without billing evidence keeps the conservative envelope.
      assert.deepEqual(await report(racing, 'settled', 1, null), { ok: true, state: 'settled', charged_micro_usd: UNIT });
      assert.deepEqual(await accountMonth(user), { reserved: UNIT, settled: 40000 + UNIT });
      // A settled operation answers a repeated request or claim with its state, with no new debit or send.
      assert.deepEqual(await claim(operation, 'call-1'), { ok: true, send: false, state: 'settled' });
      assert.deepEqual(await report(operation, 'settled', 1, 'SYNTHETIC-RECEIPT-0002'), { ok: false, reason: 'not_reportable', state: 'settled' });
      assert.deepEqual(await usageOf(user, 'file_quiz'), { feature: 'file_quiz', limit: 4, used: 2, pending: 1, available: true });
    });

    await t.test('only a never-dispatched reservation expires; an uncertain call is never released or repeated', async () => {
      const user = await account();
      const requestKey = key();
      const unstarted = (await reserve(user, 'file_quiz', requestKey, 'p')).operation_id;
      // Not yet expired: nothing is swept.
      assert.equal(await value('SELECT public.free_tier_expire_unstarted()'), 0);
      await db.query("UPDATE free_tier_operations SET expires_at = clock_timestamp() - interval '1 second' WHERE id = $1", [unstarted]);
      assert.deepEqual(await claim(unstarted, 'call-1'), { ok: false, reason: 'expired', state: 'reserved' });
      assert.equal(await value('SELECT public.free_tier_expire_unstarted()'), 1);
      assert.equal(await value('SELECT state FROM free_tier_operations WHERE id = $1', [unstarted]), 'released');
      assert.equal(await accountMonth(user).then((m) => m.reserved), 0);
      assert.deepEqual(await reserve(user, 'file_quiz', requestKey, 'p'), { ok: true, replayed: true, operation_id: unstarted, state: 'released' });

      // Claim/expiry race on the boundary: exactly one side wins.
      const boundary = (await reserve(user, 'file_quiz')).operation_id;
      const [claimed, released] = await Promise.all([claim(boundary, 'call-1'),
        value('SELECT public.free_tier_release_unstarted($1)', [boundary])]);
      assert.notEqual(claimed.send === true, released.ok === true);

      // Dispatched, then the outcome is unknown: the liability stays.
      const uncertainKey = key();
      const sent = (await reserve(user, 'file_quiz', uncertainKey, 'q')).operation_id;
      await claim(sent, 'call-1');
      const beforeUncertain = await accountMonth(user);
      assert.deepEqual(await report(sent, 'uncertain'), { ok: true, state: 'uncertain' });
      await db.query("UPDATE free_tier_operations SET expires_at = clock_timestamp() - interval '1 day' WHERE id = $1", [sent]);
      assert.equal(await value('SELECT public.free_tier_expire_unstarted()'), 0);
      assert.deepEqual(await value('SELECT public.free_tier_release_unstarted($1)', [sent]), { ok: false, reason: 'not_releasable', state: 'uncertain' });
      assert.deepEqual(await accountMonth(user), beforeUncertain);
      // No blind repeat: the same request returns the uncertain operation and no further send is granted.
      assert.deepEqual(await reserve(user, 'file_quiz', uncertainKey, 'q'), { ok: true, replayed: true, operation_id: sent, state: 'uncertain' });
      assert.deepEqual(await claim(sent, 'call-1'), { ok: true, send: false, state: 'uncertain' });
      assert.deepEqual(await claim(sent, 'call-2'), { ok: false, reason: 'not_claimable', state: 'uncertain' });
      // A release needs trusted billing evidence.
      await assert.rejects(db.query('SELECT public.free_tier_reconcile($1, 0, NULL)', [sent]), /free_tier_evidence_required/);
      assert.deepEqual(await value("SELECT public.free_tier_reconcile($1, 0, 'SYNTHETIC-BILLING-EXPORT-0001')", [sent]),
        { ok: true, state: 'released', charged_micro_usd: 0 });
    });

    await t.test('UTC rollover keeps unresolved liability and subtracts it from the new month', async () => {
      const user = await account();
      const operations = [];
      for (let i = 0; i < 2; i++) { const r = await reserve(user, 'file_quiz'); await claim(r.operation_id); operations.push(r.operation_id); }
      assert.deepEqual(await report(operations[0], 'uncertain'), { ok: true, state: 'uncertain' });
      assert.deepEqual(await report(operations[1], 'settled', UNIT, 'SYNTHETIC-RECEIPT-0003'), { ok: true, state: 'settled', charged_micro_usd: UNIT });
      const usage = await value('SELECT public.free_tier_usage($1)', [user]);
      const start = new Date(usage.period_start), renews = new Date(usage.renews_at);
      assert.equal(start.getUTCDate(), 1); assert.equal(start.getUTCHours(), 0);
      assert.equal(renews.getUTCDate(), 1); assert.equal(renews.getUTCHours(), 0);
      assert.equal((renews.getUTCFullYear() * 12 + renews.getUTCMonth()) - (start.getUTCFullYear() * 12 + start.getUTCMonth()), 1);
      const platformBefore = await platformMonth();

      await rollover();
      // The settled unit renewed; the uncertain one still occupies a unit and its money.
      assert.deepEqual(await usageOf(user, 'file_quiz'), { feature: 'file_quiz', limit: 4, used: 0, pending: 1, available: true });
      const admitted = [];
      for (let i = 0; i < 5; i++) admitted.push(await reserve(user, i < 3 ? 'file_quiz' : 'lecture_quiz'));
      // 0.10 unresolved + 4 x 0.10 fills the account month; file_quiz itself has 3 units left.
      assert.deepEqual(admitted.map((r) => r.ok), [true, true, true, true, false]);
      assert.equal(admitted[4].reason, 'account_budget');
      assert.deepEqual(await reserve(user, 'file_quiz'), { ok: false, reason: 'quota_exhausted' });
      // The platform month also still carries last month's unresolved exposure.
      const spentNow = await platformMonth();
      const unresolved = await value(`SELECT coalesce(sum(reserved_micro_usd), 0)::int FROM free_tier_platform_months
        WHERE period < public.free_tier_period()`);
      assert.ok(unresolved >= UNIT && unresolved <= platformBefore.reserved);
      await db.query('UPDATE free_tier_fund SET platform_month_ceiling_micro_usd = $1', [spentNow.reserved + spentNow.settled + unresolved + UNIT - 1]);
      const other = await account();
      assert.deepEqual(await reserve(other, 'file_quiz'), { ok: false, reason: 'platform_budget' });
      await db.query('UPDATE free_tier_fund SET platform_month_ceiling_micro_usd = 150000000');
      // Reconciling last month's call with billing evidence frees this month's room.
      assert.deepEqual(await value("SELECT public.free_tier_reconcile($1, 0, 'SYNTHETIC-BILLING-EXPORT-0002')", [operations[0]]),
        { ok: true, state: 'released', charged_micro_usd: 0 });
      assert.equal((await reserve(user, 'lecture_quiz')).ok, true);
    });

    await t.test('an overrun records the actual charge and pauses the whole fund', async () => {
      const user = await account();
      const operation = (await reserve(user, 'file_quiz')).operation_id;
      await claim(operation);
      assert.deepEqual(await report(operation, 'settled', UNIT + 250000, 'SYNTHETIC-RECEIPT-OVERRUN'),
        { ok: true, state: 'settled', charged_micro_usd: UNIT + 250000, overrun: true });
      assert.deepEqual(await accountMonth(user), { reserved: 0, settled: UNIT + 250000 });
      assert.deepEqual(await one('SELECT paused, pause_reason FROM free_tier_fund'), { paused: true, pause_reason: 'overrun' });
      assert.deepEqual(await reserve(await account(), 'file_quiz'), { ok: false, reason: 'paused' });
      assert.ok(await value("SELECT count(*)::int FROM free_tier_audit WHERE event = 'overrun'") >= 1);
      // While paused every effective allowance reads as zero.
      assert.deepEqual(await usageOf(user, 'file_quiz'), { feature: 'file_quiz', limit: 0, used: 1, pending: 0, available: false });
    });

    await t.test('the usage view carries amounts only: no money, providers or account identifiers', async () => {
      const usage = await value('SELECT public.free_tier_usage($1)', [await account()]);
      assert.deepEqual(Object.keys(usage).sort(), ['features', 'period_start', 'renews_at', 'status']);
      for (const feature of usage.features) assert.deepEqual(Object.keys(feature).sort(), ['available', 'feature', 'limit', 'pending', 'used']);
      assert.doesNotMatch(JSON.stringify(usage), /usd|micro|price|cost|provider|profile|user/i);
      assert.deepEqual(await value('SELECT public.free_tier_usage($1)', [999999]), { status: 'not_applicable' });
    });

    await t.test('least privilege: the Backend runtime can classify and read usage, and nothing else', async () => {
      const executable = (await db.query(`SELECT p.proname FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
        AND p.proname LIKE 'free\\_tier\\_%' AND has_function_privilege('edufusion_backend_runtime', p.oid, 'EXECUTE') ORDER BY 1`)).rows.map((r) => r.proname);
      assert.deepEqual(executable, ['free_tier_classify', 'free_tier_usage']);
      const tables = (await db.query(`SELECT c.relname FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'S')
        AND c.relname LIKE 'free\\_tier\\_%' ORDER BY 1`)).rows.map((r) => r.relname);
      assert.ok(tables.includes('free_tier_operations') && tables.includes('free_tier_fund'));
      for (const role of ['edufusion_backend_runtime', 'edufusion_beta_operator', 'edufusion_beta_monitor']) {
        const granted = (await db.query(`SELECT c.relname FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
          AND c.relname LIKE 'free\\_tier\\_%' AND has_table_privilege($1, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')`, [role])).rows;
        assert.deepEqual(granted, [], role);
      }
      const open = (await db.query(`SELECT p.proname FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a
        WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'free\\_tier\\_%' AND a.grantee = 0`)).rows;
      assert.deepEqual(open, [], 'no function is executable by PUBLIC');
      for (const role of ['edufusion_beta_operator', 'edufusion_beta_monitor']) {
        assert.equal(await value(`SELECT count(*)::int FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
          AND p.proname LIKE 'free\\_tier\\_%' AND has_function_privilege($1, p.oid, 'EXECUTE')`, [role]), 0, role);
      }
    });
  });
}
