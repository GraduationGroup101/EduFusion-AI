const {randomUUID,createHash}=require('node:crypto');
const {z}=require('zod');
const {fingerprint}=require('../../lectureStudy/validation');
const {readSessionToken}=require('../../lib/session');
const database=require('./database');
const evidence=require('./evidence');
const recovery=require('./recovery');
const {incident}=require('./holds');
const {fail}=database;
const reason=z.string().trim().min(10).max(500);
const targetKind=z.enum(['operation','study_prepare','oral_action']);
const actions=z.enum(['recover','release_no_work','terminal_paid_failure','retain_unknown']);
const enabled=()=>process.env.PRIVATE_BETA_OPERATOR_ENABLED==='true';
function writes(){
  if(!enabled()||process.env.PRIVATE_BETA_OPERATOR_WRITES_ENABLED!=='true')fail('beta_operator_disabled');
  if(process.env.PRIVATE_BETA_AI_ENABLED==='true'||process.env.PRIVATE_BETA_ORAL_SPEND_ENABLED==='true')fail('beta_operator_launch_live');
}
function auth(req){
  const token=readSessionToken(req);if(!token)fail('beta_operator_forbidden');
  return createHash('sha256').update(token).digest('hex');
}
async function read(token,type,id=null){
  const row=await database.query('primary','SELECT beta_operator_read($1,$2,$3) AS data',[token,type,id]);
  return row.rows[0].data;
}
async function detail(token,id){return (await read(token,'case',id)).value;}
async function command(token,key,body,build){
  writes();evidence.uuid.parse(key);
  const clientHash=fingerprint(body),cached=(await read(token,'command',key)).value;
  if(cached){if(cached.client_request_hash!==clientHash)fail('beta_operator_idempotency_conflict');return cached.response;}
  try{
    const input={...await build(),client_request_hash:clientHash};
    return (await database.query('primary','SELECT beta_operator_command($1,$2,$3::jsonb) AS data',[token,key,JSON.stringify(input)])).rows[0].data;
  }
  catch(error){
    // A commit reply can disappear after an atomic ledger/audit update. Resolve
    // only this authenticated command's immutable response; never repeat work.
    const saved=(await read(token,'command',key)).value;
    if(saved?.client_request_hash===clientHash)return saved.response;
    if(saved)fail('beta_operator_idempotency_conflict');throw error;
  }
}
async function initialize(req){
  if(!enabled())fail('beta_operator_disabled');
  const token=auth(req);const authority=await database.authority(token);return {token,authority};
}
function summary(value){
  const data=value.snapshot.data;
  return {case:value.case,target_version:value.snapshot.version,feature:data.operation?.feature||(data.work?'lecture_source':'oral_session'),
    operation_state:data.operation?.status||data.work?.state||data.action?.state,
    recovery_probes:(value.probes||[]).map(({id,classification,candidate_digest,created_at})=>({id,classification,candidate_digest,created_at})),
    plans:(value.plans||[]).map(({id,action,expires_at})=>({id,action,expires_at})),
    audit:value.audit||[],learning_ack_pending:Boolean(value.outbox&&!value.outbox.acknowledged_at)};
}
async function open(req){
  const {token}=await initialize(req),input=z.object({target_kind:targetKind,target_id:evidence.uuid,reason}).strict().parse(req.body);
  const result=await command(token,req.get('Idempotency-Key'),{route:'open',...input},async()=>({command:'open',id:randomUUID(),...input}));
  try{await recovery.fenceStudy(await detail(token,result.case_id));}
  catch{await incident(input.target_kind,input.target_id,'journal_inconsistent');}
  return result;
}
async function probe(req,id){
  const {token,authority}=await initialize(req),input=z.object({reason}).strict().parse(req.body);
  return command(token,req.get('Idempotency-Key'),{route:'probe',case_id:id,...input},async()=>{
    const current=await detail(token,id);let result;
    try{await recovery.fenceStudy(current);result=await recovery.candidate(current);}
    catch(error){
      const inconsistent=/conflict|binding|fence|authority/.test(error.code||'');
      const missing=/source|required|artifact|result_unavailable/.test(error.code||'');
      result={classification:inconsistent?'inconsistent':missing?'unrecoverable':'unavailable'};
      await incident(current.case.target_kind,current.case.target_id,inconsistent?'journal_inconsistent':missing?'artifact_unavailable':'provider_failure');
    }
    const candidate=result.candidate||null,candidateDigest=candidate?fingerprint(candidate):null;
    const probeId=randomUUID();
    // The challenge contains no answer, source text, credential or caller URL.
    return {command:'probe',id:probeId,case_id:id,reason:input.reason,target_version:current.snapshot.version,
      classification:result.classification,candidate,candidate_digest:candidateDigest,
      challenge:{authority,feature:current.snapshot.data.operation?.feature||(current.snapshot.data.work?'lecture_source':'oral_session'),
        case_id:id,target_kind:current.case.target_kind,target_id:current.case.target_id,
        target_version:current.snapshot.version,candidate_digest:candidateDigest}};
  });
}
async function plan(req,id){
  const {token,authority}=await initialize(req);
  const input=z.object({action:actions,probe_id:evidence.uuid.optional(),evidence:z.unknown(),reason}).strict().parse(req.body);
  return command(token,req.get('Idempotency-Key'),{route:'plan',case_id:id,...input},async()=>{
    const current=await detail(token,id),now=(await read(token,'authority')).server_now;
    const probe=(current.probes||[]).find(p=>p.id===input.probe_id);
    if(input.action==='recover'&&(!probe||probe.classification!=='recoverable'||probe.target_version!==current.snapshot.version))fail('beta_operator_no_recovery_proof');
    if(current.snapshot.data.work&&input.action!=='retain_unknown')await recovery.fenceStudy(current);
    const proof=evidence.check(input.evidence,{authority,case_id:id,target_kind:current.case.target_kind,target_id:current.case.target_id,
      feature:current.snapshot.data.operation?.feature||(current.snapshot.data.work?'lecture_source':'oral_session'),
      target_version:current.snapshot.version,action:input.action,candidate_digest:input.action==='recover'?probe.candidate_digest:null},now);
    return {command:'plan',id:randomUUID(),case_id:id,target_version:current.snapshot.version,action:input.action,
      ...(input.action==='recover'?{probe_id:input.probe_id}:{}),evidence:proof.value,evidence_digest:proof.digest,reason:input.reason};
  });
}
async function apply(req,id){
  const {token,authority}=await initialize(req);
  const input=z.object({plan_id:evidence.uuid,confirm:z.literal('RESOLVE '+id),reason}).strict().parse(req.body);
  return command(token,req.get('Idempotency-Key'),{route:'apply',case_id:id,...input},async()=>{
    const current=await detail(token,id),stored=(current.plans||[]).find(p=>p.id===input.plan_id);
    if(!stored||stored.target_version!==current.snapshot.version)fail('beta_operator_stale');
    if(current.snapshot.data.work&&stored.action!=='retain_unknown')await recovery.fenceStudy(current);
    const now=(await read(token,'authority')).server_now;
    const probe=(current.probes||[]).find(p=>p.id===stored.probe_id);
    const proof=evidence.check(stored.evidence,{authority,case_id:id,target_kind:current.case.target_kind,target_id:current.case.target_id,
      feature:current.snapshot.data.operation?.feature||(current.snapshot.data.work?'lecture_source':'oral_session'),
      target_version:current.snapshot.version,action:stored.action,candidate_digest:stored.action==='recover'?probe?.candidate_digest:null},now);
    if(stored.action==='recover'){
      const fresh=await recovery.candidate(current);
      if(fresh.classification!=='recoverable'||fingerprint(fresh.candidate)!==probe.candidate_digest)fail('beta_operator_no_recovery_proof');
    }else if(stored.action!=='retain_unknown'){
      let fresh;
      try{fresh=await recovery.candidate(current);}
      catch(error){if(!['beta_operator_lookup_unavailable','beta_artifact_unavailable'].includes(error.code))throw error;}
      if(fresh?.classification==='recoverable')fail('beta_operator_result_exists');
      if(stored.action==='terminal_paid_failure'&&current.snapshot.data.work&&!current.snapshot.data.work.started_at)fail('beta_operator_no_paid_evidence');
    }
    return {command:'apply',case_id:id,plan_id:stored.id,target_version:stored.target_version,evidence_digest:proof.digest,reason:input.reason};
  });
}
async function compensate(req,id){
  const {token}=await initialize(req);
  if(process.env.PRIVATE_BETA_OPERATOR_COMPENSATION_ENABLED!=='true')fail('beta_operator_compensation_disabled');
  const input=z.object({authorization_ref:evidence.reference,confirm:z.literal('COMPENSATE '+id),reason}).strict().parse(req.body);
  return command(token,req.get('Idempotency-Key'),{route:'compensate',case_id:id,...input},async()=>({command:'compensate',case_id:id,...input}));
}
async function acknowledge(req,id){
  const {token}=await initialize(req),input=z.object({reason}).strict().parse(req.body);
  return command(token,req.get('Idempotency-Key'),{route:'acknowledge',case_id:id,...input},async()=>{
    const current=await detail(token,id);
    if(current.case.state!=='resolved'||!current.outbox)fail('beta_operator_no_recovery_proof');
    await recovery.acknowledge(current);
    return {command:'outbox_ack',case_id:id,reason:input.reason};
  });
}
async function inspect(req,id){const {token}=await initialize(req);return summary(await detail(token,id));}
async function acknowledgeAlert(req,id,alert){
  const {token}=await initialize(req),input=z.object({reason}).strict().parse(req.body);
  return command(token,req.get('Idempotency-Key'),{route:'ack_alert',case_id:id,alert_id:alert,...input},async()=>({command:'ack_alert',case_id:id,alert_id:alert,reason:input.reason}));
}
async function list(req,type){
  const {token}=await initialize(req);const cursor=req.query.cursor==null?null:evidence.uuid.parse(req.query.cursor);
  const items=(await read(token,type,cursor)).value;
  return {items,next_cursor:items.length===100?(type==='queue'?items.at(-1).target_id:items.at(-1).id):null};
}
async function monitor(){
  if(process.env.PRIVATE_BETA_OPERATOR_MONITOR_ENABLED!=='true')return {enabled:false};
  await database.monitorAuthority();
  const result=await database.query('monitor','SELECT beta_operator_monitor() AS data');return {enabled:true,...result.rows[0].data};
}
module.exports={enabled,initialize,open,probe,plan,apply,compensate,acknowledge,acknowledgeAlert,inspect,list,monitor};
