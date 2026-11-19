const { AsyncLocalStorage } = require('node:async_hooks');
const { randomUUID } = require('node:crypto');
const db = require('../db');
const ledger = require('./store');
const { fingerprint } = require('../lectureStudy/validation');
const { fail } = require('./lectureSource');
const { ownerKey } = require('../lib/owner');
const materialTools = require('../oralExam/material');
const { configuredKey } = require('./spend/credentials');
const scope = new AsyncLocalStorage();
const enabled = () => process.env.PRIVATE_BETA_ENABLED === 'true' && process.env.PRIVATE_BETA_AI_ENABLED === 'true'
  && process.env.PRIVATE_BETA_ORAL_ENABLED === 'true';
const profile=()=>fingerprint({version:1,model:require('../oralExam/modelProvider').oralExam.model(),
  endpoint:require('../oralExam/modelProvider').oralExam.endpoint(),tts:'eleven_flash_v2_5',stt:'scribe_v2_realtime',
  voices:[process.env.ELEVENLABS_EN_VOICE_ID,process.env.ELEVENLABS_AR_VOICE_ID],
  credential_fingerprints:[fingerprint(process.env.ORAL_EXAM_API_KEY||''),fingerprint(process.env.ELEVENLABS_API_KEY||'')],
  beta_credential_fingerprints:[fingerprint(configuredKey('BETA_ORAL_EXAM_API_KEY','ORAL_EXAM_API_KEY')||''),
    fingerprint(configuredKey('BETA_ELEVENLABS_API_KEY','ELEVENLABS_API_KEY')||'')],
  liabilities:[150000,1000,100000],ceiling:5000000});
const spendEnabled = () => enabled() && process.env.PRIVATE_BETA_ORAL_SPEND_ENABLED === 'true'
  && require('../oralExam/config').configured() && process.env.PRIVATE_BETA_ORAL_PRICING_APPROVED === 'true'
  && process.env.PRIVATE_BETA_ORAL_PRICING_PROFILE_SHA256===profile();
