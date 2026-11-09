import api,{getSessionUser} from './api';
import {claimIntent,updateIntent,readIntent,newIntent,localIntents,fingerprint,journalError} from './betaJournal';
export const betaScope=()=>{
  const user=getSessionUser();
  if(!user?.beta_participant_id)throw journalError('beta_identity_changed');
  return user.role+':'+user.id+':'+user.beta_participant_id;
};
const options=()=>({baseURL:'/api',headers:{'X-Beta-Participant':getSessionUser()?.beta_participant_id}});
const unchanged=scope=>{if(betaScope()!==scope)throw journalError('beta_identity_changed');};
export const betaGet=async(path,config={})=>{
  const scope=betaScope();
  const response=await api.get(path,{...config,...options(),headers:{...config.headers,...options().headers}});
  unchanged(scope);return response;
};
export async function recover(record) {
  const scope=betaScope();if(record.scope!==scope)throw journalError('beta_identity_changed');
  const {data}=await betaGet('/beta/client/requests/'+encodeURIComponent(record.key),{params:{kind:record.slot}});unchanged(scope);
  await updateIntent(scope,record.slot,record.key,{state:data.operation.status,operation_id:data.operation.id});
  return data.operation;
}
export async function betaWrite(slot,path,body,{timeout=180000,resume=false,headers={}}={}) {
  const scope=betaScope(),hash=await fingerprint({path,body});unchanged(scope);
  const previous=resume?await readIntent(scope,slot):null;
  if(resume&&(!previous||previous.fingerprint!==hash))throw journalError('beta_recovery_required');
  const {record,created}=await claimIntent(scope,slot,hash,previous?.key);unchanged(scope);
  if(!created) {
    let operation;try{operation=await recover(record);}catch(error){
      if(error.code==='beta_identity_changed')throw error;
      // Only an explicit retry with the identical request can reuse this key.
      if(!resume||record.fingerprint!==hash||error.response?.status!==404)throw journalError('beta_recovery_required');
    }
    if(operation){if(operation.status!=='completed')throw journalError('beta_recovery_required');return betaGet('/beta/operations/'+encodeURIComponent(operation.id));}
  }
  try {
    // Persist first, then verify this is still the authenticated account.
    unchanged(scope);
    const response=await api.post(path,body,{...options(),timeout,headers:{...headers,...options().headers,'Idempotency-Key':record.key}});unchanged(scope);
    const operationId=response.data?.operation_id||response.data?.session?.id||response.data?.quiz?.id||response.data?.job?.id;
    await updateIntent(scope,slot,record.key,{state:response.status===202?'pending':'completed',...(operationId?{operation_id:operationId}:{})});
    // Resolve the authoritative ID even for synchronous QG/chat/ingestion.
    try{await recover({...record,...(operationId?{operation_id:operationId}:{})});}catch{/* GET failure never authorizes another POST. */}
    unchanged(scope);
    window.dispatchEvent(new Event('edufusion-beta-updated'));
    return response;
  }catch(error){
    unchanged(scope);
    const rawCode=error.response?.data?.code;const code=/^beta_[a-z_]+$/.test(rawCode||'')?rawCode:'beta_outcome_unknown';
    await updateIntent(scope,slot,record.key,{state:'uncertain',error_code:code});
    try{await recover(record);}catch{/* Retain the same key when no owned outcome is confirmed. */}
    window.dispatchEvent(new Event('edufusion-beta-updated'));throw error;
  }
}
export const journal = {list:()=>localIntents(betaScope()),read:slot=>readIntent(betaScope(),slot),new:slot=>newIntent(betaScope(),slot)};
export const betaRead = {
  me:()=>betaGet('/beta/me'),operations:cursor=>betaGet('/beta/client/operations',{params:cursor?{cursor}:{}}),
  result:id=>betaGet('/beta/operations/'+encodeURIComponent(id)),
  documents:()=>betaGet('/chatbot/documents'),history:id=>betaGet('/chatbot/history/'+encodeURIComponent(id)),
  lectures:()=>betaGet('/lecture-scribe/jobs'),lecture:id=>betaGet('/lecture-scribe/jobs/'+encodeURIComponent(id)),
  transcript:id=>betaGet('/lecture-scribe/jobs/'+encodeURIComponent(id)+'/transcript',{params:{kind:'cleaned'},responseType:'text'}),
  visual:()=>betaGet('/lecture-scribe/visual/requests'),
  lectureHistory:id=>betaGet('/lecture-scribe/jobs/'+encodeURIComponent(id)+'/chat'),quizzes:id=>betaGet('/lecture-scribe/jobs/'+encodeURIComponent(id)+'/quizzes'),
  study:()=>betaGet('/lecture-study/lectures'),studyLecture:id=>betaGet('/lecture-study/lectures/'+encodeURIComponent(id)),studyMessages:id=>betaGet('/lecture-study/lectures/'+encodeURIComponent(id)+'/messages'),
  studyQuizzes:id=>betaGet('/lecture-study/lectures/'+encodeURIComponent(id)+'/quizzes'),studyQuiz:id=>betaGet('/lecture-study/quizzes/'+encodeURIComponent(id)),
  studyAttempts:id=>betaGet('/lecture-study/lectures/'+encodeURIComponent(id)+'/attempts'),
  oralSessions:()=>betaGet('/oral-exam/sessions'),oral:id=>betaGet('/oral-exam/sessions/'+encodeURIComponent(id)),
};
// These resume/close/read actions cannot create another Oral session. The
// server retains the original deadline and paid-action fences on every call.
export const betaOral = {
  start:id=>api.post('/oral-exam/sessions/'+encodeURIComponent(id)+'/start',{},options()),
  end:id=>api.post('/oral-exam/sessions/'+encodeURIComponent(id)+'/end',{},options()),
  feedback:id=>api.post('/oral-exam/sessions/'+encodeURIComponent(id)+'/evaluation',{},options()),
};
export async function betaAttempt(quizId,answers) {
  const scope=betaScope(),slot='study_attempt:'+quizId,hash=await fingerprint(answers);
  const {record}=await claimIntent(scope,slot,hash);unchanged(scope);
  if(record.fingerprint!==hash)throw journalError('beta_recovery_required');
  const response=await api.post('/lecture-study/quizzes/'+encodeURIComponent(quizId)+'/attempts',{answers},{...options(),headers:{...options().headers,'Idempotency-Key':record.key}});
  unchanged(scope);await updateIntent(scope,slot,record.key,{state:'completed'});return response;
}
