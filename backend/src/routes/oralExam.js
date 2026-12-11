const express=require('express');
const {authenticate}=require('../middleware/auth');
const {readMultipart}=require('../lib/multipart');
const ingest=require('../oralExam/ingest');
const {createInput,id,fail}=require('../oralExam/contracts');
const {configured}=require('../oralExam/config');
const {resolveMaterial}=require('../oralExam/material');
const store=require('../oralExam/store');
const examiner=require('../oralExam/examiner');
const opening=require('../oralExam/opening');
const study=require('../lectureStudy/store');
const learning=require('../lectureStudy/database');
const legacy=require('../db/appStore');
const library=require('../lectureLibrary');
const {learnerBudget}=require('../middleware/limits');
const freeTier=require('../freeTier');
const router=express.Router();
const wrap=fn=>async(req,res)=>{try{await fn(req,res);}catch(error){
  const status=error.name==='ZodError'?400:error.statusCode||503;
  if(status>=500)console.error('Oral exam request failed:',error.code||error.name);
  res.status(status).json({error:status===400?'Check your material and exam settings':status<500?error.message:'Oral Exam is temporarily unavailable. Please try again.'});
}};
router.use(authenticate);
router.use(async(req,res,next)=>{try{req.betaParticipant ||= await require('../beta/store').findParticipant(req.user);
  // File extraction is local, already bounded and does not create an exam.
  if(req.betaParticipant && !(req.user.early_access_trial && req.method==='POST' && req.path==='/materials/extract')) {
    return require('./betaOral')(req,res,next);
  }
  return next();
}catch{return res.status(503).json({code:'beta_oral_unavailable'});}});
// Free tier: Oral Exam sessions are closed for the cohort.
router.get('/status',(req,res)=>res.json({enabled:!freeTier.closed(req)&&configured(),max_duration_seconds:600}));
router.use((_req,res,next)=>configured()?next():res.status(503).json({error:'Oral Exam is not enabled yet'}));
router.get('/materials',wrap(async(req,res)=>{
  // Lectures that finished while nobody was watching become available here too.
  // Free tier: saved transcripts as stored, without polling the provider.
  const saved=await legacy.listJobs(req.user);
  const jobs=freeTier.closed(req)?saved:await library.syncPending(saved,{user:req.user});
  let lectures=[],libraryUnavailable=false;
  if(learning.enabled())try{
    lectures=await study.listLectures(req.user,0);
    if(req.query.lecture&&!lectures.some(l=>l.id===req.query.lecture))lectures.push(await study.getLecture(req.user,id.parse(req.query.lecture)));
  }catch{libraryUnavailable=true;}
  // The lecture's language lets the page default the exam to it.
  const spoken=value=>['ar','en'].includes(value)?value:null;
  res.json({materials:[...lectures.filter(l=>l.status==='ready').map(l=>({kind:'lecture',id:l.id,title:l.title,language:spoken(l.language)})),
    ...jobs.filter(j=>j.status==='completed').map(j=>({kind:'transcript',id:j.job_id,title:j.title||j.youtube_url||j.request?.youtube_url||'Lecture transcript',language:spoken(j.detected_language)||spoken(j.language)}))],library_unavailable:libraryUnavailable});
}));
// Converts an uploaded study document to normalized text. Nothing is stored:
// the student reviews the text, then creates a session from it like pasted notes.
router.post('/materials/extract',learnerBudget('upload'),async(req,res)=>{
  try{
    const form=await readMultipart(req,{maxBytes:ingest.LIMITS.maxBytes+64*1024,fields:['file'],tooLarge:`This file is larger than ${ingest.LIMITS.maxBytes/1024/1024} MB. Upload a smaller file or only the chapters you need.`});
    const file=form.get('file');
    if(!file||typeof file==='string')fail(400,'Choose a file to upload');
    const material=await ingest.extractInWorker({name:file.name,type:file.type,buffer:new Uint8Array(await file.arrayBuffer())});
    res.json({material,limits:{max_bytes:ingest.LIMITS.maxBytes,max_characters:ingest.LIMITS.maxChars}});
  }catch(error){
    const status=error.statusCode||500;
    if(status>=500)console.error('Oral exam material extraction failed:',error.code||error.name);
    res.status(status).json({error:status<500?error.message:'This file could not be processed. Try again or paste the text instead.',code:error.code});
  }
});
router.get('/sessions',wrap(async(req,res)=>res.json({sessions:await store.list(req.user)})));
router.post('/sessions',learnerBudget('oral'),wrap(async(req,res)=>{
  const input=createInput.parse(req.body),key=req.get('Idempotency-Key');
  if(!key||!/^[\w-]{8,100}$/.test(key))fail(400,'A valid request key is required');
  const material=await resolveMaterial(req.user,input.source);
  const session=await store.create(req.user,material,input.language,key);
  // The first question is written while the student reads the instructions.
  if(opening.enabled()&&session.status==='ready'&&!session.context?.prepared_first)opening.prepare(req.user,session.id);
  res.status(201).json({session:store.publicView(session)});
}));
router.get('/sessions/:id',wrap(async(req,res)=>{
  const session=await store.get(req.user,id.parse(req.params.id));
  res.json({session:store.publicView(session)});
}));
router.delete('/sessions/:id',wrap(async(req,res)=>{
  await store.remove(req.user,id.parse(req.params.id));
  res.sendStatus(204);
}));
router.post('/sessions/:id/start',wrap(async(req,res)=>{
  await store.start(req.user,id.parse(req.params.id));
  res.json({session:store.publicView(await store.get(req.user,req.params.id))});
}));
// Ending returns as soon as the session is closed; the report is generated in
// the background (shared with the evaluation route and the sweep), so the
// browser can show the ended exam and "Generating feedback…" immediately.
router.post('/sessions/:id/end',wrap(async(req,res)=>{
  await store.finish(req.user,id.parse(req.params.id));
  const session=await store.ensureCore(req.user,req.params.id);
  const view=store.publicView(session);
  const evaluation=view.evaluation_status==='ready'?{status:'ready',cached:true}:view.evaluation_status==='unavailable'?{status:'unavailable'}:{status:'pending'};
  if(evaluation.status==='pending')examiner.evaluate(req.user,req.params.id).catch(error=>console.error('Oral exam evaluation failed:',error.code||error.name));
  res.json({session:view,evaluation});
}));
// Retrying feedback is idempotent: a ready report is returned as-is, a
// concurrent attempt is shared, and a failed attempt reports a safe reason
// while the saved answers stay untouched.
router.post('/sessions/:id/evaluation',learnerBudget('ai'),wrap(async(req,res)=>{
  const session=await store.get(req.user,id.parse(req.params.id));
  if(['ready','active'].includes(session.status))fail(409,'End the exam before requesting feedback');
  const evaluation=await examiner.evaluate(req.user,req.params.id);
  res.json({session:store.publicView(await store.get(req.user,req.params.id)),evaluation});
}));
module.exports=router;
