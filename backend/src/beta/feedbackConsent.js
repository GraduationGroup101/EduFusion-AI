const {z}=require('zod');
const feedback=require('./feedback');
const enabled=()=>process.env.PRIVATE_BETA_FEEDBACK_PROCESSING_CONSENT_ENABLED==='true';
const fail=code=>{throw new Error(code);};
const language=z.enum(['en','ar']);
const choice=z.object({offer_id:feedback.uuid.nullable(),notice_version:z.literal('beta-feedback-processing-v2'),notice_hash:z.string().regex(/^[a-f0-9]{64}$/),language,analytics:z.boolean(),manual_review:z.boolean(),text_review:z.boolean()}).strict().refine(v=>!v.text_review||v.manual_review);
const status=async req=>{const state=await feedback.command(req,'consent_status');return {...state,accepting:enabled()&&state.processing_ready&&state.can_authorize};};
async function offer(req){if(!enabled())fail('beta_feedback_processing_closed');if(Object.keys(req.body||{}).length)fail('beta_feedback_invalid_input');return feedback.command(req,'consent_offer');}
async function decide(req){
 const body=choice.parse(req.body),key=feedback.uuid.parse(req.get('Idempotency-Key'));
 if((body.analytics||body.manual_review||body.text_review)&&!enabled())fail('beta_feedback_processing_closed');
 return feedback.command(req,'consent_choice',{...body,key});
}
async function withdraw(req){
 const body=z.object({language}).strict().parse(req.body),key=feedback.uuid.parse(req.get('Idempotency-Key'));
 return feedback.command(req,'consent_withdraw',{...body,key});
}
module.exports={status,offer,decide,withdraw};
