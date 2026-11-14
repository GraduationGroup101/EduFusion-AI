const express=require('express');
const db=require('../db');
const oral=require('../beta/oral');
const store=require('../oralExam/store');
const examiner=require('../oralExam/examiner');
const {id,createInput}=require('../oralExam/contracts');
const {learnerBudget}=require('../middleware/limits');
const router=express.Router();
const wrap=fn=>async(req,res)=>{try{await fn(req,res);}catch(error){
  const publicCode=require('../beta/client').errorCode(error);
  if(['beta_budget_exhausted','beta_financially_blocked'].includes(publicCode))return res.status(403).json({code:publicCode,retryable:false,error:'New AI work is unavailable. Your original session and remaining time are preserved.'});
  const status=error.name==='ZodError'?400:({beta_operation_not_found:404,beta_quota_exhausted:429,beta_idempotency_conflict:409,
    beta_launch_pending:403,beta_operator_held:403,beta_oral_expired:403,beta_source_required:404,beta_source_changed:409}[error.code]||error.statusCode||503);
  res.status(status).json({code:error.code?.startsWith('beta_')?error.code:'beta_oral_unavailable',retryable:false,error:'The Beta exam could not be completed. Saved progress is preserved.'});
}};
router.get('/status',wrap(async(req,res)=>{
  const retained=(await db.readQuery('SELECT 1 FROM beta_oral_sessions WHERE participant_id=$1',[req.betaParticipant.id])).rowCount>0;
  const live=(await db.readQuery(`SELECT p.revoked_at IS NULL AND p.expires_at>clock_timestamp() AND c.work_enabled AS live
    FROM beta_participants p JOIN beta_campaigns c ON c.id=p.campaign_id WHERE p.id=$1`,[req.betaParticipant.id])).rows[0]?.live;
  const ai=oral.spendEnabled()&&live;
  res.json({enabled:Boolean(ai||retained),ai_enabled:Boolean(ai),max_duration_seconds:600});
}));
router.get('/materials',wrap(async(req,res)=>{
  const rows=(await db.readQuery("SELECT id FROM beta_operations WHERE participant_id=$1 AND feature='lecture_source' AND status='committed'",[req.betaParticipant.id])).rows;
  const materials=[];
  if (req.user.early_access_trial && require('../lectureStudy/database').enabled() && process.env.LEARNING_DATABASE_URL) {
    const study = require('../beta/study');
    try {
      const {source,binding,content} = await study.preparation(req,null);
      if (content) materials.push({kind:'lecture',id:binding.id,title:source.title,language:source.language});
    } catch (error) { if (error.code!=='beta_operation_not_found') throw error; }
  }
  for(const row of rows){try{const value=await require('../beta/lectureSource').material(req,'beta-'+row.id);materials.push({kind:'transcript',id:value.jobId,title:value.title,language:value.language});}catch{/* Missing sources cannot authorize inference. */}}
  res.json({materials,library_unavailable:false});
}));
router.get('/sessions',wrap(async(req,res)=>{
  const b=(await db.readQuery('SELECT session_id FROM beta_oral_sessions WHERE participant_id=$1',[req.betaParticipant.id])).rows[0];
  res.json({sessions:b?(await store.list(req.user)).filter(s=>s.id===b.session_id):[]});
}));
router.post('/sessions',learnerBudget('oral'),wrap(async(req,res)=>res.status(201).json({session:store.publicView(await oral.create(req,createInput.parse(req.body)))})));
router.use('/sessions/:id',async(req,res,next)=>{
  try{const b=await oral.bound(id.parse(req.params.id));if(!b||b.participant_id!==req.betaParticipant.id)return res.status(404).json({code:'beta_operation_not_found'});next();}
  catch{return res.status(404).json({code:'beta_operation_not_found'});}
});
router.get('/sessions/:id',wrap(async(req,res)=>res.json({session:store.publicView(await store.ensureCore(req.user,req.params.id))})));
router.post('/sessions/:id/start',wrap(async(req,res)=>res.json({session:store.publicView(await oral.start(req.user,req.params.id))})));
router.post('/sessions/:id/end',wrap(async(req,res)=>{
  await store.finish(req.user,req.params.id);
  const session=await store.ensureCore(req.user,req.params.id);
  res.json({session:store.publicView(session),evaluation:{status:'pending'}});
}));
router.post('/sessions/:id/evaluation',learnerBudget('ai'),wrap(async(req,res)=>{
  const session=await store.get(req.user,req.params.id);if(['ready','active'].includes(session.status))return res.status(409).json({error:'End the exam first'});
  res.json({evaluation:await examiner.evaluate(req.user,req.params.id),session:store.publicView(await store.ensureCore(req.user,req.params.id))});
}));
router.delete('/sessions/:id',(_req,res)=>res.status(409).json({code:'beta_oral_retained',error:'The Beta exam journal is retained; deleting it cannot grant another session.'}));
router.use((_req,res)=>res.status(403).json({code:'beta_launch_pending'}));
module.exports=router;
