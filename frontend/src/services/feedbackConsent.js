import api,{getSessionRevision,subscribeSessionIdentity} from './api';
import {betaGet,betaScope} from './betaClient';
import {claimIntent,readIntent,updateIntent,fingerprint,journalError} from './betaJournal';
const base='/beta/feedback/consent';
const capture=()=>({scope:'feedback-consent-v2|'+betaScope(),revision:getSessionRevision(),participant:betaScope().split(':').at(-1)});
const assert=id=>{if(id.revision!==getSessionRevision()||id.scope!=='feedback-consent-v2|'+betaScope())throw journalError('beta_identity_changed');};
const guard=id=>({assert:()=>assert(id),subscribe:subscribeSessionIdentity});
const current=async(id,work)=>{assert(id);try{const r=await work();assert(id);return r;}catch(error){assert(id);throw error;}};
const get=(id,path)=>current(id,()=>betaGet(path,{sessionRevision:id.revision})).then(r=>r.data);
const post=(id,path,body,key)=>current(id,()=>api.post(path,body,{baseURL:'/api',sessionRevision:id.revision,headers:{'X-Beta-Participant':id.participant,...(key?{'Idempotency-Key':key}:{})}})).then(r=>r.data);
export const consentStatus=()=>get(capture(),base+'/status');
export const consentOffer=()=>post(capture(),base+'/offer',{});
async function recover(id,slot,record){
 const r=await get(id,base+'/requests/'+encodeURIComponent(record.key));
 await current(id,()=>updateIntent(id.scope,slot,record.key,{state:'completed'},guard(id)));return r;
}
export async function recoverConsent(slot='choice'){
 const id=capture(),record=await current(id,()=>readIntent(id.scope,slot,guard(id)));
 return record&&record.state!=='failed'?recover(id,slot,record):null;
}
async function write(slot,path,body,{retry=false,basis=null}={}){
 const id=capture(),hash=await current(id,()=>fingerprint({path,body,basis}));
 const {record,created}=await current(id,()=>claimIntent(id.scope,slot,hash,null,guard(id)));
 if(!created){
  try{return await recover(id,slot,record);}catch(error){
   assert(id);if(error.code==='beta_identity_changed')throw error;
   if(!retry||record.fingerprint!==hash||error.response?.status!==404)throw journalError('beta_feedback_recovery_required');
  }
 }
 try{
  const r=await post(id,path,body,record.key);
  await current(id,()=>updateIntent(id.scope,slot,record.key,{state:'completed'},guard(id)));return r;
 }catch(error){
  assert(id);
  const canonical=['beta_feedback_invalid_input','beta_feedback_consent_stale','beta_feedback_processing_closed','beta_feedback_content_unavailable','beta_feedback_idempotency_conflict'].includes(error.response?.data?.code);
  await current(id,()=>updateIntent(id.scope,slot,record.key,{state:canonical?'failed':'uncertain'},guard(id)));
  if(!canonical){try{return await recover(id,slot,record);}catch(recoveryError){assert(id);if(recoveryError.code==='beta_identity_changed')throw recoveryError;}}
  throw error;
 }
}
export const saveConsent=(body,options)=>write('choice',base+'/choice',body,options);
export const withdrawConsent=(language,basis,options)=>write('withdraw',base+'/withdraw',{language},{...options,basis});
