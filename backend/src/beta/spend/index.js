const { randomUUID } = require('node:crypto');
const db = require('../../db');
const { boundaries, manifest } = require('./contracts');
const witness = require('./witness');
const postgres = require('./postgres');
const fail = code => { throw Object.assign(new Error(code), { code }); };
const enabled = () => process.env.PRIVATE_BETA_SPEND_ENABLED === 'true';
async function prepare(input) {
  return db.transaction(async client => {
    // Match quota dispatch's participant -> campaign -> fund order. Inserting
    // the reservation takes participant/campaign FK locks too; taking the fund
    // first can deadlock a concurrent dispatch holding the participant row.
    const owner=await client.query(`SELECT p.id FROM beta_participants p JOIN beta_campaigns c ON c.id=p.campaign_id
      WHERE p.id=$1 FOR UPDATE OF p FOR SHARE OF c`,[input.participantId]);
    if(!owner.rows[0])fail('beta_spend_binding');
    const pricing = await module.exports.profile(client,input.boundary || boundaries[input.feature]);
    const fund = (await client.query('SELECT epoch FROM beta_spend_fund WHERE id')).rows[0];
    if (process.env.BETA_SPEND_EPOCH !== fund.epoch) fail('beta_spend_restore_hold');
    return (await client.query('SELECT beta_spend_reserve($1,$2,$3,$4,$5,$6) AS data',
      [input.participantId,input.kind || 'operation',input.operationId,input.boundary || boundaries[input.feature],pricing.id,randomUUID()])).rows[0].data;
  });
}
async function profile(client, boundary) {
  if (!enabled()) fail('beta_spend_disabled');
  if(require('./pilot').enabled() && boundary!=='general_chat')fail('beta_launch_pending');
  const result = await client.query(`SELECT * FROM beta_spend_profiles WHERE boundary=$1 AND manifest=$2
    AND expires_at>clock_timestamp() ORDER BY created_at DESC,id DESC LIMIT 1`, [boundary, manifest(boundary)]);
  if (!result.rows[0]) fail('beta_spend_pricing');
  const p=result.rows[0];
  if(boundary==='general_chat' && !postgres.enabled() && (require('./pilot').enabled() || require('../earlyAccessTrial').configured())) {
    const expected=require('./chatbotProfile');
    const {fingerprint}=require('../../lectureStudy/validation');
    if(Number(p.amount)!==expected.amount || !p.profile?.chatbot
      || fingerprint(p.profile.chatbot)!==fingerprint(expected.transport))fail('beta_spend_pricing');
  }
  if ((boundary==='oral_session' || boundary?.startsWith('study_')) && require('../earlyAccessTrial').allowsBoundary(boundary)
    && (!/^[a-f0-9]{40}$/.test(process.env.EDUFUSION_SOURCE_REVISION || '')
      || p.profile?.producer_revision!==process.env.EDUFUSION_SOURCE_REVISION)) fail('beta_spend_pricing');
  return p;
}
async function admit(client, { participantId, operationId, feature, boundary = boundaries[feature], kind = 'operation' }) {
  const pricing = await module.exports.profile(client, boundary);
  if (postgres.enabled() && (await trialAdmission(client, participantId, boundary)).admission) {
    // Study preparation already reserves its cost before claiming the job.
    const { rows } = await client.query('SELECT id FROM beta_spend_reservations WHERE target_kind=$1 AND target_id=$2',
      [kind, operationId]);
    return postgres.admit(client, participantId, kind, operationId, boundary, pricing.id, rows[0]?.id || randomUUID());
  }
  const fund = (await client.query('SELECT beta_spend_runtime_fund() AS data')).rows[0].data;
  if(fund.paused)fail('beta_spend_paused');
  if (process.env.BETA_SPEND_EPOCH !== fund.epoch) fail('beta_spend_restore_hold');
  const r = (await client.query('SELECT beta_spend_reserve($1,$2,$3,$4,$5,$6) AS data',
    [participantId, kind, operationId, boundary, pricing.id, randomUUID()])).rows[0].data;
  // A committed grant or lost acknowledgement is never a second dispatch permit.
  if (r.state === 'dispatched' && kind === 'study') return r.id;
  if (r.state !== 'reserved') fail('beta_spend_already_admitted');
  const receipt = await witness.grant({ v: 1, command: 'reserve', epoch: fund.epoch,
    sequence: Number(fund.witness_sequence), previous_head: fund.witness_head, reservation_id: r.id,
    target_kind: kind, target_id: operationId, participant_id: participantId, campaign_id: r.campaign_id,
    boundary, profile_id: pricing.id, manifest: pricing.manifest, amount: Number(r.amount),
    pricing: pricing.profile, approval_evidence_digest: require('../../lectureStudy/validation').fingerprint(pricing.evidence),
    pilot_ceiling: Number(fund.ceiling), participant_ceiling: Number(fund.participant_ceiling), cohort_limit: fund.cohort_limit,
    ...(await trialAdmission(client, participantId, boundary)) });
  const changed = (await client.query('SELECT beta_spend_dispatch($1,$2,$3,$4::jsonb) AS changed',
    [r.id, fund.witness_sequence, fund.witness_head, JSON.stringify(receipt)])).rows[0].changed;
  if (!changed) fail('beta_spend_already_admitted');
  return r.id;
}
async function assertLive(participantId, targetId, client) {
  if (!enabled()) fail('beta_spend_disabled');
  const query = client ? client.query.bind(client) : db.readQuery;
  if(require('./pilot').enabled() && !(await query("SELECT 1 FROM beta_spend_reservations WHERE participant_id=$1 AND target_id=$2 AND boundary='general_chat'",[participantId,targetId])).rowCount)fail('beta_launch_pending');
  const row = (await query(`SELECT r.id FROM beta_spend_reservations r JOIN beta_spend_profiles p ON p.id=r.profile_id
    CROSS JOIN beta_spend_fund f WHERE r.participant_id=$1 AND r.target_id=$2 AND r.state='dispatched'
    AND NOT f.paused AND f.epoch=$3::uuid AND p.expires_at>clock_timestamp() AND p.manifest=$4`,
  [participantId, targetId, process.env.BETA_SPEND_EPOCH || '00000000-0000-0000-0000-000000000000',
    manifest((await query('SELECT boundary FROM beta_spend_reservations WHERE participant_id=$1 AND target_id=$2', [participantId, targetId])).rows[0]?.boundary)])).rows[0];
  if (!row) fail('beta_spend_required');
  return row.id;
}
async function observe(targetId, state, client) {
  const query = client ? client.query.bind(client) : db.query;
  await query('SELECT beta_spend_observe($1,$2)', [targetId, state]);
}
async function take(participantId,targetId,{key='dispatch',kind='dispatch',callId=randomUUID(),context={},producerPermit=false,liability=0}={},client) {
  const run = async c => {
    if (postgres.enabled()) {
      const { rows: [row] } = await c.query('SELECT boundary FROM beta_spend_reservations WHERE participant_id=$1 AND target_id=$2',
        [participantId,targetId]);
      if (row && (await trialAdmission(c, participantId, row.boundary)).admission) {
        if (kind==='dispatch' && !producerPermit) fail('beta_spend_binding');
        return postgres.take(c, participantId, targetId, manifest(row.boundary), { callId, key, kind, liability, context });
      }
    }
    const fund=(await c.query('SELECT beta_spend_runtime_fund() AS data')).rows[0].data;
    const id=await assertLive(participantId,targetId,c);
    const parent=(await c.query('SELECT r.*,p.profile FROM beta_spend_reservations r JOIN beta_spend_profiles p ON p.id=r.profile_id WHERE r.id=$1',[id])).rows[0];
    if(typeof key!=='string'||key.length<1||key.length>100||!['dispatch','inference','model','tts','stt'].includes(kind)
      || kind==='inference' && (!parent.boundary.startsWith('study_') || !/^inference:[1-9][0-9]{0,2}$/.test(key))
      || ['model','tts','stt'].includes(kind) && parent.boundary!=='oral_session'
      || kind==='dispatch' && (key!=='dispatch'||parent.boundary==='oral_session'||parent.boundary.startsWith('study_')))fail('beta_spend_binding');
    if((await c.query('SELECT 1 FROM beta_spend_dispatches WHERE reservation_id=$1 AND call_key=$2',[id,key])).rowCount)fail('beta_spend_already_admitted');
    const amount=['model','tts','stt'].includes(kind)?parent.profile.meters?.[kind]:0;
    if(!Number.isSafeInteger(amount)||amount<liability)fail('beta_spend_pricing');
    const used=Number((await c.query("SELECT COALESCE(sum(amount),0) AS n FROM beta_spend_dispatches WHERE reservation_id=$1 AND kind IN ('model','tts','stt')",[id])).rows[0].n);
    if(used+amount>Number(parent.amount))fail('beta_spend_session_limit');
    const admission = await trialAdmission(c, participantId, parent.boundary);
    if (admission.admission && (parent.boundary==='oral_session' || parent.boundary.startsWith('study_'))
      && (!/^[a-f0-9]{40}$/.test(process.env.EDUFUSION_SOURCE_REVISION || '')
        || parent.profile.producer_revision!==process.env.EDUFUSION_SOURCE_REVISION)) fail('beta_spend_pricing');
    const receipt=await witness.grant({v:1,command:'spend',epoch:fund.epoch,sequence:Number(fund.witness_sequence),previous_head:fund.witness_head,
      reservation_id:id,call_id:callId,call_key:key,call_kind:kind,amount,target_id:targetId,profile_id:parent.profile_id,context,
      ...admission});
    await c.query('SELECT beta_spend_child($1,$2,$3,$4,$5,$6::jsonb)',[id,callId,key,kind,amount,JSON.stringify(receipt)]);
    if (producerPermit) {
      if (!receipt.envelope || (parent.boundary!=='general_chat'
        && (receipt.boundary!==parent.boundary || receipt.profile_id!==parent.profile_id
          || receipt.producer_revision!==parent.profile.producer_revision)))fail('beta_spend_witness_mismatch');
      return receipt.envelope;
    }
    return callId;
  };
  return client?run(client):db.transaction(run);
}
async function trialAdmission(client, participantId, boundary) {
  const row = (await client.query(`SELECT 1 FROM beta_participants p JOIN beta_applications a ON a.id=p.application_id
    WHERE p.id=$1 AND a.account_user_id=p.app_user_id`, [participantId])).rows[0];
  if (!row) return {};
  if (!require('../earlyAccessTrial').allowsBoundary(boundary)) fail('beta_spend_disabled');
  return { admission: 'account_trial' };
}
async function meter(client, participantId, sessionId, callId, kind, key=callId, producerPermit=false, liability=0) {
  const permit = await take(participantId,sessionId,{key,kind,callId,producerPermit,liability:producerPermit?liability:0},client);
  await client.query('SELECT beta_spend_meter($1,$2,$3)', [sessionId, callId, kind]);
  return permit;
}
async function assertActivation(client,campaignId) {
  return require('./activation').assertActivation(client,campaignId);
}
module.exports = { enabled, profile, prepare, admit, assertLive, take, observe, meter, assertActivation };
