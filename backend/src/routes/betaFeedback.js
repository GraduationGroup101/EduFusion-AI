const express=require('express');
const rateLimit=require('express-rate-limit');
const {authenticate}=require('../middleware/auth');
const {findParticipant}=require('../beta/store');
const {PostgresRateLimitStore}=require('../lib/rateLimitStore');
const feedback=require('../beta/feedback');
const router=express.Router();
const wrap=work=>async(req,res,next)=>{try{await work(req,res,next);}catch(error){
  const code=error.name==='ZodError'?'beta_feedback_invalid_input':/^beta_feedback_[a-z_]+$/.test(error.message)?error.message:error.code;
  const statuses={beta_feedback_invalid_input:400,beta_feedback_forbidden:403,beta_feedback_not_found:404,beta_feedback_closed:403,beta_feedback_already_submitted:409,beta_feedback_idempotency_conflict:409,beta_feedback_retention_unavailable:503};
  res.status(statuses[code]||503).json({code:statuses[code]?code:'beta_feedback_unavailable'});
}};
router.use(authenticate,wrap(async(req,res,next)=>{req.feedbackParticipant=await findParticipant(req.user);if(!req.feedbackParticipant)return res.status(403).json({code:'beta_feedback_forbidden'});next();}));
const limiter=(prefix,limit)=>rateLimit({windowMs:3600000,limit,keyGenerator:req=>String(req.user.id),store:new PostgresRateLimitStore(prefix),standardHeaders:true,legacyHeaders:false,passOnStoreError:false,message:{code:'beta_feedback_rate_limited'}});
router.use(limiter('beta-feedback-read',180));
router.get('/status',wrap(async(req,res)=>res.json(await feedback.status(req))));
router.use(wrap(async(_req,res,next)=>{if(!await feedback.installed())return res.status(503).json({code:'beta_feedback_unavailable'});next();}));
router.get('/operations',wrap(async(req,res)=>res.json(await feedback.command(req,'operations',{cursor:req.query.cursor?feedback.uuid.parse(req.query.cursor):null}))));
router.get('/requests/:key',wrap(async(req,res)=>res.json({feedback:await feedback.command(req,'request',{key:feedback.uuid.parse(req.params.key)})})));
router.get('/:id',wrap(async(req,res)=>res.json({feedback:await feedback.command(req,'read',{id:feedback.uuid.parse(req.params.id)})})));
router.post('/',limiter('beta-feedback-write',10),wrap(async(req,res)=>{const result=await feedback.submit(req);res.status(result.created?201:200).json({feedback:result.feedback});}));
router.post('/:id/withdraw',limiter('beta-feedback-withdraw',10),wrap(async(req,res)=>{
  if(!req.body||Object.keys(req.body).length) return res.status(400).json({code:'beta_feedback_invalid_input'});
  res.json({feedback:await feedback.command(req,'withdraw',{id:feedback.uuid.parse(req.params.id)})});
}));
module.exports=router;
