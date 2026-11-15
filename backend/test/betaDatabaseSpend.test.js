const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const db = require('../src/db');
const { openBetaDatabase } = require('./helpers/betaDatabase');

for (const real of process.env.BETA_TEST_PG_ONLY === 'true'
  ? [true] : [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test('Database spend admission on ' + (real ? 'PostgreSQL' : 'PGlite'), async t => {
    const database = await openBetaDatabase(real, { spendFixtures: false });
    t.after(() => database.close());
    const actor = (await db.query("INSERT INTO app_users(username,password_hash,role) VALUES('finance','!','admin') RETURNING id")).rows[0].id;
    const { epoch } = (await db.query('SELECT epoch FROM beta_spend_fund')).rows[0];
    const campaign = randomUUID();
    await db.query("INSERT INTO beta_campaigns(id,name,approvals_open,work_enabled) VALUES($1,'Synthetic trial',true,true)", [campaign]);
    const email = 'learner@example.test';
    const { owner } = (await db.query("SELECT edufusion_register_early_access_learner('Fixture',$1,'university') AS owner", [email])).rows[0];
    const subject = 'synthetic-google-subject';
    await db.query("INSERT INTO auth_identities(provider,provider_subject,email,email_verified,app_user_id) VALUES('google',$1,$2,true,$3)", [subject,email,owner]);
    const app = randomUUID();
    await db.query(`INSERT INTO beta_applications
      (id,campaign_id,name,email,education_level,intended_use,lang,status,decision_reserved,onboarding_authorized_by,account_user_id)
      VALUES($1,$2,'Fixture',$3,'university','Synthetic trial journey','en','active',true,$4,$5)`, [app,campaign,email,actor,owner]);
    const learner = randomUUID();
    await db.query(`INSERT INTO beta_participants(id,campaign_id,app_user_id,application_id,google_subject,activated_at,expires_at)
      VALUES($1,$2,$3,$4,$5,statement_timestamp(),statement_timestamp()+interval '168 hours')`, [learner,campaign,owner,app,subject]);
    await db.query("INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES($1,'general_message',15)", [learner]);
    const profile = 'a'.repeat(64);
    await db.query(`INSERT INTO beta_spend_profiles(id,boundary,manifest,amount,provider,provider_ceiling,feature_ceiling,profile,evidence,expires_at,actor_id)
      VALUES($1,'general_chat',$1,2600000,'synthetic',50000000,50000000,'{}','{}',clock_timestamp()+interval '1 hour',$2)`, [profile,actor]);
    const operation = async () => {
      const id = randomUUID();
      await db.query("INSERT INTO beta_operations(id,participant_id,feature) VALUES($1,$2,'general_message')", [id,learner]);
      return id;
    };
    const check = (id = learner, expected = epoch) => db.query('SELECT beta_database_spend_check($1,$2)', [id,expected]);
    const admit = (target, reservation) => db.query(
      "SELECT beta_database_spend_admit($1,'operation',$2,'general_chat',$3,$4,$5) AS id",
      [learner,target,profile,reservation,epoch]);
    const monitor = (alerts, age = 0) => db.query(`INSERT INTO beta_spend_audit(event,data,created_at)
      VALUES('monitor',jsonb_build_object('active',$1::jsonb),clock_timestamp()-$2::int*interval '1 minute')`, [JSON.stringify(alerts),age]);

    await assert.rejects(check(), /beta_spend_paused/);
    await db.query('UPDATE beta_spend_fund SET paused=false');
    await monitor([]);
    await assert.rejects(check(), /beta_spend_paused/);
    await db.query('INSERT INTO beta_database_spend_campaign(campaign_id,epoch) VALUES($1,$2)', [campaign,epoch]);
    await assert.rejects(check(), /beta_spend_monitor_hold/);
    await monitor([], 11);
    await assert.rejects(check(), /beta_spend_monitor_hold/);
    await monitor(['pricing_unverified']);
    await assert.rejects(check(), /beta_spend_monitor_hold/);
    await monitor(['budget_low']);
    await check();
    await assert.rejects(check(learner, randomUUID()), /beta_spend_paused/);
    await assert.rejects(check(randomUUID()), /beta_spend_binding/);
    await db.query("UPDATE auth_identities SET email='other@example.test' WHERE app_user_id=$1",[owner]);
    await assert.rejects(check(), /beta_spend_binding/);
    await db.query('UPDATE auth_identities SET email=$1 WHERE app_user_id=$2',[email,owner]);

    const [first, second] = await Promise.all([operation(),operation()]);
    const ids = [randomUUID(),randomUUID()];
    const dispatches = await Promise.allSettled([admit(first,ids[0]),admit(second,ids[1])]);
    const winner = dispatches.findIndex(result => result.status === 'fulfilled');
    assert.notEqual(winner, -1);
    const loser = dispatches[1-winner];
    assert.equal(loser.status, 'rejected');
    assert.match(loser.reason.message, /beta_spend_participant_limit/);
    const committed = (await db.query('SELECT id,amount,accounted,witness,state FROM beta_spend_reservations')).rows;
    assert.equal(committed.length, 1);
    assert.equal(committed[0].id, ids[winner]);
    assert.equal(Number(committed[0].amount), 2600000);
    assert.equal(Number(committed[0].accounted), 2600000);
    assert.equal(committed[0].witness, null);
    assert.equal(committed[0].state, 'dispatched');
    await assert.rejects(admit([first,second][winner], ids[winner]), /beta_spend_already_admitted/);
    await db.query("UPDATE beta_spend_reservations SET state='uncertain' WHERE id=$1", [ids[winner]]);
    await assert.rejects(check(), /beta_spend_monitor_hold/);
    await db.query('UPDATE beta_spend_fund SET paused=true');
    await assert.rejects(check(), /beta_spend_paused/);
    for (const role of ['edufusion_backend_runtime','edufusion_beta_operator','edufusion_beta_monitor']) {
      const { allowed } = (await db.query(`SELECT
        has_function_privilege($1,'beta_database_spend_admit(uuid,text,uuid,text,text,uuid,uuid)','EXECUTE')
        OR has_table_privilege($1,'beta_database_spend_campaign','INSERT') AS allowed`, [role])).rows[0];
      assert.equal(allowed,false);
    }
    assert.deepEqual((await db.query('SELECT witness_sequence,witness_head FROM beta_spend_fund')).rows.map(
      row => [Number(row.witness_sequence),row.witness_head]), [[0,'0'.repeat(64)]]);
  });
}
