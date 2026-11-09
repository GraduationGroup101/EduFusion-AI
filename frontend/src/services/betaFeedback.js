import api from './api';
import {betaGet,betaScope} from './betaClient';
import {claimIntent,readIntent,updateIntent,fingerprint,journalError} from './betaJournal';
// Separate from AI journals. Persist IDs and hashes only, never survey answers.
const scope=()=> 'feedback-v1|'+betaScope();
const unchanged=value=>{if(scope()!==value)throw journalError('beta_identity_changed');};
const base='/beta/feedback';
export const feedbackStatus=()=>betaGet(base+'/status').then(r=>r.data);
export const feedbackOperations=cursor=>betaGet(base+'/operations',{params:cursor?{cursor}:{}}).then(r=>r.data);
export const feedbackIntent=async()=>{const identity=scope(),record=await readIntent(identity,'submission');unchanged(identity);return record;};
export async function recoverFeedback(){
 const identity=scope(),record=await readIntent(identity,'submission');unchanged(identity);if(!record)return null;
 const {data}=await betaGet(base+'/requests/'+encodeURIComponent(record.key));unchanged(identity);
 await updateIntent(identity,'submission',record.key,{state:'completed',operation_id:data.feedback.id});unchanged(identity);return data.feedback;
}
export async function submitFeedback(body,{retry=false}={}){
 const identity=scope(),hash=await fingerprint(body);unchanged(identity);
 const previous=await readIntent(identity,'submission');unchanged(identity);
 // A finalized receipt cannot create a new key, even after its retention ends.
 if(previous&&previous.state!=='failed'&&previous.fingerprint!==hash)throw journalError('beta_feedback_recovery_required');
 const {record,created}=await claimIntent(identity,'submission',hash,previous?.key);unchanged(identity);
 if(!created){
  try{return await recoverFeedback();}catch(error){if(error.code==='beta_identity_changed')throw error;if(!retry||error.response?.status!==404)throw journalError('beta_feedback_recovery_required');}
 }
 try{
  unchanged(identity);
  const {data}=await api.post(base,body,{baseURL:'/api',headers:{'X-Beta-Participant':betaScope().split(':').at(-1),'Idempotency-Key':record.key}});unchanged(identity);
  await updateIntent(identity,'submission',record.key,{state:'completed',operation_id:data.feedback.id});unchanged(identity);return data.feedback;
 }catch(error){
  // A canonical validation rejection occurs before insertion (or rolls its SQL
  // transaction back). Only that typed response permits a corrected draft.
  if(error.response?.status===400&&error.response.data?.code==='beta_feedback_invalid_input'){
   unchanged(identity);await updateIntent(identity,'submission',record.key,{state:'failed',error_code:'beta_feedback_invalid_input'});unchanged(identity);throw error;
  }
  unchanged(identity);await updateIntent(identity,'submission',record.key,{state:'uncertain',error_code:'beta_feedback_recovery_required'});unchanged(identity);
  // Resolve a lost acknowledgement or another tab's confirmed receipt using GET.
  try{const status=await feedbackStatus();unchanged(identity);if(status.receipt)return status.receipt;}catch(recoveryError){if(recoveryError.code==='beta_identity_changed')throw recoveryError;/* No POST is authorized by failed recovery. */}
  throw error;
 }
}
export async function withdrawFeedback(id){
 const identity=scope();const {data}=await api.post(base+'/'+encodeURIComponent(id)+'/withdraw',{}, {baseURL:'/api',headers:{'X-Beta-Participant':betaScope().split(':').at(-1)}});unchanged(identity);return data.feedback;
}
