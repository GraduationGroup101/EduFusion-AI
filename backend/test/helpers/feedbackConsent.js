const {createHash,randomUUID}=require('node:crypto');
const db=require('../../src/db');
// Synthetic approvals live only in a disposable test database. No env flag can create them.
async function approveProcessing(){
 const n=(await db.query('SELECT * FROM beta_feedback_notices')).rows[0];
 await db.query("INSERT INTO beta_feedback_processing_approvals(notice_version,notice_hash,policy_ref,mechanism_ref,privacy_ref,activation_ref,expires_at) VALUES($1,$2,'SYNTHETIC-POLICY','SYNTHETIC-MECHANISM','SYNTHETIC-DELETION','SYNTHETIC-ACTIVATION',clock_timestamp()+interval '1 day')",[n.version,n.content_hash]);
 await db.query('UPDATE beta_feedback_processing_holds SET blocked=false WHERE id');
 await db.query('SELECT beta_feedback_retain(false)');
 return n;
}
const command=(token,name,arg={})=>db.query('SELECT beta_feedback_api($1,$2,$3::jsonb) AS d',[createHash('sha256').update(token).digest('hex'),name,JSON.stringify(arg)]).then(r=>r.rows[0].d);
async function authorize(token,choices={analytics:true,manual_review:true,text_review:true}){
 const offered=await command(token,'consent_offer');
 return command(token,'consent_choice',{key:randomUUID(),offer_id:offered.offer_id,notice_version:offered.notice_version,notice_hash:offered.notice_hash,language:'en',...choices});
}
module.exports={approveProcessing,command,authorize};