function trialTransportReady() {
  const credentials = require('./spend/credentials');
  credentials.key('BETA_ORAL_EXAM_API_KEY','ORAL_EXAM_API_KEY');
  credentials.key('BETA_ELEVENLABS_API_KEY','ELEVENLABS_API_KEY');
  if (!require('./spend/postgres').enabled()) require('./spend/witness').producerConfig();
}
async function bound(id, client) {
  const query = client ? client.query.bind(client) : db.readQuery;
  const row = (await query(`SELECT b.*,p.app_user_id,a.account_user_id IS NOT NULL AS account_trial
    FROM beta_oral_sessions b JOIN beta_participants p ON p.id=b.participant_id
    LEFT JOIN beta_applications a ON a.id=p.application_id AND a.account_user_id=p.app_user_id WHERE session_id=$1`, [id])).rows[0];
  if (row) return row;
  if ((await query(`SELECT 1 FROM edufusion_oral_exam_sessions s JOIN beta_participants p ON p.app_user_id=s.user_id WHERE s.id=$1`, [id])).rowCount) fail('beta_oral_binding_required');
  return null;
}
async function source(user, input) {
  if (input.kind === 'transcript') {
    const participant = await ledger.findParticipant(user);
    const value = await require('./lectureSource').material({ user, betaParticipant: participant }, input.id);
    return { source: input, title: value.title, context: materialTools.boundedContext(materialTools.chunksFromText(value.transcript)) };
  }
  if (input.kind === 'lecture') {
    const participant = await ledger.findParticipant(user);
    const value = await require('./study').preparation({ user, betaParticipant: participant }, input.id);
    if (!value.content) fail('beta_source_required');
    return { source: input, title: value.source.title, context: materialTools.boundedContext(value.content.chunks, value.content.summary) };
  }
  return materialTools.resolveMaterial(user, input); // Bounded text; no extraction/indexing/AI.
}
async function admission(id, token, paid = true, client) {
  const query = client ? client.query.bind(client) : db.readQuery;
  const b = await bound(id, client);
  if (!b) fail('beta_oral_binding_required');
  const row = (await query(`SELECT s.*,p.expires_at AS trial_end,p.revoked_at,c.work_enabled,u.is_active,u.early_access_only,u.role AS account_role,
    EXISTS(SELECT 1 FROM beta_operations o JOIN beta_operation_results r ON r.operation_id=o.id AND r.participant_id=o.participant_id
      WHERE o.id=$3 AND o.participant_id=p.id AND o.feature='oral_session' AND o.status='committed'
      AND r.http_status=200 AND r.body->>'session_id'=s.id::text) AS ledger_committed
    FROM edufusion_oral_exam_sessions s JOIN beta_participants p ON p.id=$2
    JOIN beta_campaigns c ON c.id=p.campaign_id JOIN app_users u ON u.id=p.app_user_id
    WHERE s.id=$1 AND s.user_id=u.id ${client ? 'FOR UPDATE OF p FOR SHARE OF c,s' : ''}`, [id,b.participant_id,b.operation_id])).rows[0];
  if (!row || fingerprint({ source: row.source, title: row.material_title, context: { summary: row.context.summary, chunks: row.context.chunks, total_chunks: row.context.total_chunks } }) !== b.material_hash) fail('beta_source_changed');
  if (paid) {
    await require('./operator/holds').assertUnheld(b.participant_id,client);
    if (!spendEnabled()) fail('beta_launch_pending');
    if(b.pricing_profile!==profile())fail('beta_oral_pricing_profile');
    // Recheck time after row-lock waits, using the database clock. Derive local
    // transport timeouts from that remaining interval, not the host clock offset.
    const timing=(await query(`SELECT clock_timestamp() AS server_now,
      $1::timestamptz>clock_timestamp() AND $2::timestamptz>clock_timestamp() AS live`,[row.trial_end,row.expires_at])).rows[0];
    row.server_now=timing.server_now;
    const trial = require('./earlyAccessTrial');
    const eligible = b.account_trial
      ? row.early_access_only && !row.is_active && trial.allowsBoundary('oral_session')
        && (await trial.participantFor(b.app_user_id, client))?.id === b.participant_id
      : row.is_active && !row.early_access_only;
    if (!row.ledger_committed || !eligible || row.account_role!=='learner' || row.revoked_at || !row.work_enabled || !timing.live) fail('beta_oral_expired');
    if (token && (row.lease_token !== token || !(await query('SELECT $1::timestamptz>clock_timestamp() AS live',[row.lease_until])).rows[0].live)) fail('beta_oral_fenced');
    if (row.source.kind !== 'text') {
      const req={user:{id:b.app_user_id,role:'learner'},betaParticipant:{id:b.participant_id}};
      if(row.source.kind==='transcript') {
        const value=await require('./lectureSource').material(req,row.source.id,client);
        const current={source:row.source,title:value.title,context:materialTools.boundedContext(materialTools.chunksFromText(value.transcript))};
        if(fingerprint(current)!==b.material_hash)fail('beta_source_changed');
      }else{
        const binding=(await query('SELECT * FROM beta_study_bindings WHERE id=$1 AND participant_id=$2 AND removed_at IS NULL',[row.source.id,b.participant_id])).rows[0];
        if(!binding)fail('beta_source_required');
        const value=await require('./lectureSource').material(req,'beta-'+binding.source_operation_id,client);
        if(value.sourceDigest!==binding.source_digest)fail('beta_source_changed');
        if (b.account_trial) {
          const prepared = await require('./study').preparation(req,binding.id,client);
          if (!prepared.content || fingerprint({source:row.source,title:prepared.source.title,
            context:materialTools.boundedContext(prepared.content.chunks,prepared.content.summary)})!==b.material_hash) fail('beta_source_changed');
        }
      }
    }
  }
  return { b, session: row };
}
async function create(req, input) {
  if (!enabled()) fail('beta_launch_pending');
  if(!require('../oralExam/config').configured())fail('beta_launch_pending');
  const material = await source(req.user,input.source);
  const hash = fingerprint(material);
  const { operation } = await ledger.reserve({ participantId: req.betaParticipant.id, feature: 'oral_session', key: req.get('Idempotency-Key'),
    requestHash: fingerprint([hash,input.language]), persist: async (client, operation) => {
      const existing = (await client.query('SELECT session_id FROM beta_oral_sessions WHERE participant_id=$1',[req.betaParticipant.id])).rows[0];
      if (existing) { if(existing.session_id !== operation.id) fail('beta_quota_exhausted'); return; }
      await client.query(`INSERT INTO edufusion_oral_exam_sessions(id,owner_key,user_id,request_key,source,material_title,context,language)
        VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7::jsonb,$8)`, [operation.id,ownerKey(req.user),req.user.id,req.get('Idempotency-Key'),JSON.stringify(material.source),material.title,
        JSON.stringify({...material.context,oral_policy:require('../oralExam/grading').policy(),grounding_version:2}),input.language]);
      await client.query('INSERT INTO beta_oral_sessions(participant_id,session_id,operation_id,material_hash,pricing_profile) VALUES ($1,$2,$2,$3,$4)',[req.betaParticipant.id,operation.id,hash,profile()]);
    } });
  return require('../oralExam/store').get(req.user,operation.id);
}
async function start(user,id) {
  const b = await bound(id);
  if (!b || ownerKey(user) !== 'user:' + b.app_user_id) fail('beta_operation_not_found');
  if (!spendEnabled()) fail('beta_launch_pending');
  if (b.pricing_profile !== profile()) fail('beta_oral_pricing_profile');
  const saved = await require('../oralExam/store').get(user,id);
  if(saved.status !== 'ready') return saved;
  try {
  await ledger.transition({ participantId:b.participant_id,operationId:id,action:'dispatch' });
  const receipt = {status:200,body:{session_id:id},context:{kind:'oral_session'}};
  await ledger.transition({ participantId:b.participant_id,operationId:id,action:'commit',receipt,persist:async client=>{
    const eligible = await client.query(`SELECT 1 FROM beta_participants p JOIN beta_campaigns c ON c.id=p.campaign_id
      WHERE p.id=$1 AND p.revoked_at IS NULL AND c.work_enabled AND p.expires_at>=clock_timestamp()+interval '10 minutes'`,[b.participant_id]);
    if(!eligible.rowCount || !spendEnabled()) fail('beta_oral_expired');
    const row=await client.query("UPDATE edufusion_oral_exam_sessions SET status='active',started_at=statement_timestamp(),expires_at=statement_timestamp()+interval '10 minutes' WHERE id=$1 AND status='ready'",[id]);
    if(!row.rowCount) fail('beta_oral_fenced');
  }});
  } catch(error) {
    // Another start may have committed between our ready read and dispatch,
    // or the commit reply may have been lost. Only authoritative read-back
    // of both the session and its immutable receipt can resolve that race.
    const resumed=await require('../oralExam/store').get(user,id);
    const committed=await db.readQuery(`SELECT 1 FROM beta_operations o JOIN beta_operation_results r
      ON r.operation_id=o.id AND r.participant_id=o.participant_id WHERE o.id=$1 AND o.participant_id=$2
      AND o.feature='oral_session' AND o.status='committed' AND r.http_status=200 AND r.body->>'session_id'=$1::text`,[id,b.participant_id]);
    if(resumed.started_at&&committed.rowCount)return resumed;
    throw error;
  }
  return require('../oralExam/store').get(user,id);
}
async function action(session,key,input,run,{token,persist}={}) {
  const b=await bound(session.id); if(!b)return run();
  await admission(session.id,token,false);
  const hash=fingerprint(input);
  const existing=(await db.readQuery('SELECT * FROM beta_oral_actions WHERE session_id=$1 AND action_key=$2',[session.id,key])).rows[0];
  if(existing){if(existing.request_hash!==hash)fail('beta_idempotency_conflict');if(existing.state==='done')return existing.result;fail(existing.state==='terminal'?'beta_oral_terminal':'beta_oral_uncertain');}
  const id=randomUUID();
  let admitted,replay;
  await db.transaction(async client=>{
    admitted=await admission(session.id,token,true,client);
    const duplicate=(await client.query('SELECT * FROM beta_oral_actions WHERE session_id=$1 AND action_key=$2',[session.id,key])).rows[0];
    if(duplicate){if(duplicate.request_hash!==hash)fail('beta_idempotency_conflict');if(duplicate.state==='done'){replay=duplicate;return;}fail('beta_oral_uncertain');}
    if((await client.query("SELECT 1 FROM beta_oral_actions WHERE session_id=$1 AND state<>'done'",[session.id])).rowCount)fail('beta_oral_uncertain');
    await client.query('INSERT INTO beta_oral_actions(id,session_id,action_key,request_hash) VALUES ($1,$2,$3,$4)',[id,session.id,key,hash]);
  });
  if(replay)return replay.result;
  try{
    const remaining=Math.min(+new Date(admitted.session.expires_at),+new Date(admitted.session.trial_end))-new Date(admitted.session.server_now);
    const ctx={sessionId:session.id,actionId:id,actionKey:key,actionHash:hash,callIndex:0,token,poisoned:false,deadline:Date.now()+Math.max(0,remaining)};
    const result=await scope.run(ctx,run);
    if(ctx.poisoned)fail('beta_oral_uncertain');
    const value=result===undefined?null:result;
    if(Buffer.byteLength(JSON.stringify(value))>4*1024*1024)fail('beta_invalid_provider_output');
    await db.transaction(async client=>{
      await require('./operator/holds').assertUnheld(b.participant_id,client);
      if(persist)await persist(client,value);
      const saved=await client.query("UPDATE beta_oral_actions SET state='done',result=$2::jsonb WHERE id=$1 AND state='dispatched'",[id,JSON.stringify(value)]);
      if(!saved.rowCount)fail('beta_oral_fenced');
    });return value;
  }catch(error){
    await require('./operator/holds').incident('oral_action',id,'provider_failure');
    const row=(await db.readQuery('SELECT * FROM beta_oral_actions WHERE id=$1',[id])).rows[0];
    if(row?.state==='done')return row.result;
    await db.query("UPDATE beta_oral_actions SET state='uncertain' WHERE id=$1 AND state='dispatched'",[id]);throw error;
  }
}
async function transport(kind,cost,run) {
  const ctx=scope.getStore();if(!ctx)return run();
  if(ctx.poisoned)fail('beta_oral_uncertain');
  const id=randomUUID();
  const callKey=fingerprint([ctx.actionKey,ctx.actionHash,kind,++ctx.callIndex]);
  const permit = await db.transaction(async client=>{
    const admitted = await admission(ctx.sessionId,ctx.token,true,client);
    const result=await client.query('UPDATE beta_oral_sessions SET reserved_micro_usd=reserved_micro_usd+$2 WHERE session_id=$1 AND reserved_micro_usd+$2<=ceiling_micro_usd',[ctx.sessionId,cost]);
    if(!result.rowCount)fail('beta_oral_spend_limit');
    const grant = await require('./spend').meter(client, admitted.b.participant_id, ctx.sessionId, id, kind, callKey, admitted.b.account_trial, cost);
    await client.query('INSERT INTO beta_oral_calls(id,action_id,kind,liability_micro_usd) VALUES ($1,$2,$3,$4)',[id,ctx.actionId,kind,cost]);
    return admitted.b.account_trial ? grant : null;
  });
  try{
    if (permit && permit.protocol !== 'postgresql') await require('./spend/witness').consume(permit);
    if (permit?.protocol === 'postgresql' && permit.call_id !== id) fail('beta_spend_binding');
    const result=await run();await db.query("UPDATE beta_oral_calls SET state='done' WHERE id=$1",[id]);ctx.lastCall=id;return result;
  }
  catch(error){ctx.poisoned=true;await db.query("UPDATE beta_oral_calls SET state='uncertain' WHERE id=$1",[id]);throw error;}
}
function modelBody(body,provider) {
  if(!scope.getStore())return body;
  const input=JSON.parse(body);
  if(provider.name!=='openrouter'||provider.endpoint()!=='https://openrouter.ai/api/v1/chat/completions'||input.model!=='openai/gpt-oss-120b'
      ||!Number.isInteger(input.max_tokens)||input.max_tokens<1||input.max_tokens>4096||Buffer.byteLength(body)>128000)fail('beta_oral_pricing_profile');
  input.provider={...input.provider,require_parameters:true,allow_fallbacks:false,max_price:{prompt:1,completion:1,request:0}};
  return JSON.stringify(input);
}
function current(){return scope.getStore();}
async function reportedCost(envelope) {
  const ctx = current(); if (!ctx?.lastCall || envelope?.usage?.cost == null) return;
  if (typeof envelope.id !== 'string' || envelope.id.length > 200) fail('beta_spend_report_invalid');
  const micro = require('./spend/contracts').usdToMicro(envelope.usage.cost);
  await db.query('SELECT beta_spend_provider_cost($1,$2,$3)',[ctx.lastCall,envelope.id,micro]);
}
async function invoke(session,key,input,run) {
  if(current()) {
    if(current().sessionId!==session.id)fail('beta_oral_binding_required');
    return run();
  }
  if(!session.user_id)return run();
  return action(session,key,input,run);
}
module.exports={enabled,spendEnabled,trialTransportReady,profile,bound,admission,create,start,action,transport,modelBody,current,invoke,reportedCost};
