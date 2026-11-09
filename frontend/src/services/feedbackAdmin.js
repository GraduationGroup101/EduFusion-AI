import api,{getSessionUser,getSessionRevision} from './api';
import {claimIntent,readIntent,updateIntent,fingerprint,localIntents,journalError} from './betaJournal';
const capture=()=>{const u=getSessionUser();if(u?.role!=='admin')throw journalError('beta_feedback_admin_identity_changed');return {id:u.id,scope:'feedback-admin-v1|'+u.id,revision:getSessionRevision()};};
const unchanged=who=>{const now=capture();if(now.id!==who.id||now.revision!==who.revision)throw journalError('beta_feedback_admin_identity_changed');};
async function request(command,body,who=capture(),key){
 unchanged(who);try{const config={baseURL:'/api',sessionRevision:who.revision,headers:{'X-Feedback-Admin':String(who.id),...(key?{'Idempotency-Key':key}:{})}};
  const response=command==='status'?await api.get('/admin/beta-feedback/status',config):await api.post('/admin/beta-feedback/'+command,body,config);unchanged(who);return response.data;
 }catch(error){unchanged(who);throw error;}
}
export const adminFeedback={
 status:()=>request('status'),report:()=>request('report',{purpose:'pilot_monitoring'}),
 queue:(purpose,cursor=null)=>request('queue',{purpose,cursor}),audit:(purpose,before=null)=>request('audit',{purpose,before}),
 inspect:async(id,purpose,text=false)=>{const started=performance.now(),result=await request('inspect',{id,purpose,text});return {...result,view_ms:Math.max(0,Math.min(60000,Date.parse(result.view_until)-Date.parse(result.server_now))-(performance.now()-started))};},
 local:async()=>{const who=capture(),records=await localIntents(who.scope);unchanged(who);return records;},
 recover:async(record,purpose)=>{const who=capture();if(record.scope!==who.scope)throw journalError('beta_feedback_admin_identity_changed');const data=await request('command',{purpose,key:record.key},who);if(!data.response)throw journalError('beta_feedback_admin_recovery_required');await updateIntent(who.scope,record.slot,record.key,{state:'completed'});unchanged(who);return data.response;},
 update:async(body,{retry=false}={})=>{
  const who=capture(),hash=await fingerprint(body),slot='case:'+body.id;unchanged(who);const previous=await readIntent(who.scope,slot);unchanged(who);
  if(previous&&!['completed','failed'].includes(previous.state)&&previous.fingerprint!==hash)throw journalError('beta_feedback_admin_recovery_required');
  const {record,created}=await claimIntent(who.scope,slot,hash);unchanged(who);
  if(!created){const existing=await request('command',{purpose:body.purpose,key:record.key},who);if(existing.response){await updateIntent(who.scope,slot,record.key,{state:'completed'});unchanged(who);return existing.response;}if(!retry||record.fingerprint!==hash)throw journalError('beta_feedback_admin_recovery_required');}
  try{const result=await request('update',body,who,record.key);await updateIntent(who.scope,slot,record.key,{state:'completed'});unchanged(who);return result;}
  catch(error){unchanged(who);const code=error.response?.data?.code;await updateIntent(who.scope,slot,record.key,{state:['beta_feedback_admin_invalid_input','beta_feedback_admin_version_conflict'].includes(code)?'failed':'uncertain'});unchanged(who);
   if(!['beta_feedback_admin_invalid_input','beta_feedback_admin_version_conflict'].includes(code)){try{const found=await request('command',{purpose:body.purpose,key:record.key},who);if(found.response){await updateIntent(who.scope,slot,record.key,{state:'completed'});unchanged(who);return found.response;}}catch(recovery){unchanged(who);if(recovery.code==='beta_feedback_admin_identity_changed')throw recovery;}}
   throw error;
  }
 },
};
