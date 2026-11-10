const db=require('../../db');
const {fingerprint}=require('../../lectureStudy/validation');
const video=require('../video');
const {policy}=require('../policy');
const remote=require('./database');
const {fail}=remote;
const retained=()=>({mode:'retained'});
async function verifiedVideo(req,op){
  let value;try{value=await video.lookup(req,op);}catch{fail('beta_operator_lookup_unavailable');}
  if(value.protocol!==1||value.operation_id!==op.id||value.feature!==op.feature||value.video_id!==op.video_id
    ||!Number.isFinite(value.duration_seconds)||value.duration_seconds<=0||value.duration_seconds>policy[op.feature].maxSeconds)fail('beta_operator_provider_binding');
  return value;
}
async function reqFor(data){
  const user=(await db.readQuery('SELECT id,role,is_active FROM app_users WHERE id=$1',[data.participant.app_user_id])).rows[0];
  if(!user)fail('beta_operator_ownership_conflict');
  return {user,betaParticipant:data.participant};
}
async function learning(work){
  await remote.learningAuthority();
  const result=await remote.query('learning','SELECT beta_operator_study_read($1) AS data',[work.id]);
  const value=result.rows[0]?.data;
  if(!value)fail('beta_operator_learning_unavailable');
  if(value.publication&&fingerprint(value.publication.result)!==value.publication.digest)fail('beta_study_binding_conflict');
  return value;
}
async function studyContext(data){
  const work=data.work,req=await reqFor(data),study=require('../study');
  const {binding,source}=await study.binding(req,work.binding_id,null,true);
  const lecture=study.sourceContext(binding,source);
  const expected=require('../studyLearning').manifest(work,binding,lecture,req.user);
  const local=await learning(work);
  if(local.job&&(local.job.manifest_digest!==fingerprint(expected)||fingerprint(local.job.manifest)!==fingerprint(expected)))fail('beta_study_binding_conflict');
  let chunks=[];
  if(work.kind!=='prepare'){
    const prepared=(await db.readQuery("SELECT * FROM beta_study_work WHERE binding_id=$1 AND kind='prepare' AND state='published'",[binding.id])).rows[0];
    if(!prepared)fail('beta_study_not_ready');
    const prior=await learning(prepared);
    if(!prior.publication||prior.publication.token!==prepared.token||prior.publication.digest!==prepared.result_digest)fail('beta_study_binding_conflict');
    chunks=prior.publication.result.chunks;lecture.sections=prior.publication.result.sections;
  }
  return {local,manifest_digest:fingerprint(expected),input:{lecture,chunks,payload:work.payload,kind:work.kind}};
}
async function fenceStudy(detail){
  const data=detail.snapshot.data;if(!data.work)return;
  const local=await learning(data.work);
  if(local.job&&(local.job.manifest.id!==data.work.id||local.job.manifest.participant_id!==data.participant.id
    ||local.job.manifest.binding_id!==data.work.binding_id||fingerprint(local.job.manifest)!==local.job.manifest_digest))fail('beta_study_binding_conflict');
  const hash=local.job?.manifest_digest||fingerprint([data.work.id,data.participant.id,data.work.binding_id,'absent']);
  await remote.query('learning','SELECT beta_operator_study_fence($1,$2,$3)',[data.work.id,detail.case.id,hash]);
}
async function candidate(detail){
  const data=detail.snapshot.data,req=await reqFor(data),op=data.operation;
  if(data.work){
    const {local,input}=await studyContext(data),work=data.work,publication=local.publication;
    if(!local.fence||local.fence.case_id!==detail.case.id)fail('beta_operator_learning_fence_required');
    if(!publication)return {classification:'unrecoverable'};
    if(publication.token!==work.token||!work.started_at)fail('beta_study_binding_conflict');
    let result;
    try{result=require('../studyWorker').validated(work,publication.result,input);}
    catch(error){if(error.statusCode===400||error.code==='beta_invalid_provider_output')return {classification:'unrecoverable'};throw error;}
    if(fingerprint(result)!==publication.digest)fail('beta_study_binding_conflict');
    if(work.state==='published')return {classification:'recoverable',candidate:retained()};
    const stamp=new Date(work.created_at).toISOString();
    const receipt={status:200,body:{job:{id:work.id,lecture_id:work.binding_id,kind:work.kind,status:'completed',stage:'completed',
      result:work.kind==='prepare'?{lecture_id:work.binding_id}:work.kind==='quiz'?{quiz_id:work.id}:result,error:null,created_at:stamp,updated_at:stamp}},
      context:{kind:'study',lecture_id:work.binding_id,result_digest:publication.digest}};
    return {classification:'recoverable',candidate:{mode:'study',receipt,result_digest:publication.digest}};
  }
  if(data.action){
    // Only the confirmed action is recoverable; a transport's done marker alone
    // cannot reconstruct an answer, transcript, audio or final feedback.
    if(data.action.state!=='done')return {classification:'unsupported'};
    const result=data.action.result,body={kind:'oral_recovered_result',session_id:data.oral.session_id,action_id:data.action.id};
    if(data.action.action_key.startsWith('stt:')&&typeof result==='string')body.transcript=result;
    else if(result&&typeof result==='object'){
      if(typeof result.next?.question==='string')body.question={question:result.next.question,concept:result.next.concept};
      if(result.assessment)body.feedback={feedback:result.assessment.feedback,strengths:result.assessment.strengths,improvements:result.assessment.improvements};
      if(data.action.action_key==='evaluation')body.evaluation_status=result.status;
    }
    // Speech-only actions are already replayable through the original session;
    // never expose raw rubrics, provider bodies or internal model decisions.
    if(Object.keys(body).length===3)return {classification:'unsupported'};
    return {classification:'recoverable',candidate:{mode:'oral_archive',body}};
  }
  if(op.status==='committed'&&data.receipt){
    if(data.receipt.http_status>=400)return {classification:'unrecoverable'};
    if(require('../chatbot').features.includes(op.feature)){
      if(process.env.PRIVATE_BETA_OPERATOR_PROVIDER_LOOKUP_ENABLED!=='true')return {classification:'unsupported'};
      await require('../chatbot').authorizeRecovery(req,data.receipt);
    }
    else if(require('../lectureTools').features.includes(op.feature))await require('../lectureTools').readResult(req,op.id);
    else if(op.feature==='oral_session')await require('../../oralExam/store').get(req.user,op.id);
    else if(op.feature==='lecture_source')await require('../lectureSource').material(req,'beta-'+op.id);
    else if(op.feature==='visual_source'){
      if(process.env.PRIVATE_BETA_OPERATOR_PROVIDER_LOOKUP_ENABLED!=='true')return {classification:'unsupported'};
      const value=await verifiedVideo(req,op);
      if(value.status!=='done'||!value.job||!['completed','done'].includes(value.job.status))return {classification:'unavailable'};
      if(value.job.id!==op.id.replaceAll('-','')||value.job.video_id!==op.video_id)fail('beta_operator_provider_binding');
    }
    return {classification:'recoverable',candidate:retained()};
  }
  if(!video.features.includes(op.feature))return {classification:'unsupported'};
  if(process.env.PRIVATE_BETA_OPERATOR_PROVIDER_LOOKUP_ENABLED!=='true')return {classification:'unsupported'};
  const value=await verifiedVideo(req,op);
  if(value.status!=='done')return {classification:value.status==='failed'?'unrecoverable':'unavailable'};
  if(!value.job||value.job.video_id!==op.video_id)fail('beta_operator_provider_binding');
  let body,content;
  if(op.feature==='lecture_source'){
    if(value.job.job_id!=='beta-'+op.id||value.job.status!=='completed'||!['formatted','fast'].includes(value.job.mode))fail('beta_operator_provider_binding');
    const transcripts={};for(const kind of ['raw','cleaned'])transcripts[kind]=await video.transcript(req,op,kind);
    body={job_id:'beta-'+op.id,status:'completed',stage:'completed',progress_percent:100,video_id:op.video_id,
      youtube_url:'https://www.youtube.com/watch?v='+op.video_id,language:op.source_options.language,mode:value.job.mode,
      result:{has_raw:true,has_cleaned:true},operation_id:op.id};
    content={transcripts,job:{...body,request:{youtube_url:body.youtube_url,language:body.language,clean:op.source_options.clean}},
      title:String(value.job.title||'').slice(0,200),mode_name:value.job.mode};
  }else{
    if(value.job.id!==op.id.replaceAll('-',''))fail('beta_operator_provider_binding');
    body={id:op.id.replaceAll('-',''),video_id:op.video_id,status:'done',job:{id:value.job.id,video_id:op.video_id,status:value.job.status},operation_id:op.id};
  }
  if(!['dispatched','reconciling'].includes(op.status))return {classification:'inconsistent'};
  return {classification:'recoverable',candidate:{mode:'video',...content,receipt:{status:200,body,context:{kind:'video',video_id:op.video_id,feature:op.feature}}}};
}
async function acknowledge(detail){
  const outbox=detail.outbox;if(!outbox||outbox.acknowledged_at)return;
  const local=await learning(detail.snapshot.data.work);
  if(local.publication?.token!==outbox.token||local.publication?.digest!==outbox.result_digest)fail('beta_study_binding_conflict');
  await remote.query('learning','SELECT beta_operator_study_ack($1,$2,$3,$4)',[outbox.work_id,detail.case.id,outbox.token,outbox.result_digest]);
}
module.exports={candidate,fenceStudy,acknowledge,studyContext};
