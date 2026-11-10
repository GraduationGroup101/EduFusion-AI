const {createHash}=require('node:crypto');
const {z}=require('zod');
const {readSessionToken}=require('../lib/session');
const remote=require('./feedbackAdminDatabase');
const enabled=()=>process.env.PRIVATE_BETA_FEEDBACK_ADMIN_ENABLED==='true';
const writes=()=>enabled()&&process.env.PRIVATE_BETA_FEEDBACK_TRIAGE_WRITES_ENABLED==='true';
const text=()=>enabled()&&process.env.PRIVATE_BETA_FEEDBACK_TEXT_REVIEW_ENABLED==='true';
const fail=code=>{throw Object.assign(new Error(code),{code});};
const uuid=z.string().uuid();
const purpose=z.enum(['investigate_reported_issue','accessibility_review','quality_review']);
const states=['new','reviewing','planned','resolved','dismissed'];
const categories=['uncategorized','usability','availability','performance','content_quality','quota_information','budget_information','recovery','localization','accessibility','other'];
const note=z.string().trim().max(500).refine(s=>Array.from(s).every(c=>{const n=c.codePointAt(0);return n>=32&&n!==127||[9,10,13].includes(n);})).nullable();
const schemas={report:z.object({purpose:z.literal('pilot_monitoring')}).strict(),queue:z.object({purpose,cursor:uuid.nullable().default(null)}).strict(),audit:z.object({purpose,before:z.string().regex(/^[1-9][0-9]{0,17}$/).nullable().default(null)}).strict(),command:z.object({purpose,key:uuid}).strict(),inspect:z.object({purpose,id:uuid,text:z.boolean().default(false)}).strict(),update:z.object({purpose,id:uuid,version:z.number().int().nonnegative(),state:z.enum(states),category:z.enum(categories),note:note.optional()}).strict()};
function auth(req){const token=readSessionToken(req);if(!token)fail('beta_feedback_admin_forbidden');return createHash('sha256').update(token).digest('hex');}
async function status(req){if(!enabled())return {enabled:false};const caps=await remote.check('analytics',auth(req));return {enabled:true,processing_ready:caps.processing_ready,analytics:caps.analytics,triage:caps.triage,text_review:caps.text_review&&text(),writes:caps.triage&&writes()};}
async function call(req,command){
 if(!enabled())fail('beta_feedback_admin_disabled');
 const body=schemas[command].parse(req.body);
 if(command==='update'&&!writes()||((command==='inspect'&&body.text||command==='update'&&Object.hasOwn(body,'note'))&&!text()))fail('beta_feedback_admin_disabled');
 if(command==='update')body.key=uuid.parse(req.get('Idempotency-Key'));
 const kind=command==='report'?'analytics':'triage',token=auth(req);await remote.check(kind,token);
 const result=(await remote.query(kind,`SELECT public.${kind==='analytics'?'beta_feedback_analytics_api':'beta_feedback_triage_api'}($1,$2,$3::jsonb) AS data`,[token,command,JSON.stringify(body)])).rows[0].data;
 if(result?.error)fail(result.error);return result;
}
module.exports={enabled,status,call,states,categories};
