// Explicit synthetic pricing/witness stand-ins for the existing quota suites.
// They exercise real financial SQL. No production tariff or network is used.
const { randomUUID } = require('node:crypto');
const db = require('../../src/db');
const spend = require('../../src/beta/spend');
const witness = require('../../src/beta/spend/witness');
const { manifest } = require('../../src/beta/spend/contracts');
const { fingerprint } = require('../../src/lectureStudy/validation');
async function installSpendFixtures() {
  const originalProfile = spend.profile, originalRequest = witness.request, originalActivation = spend.assertActivation;
  const vars = ['PRIVATE_BETA_SPEND_ENABLED','PRIVATE_BETA_SPEND_LAUNCH_APPROVED','BETA_SPEND_EPOCH','BETA_ORAL_EXAM_API_KEY','BETA_ELEVENLABS_API_KEY','BETA_GROQ_API_KEY'];
  const saved = Object.fromEntries(vars.map(k => [k,process.env[k]]));
  process.env.PRIVATE_BETA_SPEND_ENABLED = 'true'; process.env.PRIVATE_BETA_SPEND_LAUNCH_APPROVED = 'true';
  for(const name of ['BETA_ORAL_EXAM_API_KEY','BETA_ELEVENLABS_API_KEY','BETA_GROQ_API_KEY'])process.env[name]='synthetic-isolated-'+name;
  const fund = (await db.query('UPDATE beta_spend_fund SET paused=false,cohort_limit=20 RETURNING *')).rows[0];
  process.env.BETA_SPEND_EPOCH = fund.epoch;
  // OAuth suites use mocked approval; real activation remains unconditionally
  // blocked pending independent billing/witness certification and 7C review.
  spend.assertActivation = async () => {};
  // Only this disposable database contains this synthetic fixture installer.
  await db.query(`CREATE FUNCTION beta_test_spend_profile(value JSONB) RETURNS VOID LANGUAGE SQL SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
    INSERT INTO public.beta_spend_profiles(id,boundary,manifest,amount,provider,provider_ceiling,feature_ceiling,profile,evidence,expires_at,actor_id)
      VALUES(value->>'id',value->>'boundary',value->>'manifest',(value->>'amount')::bigint,'synthetic',50000000,50000000,
        value,'{"synthetic":true}',clock_timestamp()+interval '1 hour',(SELECT id FROM public.app_users ORDER BY id LIMIT 1)) ON CONFLICT DO NOTHING;
  $$`);
  await db.query('GRANT EXECUTE ON FUNCTION beta_test_spend_profile(JSONB) TO edufusion_backend_runtime');
  spend.profile = async (client,boundary) => {
    if (!spend.enabled()) return originalProfile(client,boundary);
    const value = { boundary, manifest:manifest(boundary), amount:boundary === 'oral_session' ? 100000 : 1,
      meters:{ model:10,tts:1200,stt:10 } };
    value.id = fingerprint(value);
    await client.query('SELECT beta_test_spend_profile($1::jsonb)',[JSON.stringify(value)]);
    return originalProfile(client,boundary);
  };
  let sequence = 0, head = '0'.repeat(64);
  const grants = new Map();
  witness.request = async input => {
    const grantKey=[input.command,input.reservation_id,input.call_key||''].join(':');
    if (input.sequence !== sequence || input.previous_head !== head || grants.has(grantKey)) throw Object.assign(new Error('stale independent witness'),{code:'beta_spend_witness_mismatch'});
    sequence++; const previous = head; head = fingerprint([head,input]);
    const receipt = { v:1,kid:'synthetic',command:input.command,epoch:input.epoch,sequence,previous_head:previous,head,
      profile_id:input.profile_id,bounds_verified:true,provider_controls_verified:true,
      call_id:input.call_id,call_key:input.call_key,call_kind:input.call_kind,
      reservation_id:input.reservation_id,amount:input.amount,request_digest:fingerprint(input),created:true,expires_at:new Date(Date.now()+30000).toISOString() };
    grants.set(grantKey,receipt); return receipt;
  };
  return { grants,async close() { spend.profile=originalProfile;witness.request=originalRequest;spend.assertActivation=originalActivation;
    for(const key of vars)if(saved[key]===undefined)delete process.env[key];else process.env[key]=saved[key]; },randomUUID };
}
module.exports = { installSpendFixtures };
