import api,{getSessionUser,getSessionRevision,isSessionRevisionCurrent,subscribeSessionIdentity} from './api';
import {claimIntent,updateIntent,readIntent,newIntent,localIntents,fingerprint,journalError} from './betaJournal';
export const betaScope=()=>{
  const user=getSessionUser();
  if(!user?.beta_participant_id)throw journalError('beta_identity_changed');
  return user.role+':'+user.id+':'+user.beta_participant_id;
};
const capture=()=>({scope:betaScope(),revision:getSessionRevision(),participant:getSessionUser().beta_participant_id});
const unchanged=identity=>{if(!isSessionRevisionCurrent(identity.revision)||betaScope()!==identity.scope)throw journalError('beta_identity_changed');};
const options=(identity,config={})=>({...config,baseURL:'/api',sessionRevision:identity.revision,headers:{...config.headers,'X-Beta-Participant':identity.participant}});
// Guard both branches of every asynchronous boundary, including errors that
// might otherwise authorize a retry or change durable journal state.
const current=async(identity,work)=>{
  unchanged(identity);
  try{const value=await work();unchanged(identity);return value;}
  catch(error){unchanged(identity);throw error;}
};
const guard=identity=>({assert:()=>unchanged(identity),subscribe:subscribeSessionIdentity});
const get=(identity,path,config)=>current(identity,()=>api.get(path,options(identity,config)));
const post=(identity,path,body,config)=>current(identity,()=>api.post(path,body,options(identity,config)));
export const betaGet=async(path,config={})=>{
  const identity=capture(),response=await get(identity,path,config);unchanged(identity);return response;
};
async function recoverCurrent(identity,record) {
  if(record.scope!==identity.scope)throw journalError('beta_identity_changed');
  const {data}=await get(identity,'/beta/client/requests/'+encodeURIComponent(record.key),{params:{kind:record.slot}});
  await current(identity,()=>updateIntent(identity.scope,record.slot,record.key,{state:data.operation.status,operation_id:data.operation.id},guard(identity)));
  unchanged(identity);
  return data.operation;
}
export async function recover(record) {const identity=capture(),operation=await recoverCurrent(identity,record);unchanged(identity);return operation;}
export async function betaWrite(slot,path,body,{timeout=180000,resume=false,headers={}}={}) {
  const identity=capture(),hash=await current(identity,()=>fingerprint({path,body}));
  const previous=resume?await current(identity,()=>readIntent(identity.scope,slot,guard(identity))):null;
  if(resume&&(!previous||previous.fingerprint!==hash))throw journalError('beta_recovery_required');
  const {record,created}=await current(identity,()=>claimIntent(identity.scope,slot,hash,previous?.key,guard(identity)));
  if(!created) {
    let operation;try{operation=await recoverCurrent(identity,record);}catch(error){
      unchanged(identity);
      if(error.code==='beta_identity_changed')throw error;
      // Only an explicit retry with the identical request can reuse this key.
      if(!resume||record.fingerprint!==hash||error.response?.status!==404)throw journalError('beta_recovery_required');
    }
    if(operation){if(operation.status!=='completed')throw journalError('beta_recovery_required');const saved=await get(identity,'/beta/operations/'+encodeURIComponent(operation.id));unchanged(identity);return saved;}
  }
  try {
    // Persist first, then verify this is still the authenticated account.
    const response=await post(identity,path,body,{timeout,headers:{...headers,'Idempotency-Key':record.key}});
    const operationId=response.data?.operation_id||response.data?.session?.id||response.data?.quiz?.id||response.data?.job?.id;
    await current(identity,()=>updateIntent(identity.scope,slot,record.key,{state:response.status===202?'pending':'completed',...(operationId?{operation_id:operationId}:{})},guard(identity)));
    // Resolve the authoritative ID even for synchronous QG/chat/ingestion.
    try{await recoverCurrent(identity,{...record,...(operationId?{operation_id:operationId}:{})});}catch{unchanged(identity);/* GET failure never authorizes another POST. */}
    unchanged(identity);
    window.dispatchEvent(new Event('edufusion-beta-updated'));
    unchanged(identity);
    return response;
  }catch(error){
    unchanged(identity);
    const rawCode=error.response?.data?.code;const code=/^beta_[a-z_]+$/.test(rawCode||'')?rawCode:'beta_outcome_unknown';
    await current(identity,()=>updateIntent(identity.scope,slot,record.key,{state:'uncertain',error_code:code},guard(identity)));
    try{await recoverCurrent(identity,record);}catch{unchanged(identity);/* Retain the same key when no owned outcome is confirmed. */}
    unchanged(identity);
    window.dispatchEvent(new Event('edufusion-beta-updated'));unchanged(identity);throw error;
  }
}
export const journal = {
  list:async()=>{const identity=capture();return current(identity,()=>localIntents(identity.scope,guard(identity)));},
  read:async slot=>{const identity=capture();return current(identity,()=>readIntent(identity.scope,slot,guard(identity)));},
  new:async slot=>{const identity=capture();return current(identity,()=>newIntent(identity.scope,slot,guard(identity)));},
};
export const betaRead = {
  me:()=>betaGet('/beta/me'),operations:cursor=>betaGet('/beta/client/operations',{params:cursor?{cursor}:{}}),
  result:id=>betaGet('/beta/operations/'+encodeURIComponent(id)),
  documents:()=>betaGet('/chatbot/documents'),history:id=>betaGet('/chatbot/history/'+encodeURIComponent(id)),
  lectures:()=>betaGet('/lecture-scribe/jobs'),lecture:id=>betaGet('/lecture-scribe/jobs/'+encodeURIComponent(id)),
  transcript:(id,kind='cleaned')=>betaGet('/lecture-scribe/jobs/'+encodeURIComponent(id)+'/transcript',{params:{kind},responseType:'text'}),
  visual:()=>betaGet('/lecture-scribe/visual/requests'),
  lectureHistory:id=>betaGet('/lecture-scribe/jobs/'+encodeURIComponent(id)+'/chat'),quizzes:id=>betaGet('/lecture-scribe/jobs/'+encodeURIComponent(id)+'/quizzes'),
  study:()=>betaGet('/lecture-study/lectures'),studyLecture:id=>betaGet('/lecture-study/lectures/'+encodeURIComponent(id)),studyMessages:id=>betaGet('/lecture-study/lectures/'+encodeURIComponent(id)+'/messages'),
  studyQuizzes:id=>betaGet('/lecture-study/lectures/'+encodeURIComponent(id)+'/quizzes'),studyQuiz:id=>betaGet('/lecture-study/quizzes/'+encodeURIComponent(id)),
  studyAttempts:id=>betaGet('/lecture-study/lectures/'+encodeURIComponent(id)+'/attempts'),
  oralMaterials:()=>betaGet('/oral-exam/materials'),
  oralSessions:()=>betaGet('/oral-exam/sessions'),oral:id=>betaGet('/oral-exam/sessions/'+encodeURIComponent(id)),
};
export function clearBetaChat(id) {
  const identity=capture();
  return current(identity,()=>api.delete('/chatbot/history/'+encodeURIComponent(id),options(identity)));
}
export function deleteBetaDocument(id) {
  const identity=capture();
  return current(identity,()=>api.delete('/chatbot/documents/'+encodeURIComponent(id),options(identity)));
}
// These resume/close/read actions cannot create another Oral session. The
// server retains the original deadline and paid-action fences on every call.
async function oralControl(id,action) {
  const identity=capture(),response=await post(identity,'/oral-exam/sessions/'+encodeURIComponent(id)+'/'+action,{});
  unchanged(identity);return response;
}
export const betaOral = {
  start:id=>oralControl(id,'start'),
  end:id=>oralControl(id,'end'),
  feedback:id=>oralControl(id,'evaluation'),
};
export async function betaAttempt(quizId,answers) {
  const identity=capture(),slot='study_attempt:'+quizId,hash=await current(identity,()=>fingerprint(answers));
  const {record}=await current(identity,()=>claimIntent(identity.scope,slot,hash,null,guard(identity)));
  if(record.fingerprint!==hash)throw journalError('beta_recovery_required');
  const response=await post(identity,'/lecture-study/quizzes/'+encodeURIComponent(quizId)+'/attempts',{answers},{headers:{'Idempotency-Key':record.key}});
  await current(identity,()=>updateIntent(identity.scope,slot,record.key,{state:'completed'},guard(identity)));unchanged(identity);return response;
}
