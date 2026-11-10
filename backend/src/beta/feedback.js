const {createHash}=require('node:crypto');
const {z}=require('zod');
const db=require('../db');
const {readSessionToken}=require('../lib/session');
const features=['question_generator','general_chat','document_upload','document_chat','lecture_scribe','visual_notes','lecture_chat','lecture_quiz','lecture_study','oral_exam'];
const problems=['usability','unavailable','slow','quality','quota','budget','recovery','language','accessibility','other'];
const policy={survey_version:1,consent_version:'beta-feedback-v1',answer_retention_days:90,receipt_retention_days:180,features,problems,text_limits:{problem_details:500,suggestions:1000}};
const fail=code=>{throw Object.assign(new Error(code),{code});};
const uuid=z.string().uuid();
const note=max=>z.string().trim().max(max).refine(s=>Array.from(s).every(c=>{const n=c.codePointAt(0);return n>=32&&n!==127||[9,10,13].includes(n);})).transform(s=>s||null).nullable().default(null);
const rating=z.number().int().min(1).max(5);
const unique=items=>new Set(items).size===items.length;
const input=z.object({survey_version:z.literal(1),consent_version:z.literal('beta-feedback-v1'),consent:z.literal(true),operation_id:uuid.nullable().default(null),answers:z.object({
  overall:rating,usefulness:rating.nullable(),ease:rating.nullable(),language:z.enum(['ar','en']),
  feature_ratings:z.array(z.object({feature:z.enum(features),rating}).strict()).max(10).refine(rows=>unique(rows.map(r=>r.feature))),
  problems:z.array(z.enum(problems)).max(10).refine(unique),problem_details:note(500),suggestions:note(1000),
}).strict()}).strict();
const enabled=()=>process.env.PRIVATE_BETA_FEEDBACK_ENABLED==='true';
async function installed(){return Boolean((await db.readQuery("SELECT to_regclass('public.beta_feedback_submissions') AS installed")).rows[0]?.installed);}
async function command(req,name,arg={}){
  const token=readSessionToken(req);if(!token)fail('beta_feedback_forbidden');
  const auth=createHash('sha256').update(token).digest('hex');
  return (await db.query('SELECT public.beta_feedback_api($1,$2,$3::jsonb) AS data',[auth,name,JSON.stringify(arg)])).rows[0].data;
}
async function status(req){
  if(!await installed())return {available:false,accepting:false,can_submit:false,policy};
  const state=await command(req,'status');
  return {processing_consent:Boolean((await db.readQuery("SELECT to_regclass('public.beta_feedback_notices') AS installed")).rows[0]?.installed),available:true,accepting:enabled()&&state.retention_ready,can_submit:enabled()&&state.retention_ready&&!state.has_submission,policy,...state};
}
async function submit(req){
  if(!enabled())fail('beta_feedback_closed');
  if(Buffer.byteLength(JSON.stringify(req.body||{}))>16000)fail('beta_feedback_invalid_input');
  const body=input.parse(req.body),key=uuid.parse(req.get('Idempotency-Key'));
  return command(req,'submit',{key,body});
}
module.exports={policy,uuid,status,submit,command,enabled,installed};
