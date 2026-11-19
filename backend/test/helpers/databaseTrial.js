const { randomUUID, randomBytes, createHash } = require('node:crypto');
const db = require('../../src/db');
const { openBetaDatabase } = require('./betaDatabase');
const { fingerprint } = require('../../src/lectureStudy/validation');

async function databaseTrial(real = false) {
  const database = await openBetaDatabase(real, { spendFixtures: false });
  const actor = (await db.query("INSERT INTO app_users(username,password_hash,role) VALUES($1,'!','admin') RETURNING id", ['finance-'+randomUUID()])).rows[0].id;
  const epoch = (await db.query('SELECT epoch FROM beta_spend_fund')).rows[0].epoch;
  const campaign = randomUUID(), email = randomUUID()+'@example.test';
  await db.query("INSERT INTO beta_campaigns(id,name,approvals_open,work_enabled) VALUES($1,'Synthetic trial',true,true)", [campaign]);
  const owner = (await db.query("SELECT edufusion_register_early_access_learner('Fixture',$1,'university') AS owner", [email])).rows[0].owner;
  const google = randomUUID();
  await db.query("INSERT INTO auth_identities(provider,provider_subject,email,email_verified,app_user_id) VALUES('google',$1,$2,true,$3)", [google,email,owner]);
  const application=randomUUID(),participant=randomUUID();
  await db.query(`INSERT INTO beta_applications(id,campaign_id,name,email,education_level,intended_use,lang,status,decision_reserved,onboarding_authorized_by,account_user_id)
    VALUES($1,$2,'Fixture',$3,'university','Synthetic trial journey','en','active',true,$4,$5)`,[application,campaign,email,actor,owner]);
  await db.query(`INSERT INTO beta_participants(id,campaign_id,app_user_id,application_id,google_subject,activated_at,expires_at)
    VALUES($1,$2,$3,$4,$5,statement_timestamp(),statement_timestamp()+interval '168 hours')`,[participant,campaign,owner,application,google]);
  await db.query("INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES($1,'general_message',15)",[participant]);
  const target={provider:'openrouter',endpoint:'https://openrouter.ai/api/v1/chat/completions',model:'openai/gpt-oss-120b'};
  const revision='b'.repeat(40), profile={producer_revision:revision,calls:{generation:{...target,credential_sha256:'c'.repeat(64),maximum_calls:1,maximum_micro_usd:1000}}};
  const profileId=fingerprint(profile), manifest='a'.repeat(64);
  await db.query(`INSERT INTO beta_spend_profiles(id,boundary,manifest,amount,provider,provider_ceiling,feature_ceiling,profile,evidence,expires_at,actor_id)
    VALUES($1,'general_chat',$2,10000,'openrouter',50000000,50000000,$3::jsonb,'{}',clock_timestamp()+interval '1 hour',$4)`,[profileId,manifest,JSON.stringify(profile),actor]);
  await db.query("INSERT INTO beta_spend_profile_providers(profile_id,provider,amount,ceiling) VALUES($1,'openrouter',10000,50000000)",[profileId]);
  await db.query('INSERT INTO beta_database_spend_campaign(campaign_id,epoch) VALUES($1,$2)',[campaign,epoch]);
  await db.query('UPDATE beta_spend_fund SET paused=false');
  await db.query("INSERT INTO beta_spend_audit(event,data) VALUES('monitor','{\"active\":[]}')");
  await db.query(`INSERT INTO beta_database_spend_headroom(epoch,provider,remaining_micro_usd,ordinary_pending_micro_usd,observed_at,evidence_reference)
    VALUES($1,'openrouter',50000000,0,clock_timestamp(),'Synthetic isolated headroom')`,[epoch]);
  async function issue() {
    const operation=randomUUID(),reservation=randomUUID(),parent=randomUUID(),ticket=randomBytes(32).toString('base64url');
    await db.query("INSERT INTO beta_operations(id,participant_id,feature) VALUES($1,$2,'general_message')",[operation,participant]);
    await db.query("SELECT beta_database_spend_admit($1,'operation',$2,'general_chat',$3,$4,$5)",[participant,operation,profileId,reservation,epoch]);
    const subject=fingerprint(participant),payload='d'.repeat(64);
    await db.query("SELECT beta_database_spend_take($1,$2,$3,$4,$5,'dispatch','dispatch',0,$6,$7,$8)",
      [participant,operation,epoch,manifest,parent,createHash('sha256').update(ticket).digest('hex'),subject,payload]);
    return {claim:{ticket,boundary:'general_chat',profile_id:profileId,subject,payload_digest:payload,producer_revision:revision},operation,reservation,parent};
  }
  return {database,actor,epoch,campaign,participant,owner,profileId,manifest,target,issue};
}
module.exports={databaseTrial};
