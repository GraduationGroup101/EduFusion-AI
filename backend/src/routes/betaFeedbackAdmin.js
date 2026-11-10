const express=require('express');
const rateLimit=require('express-rate-limit');
const {authenticate,requireRole}=require('../middleware/auth');
const {PostgresRateLimitStore}=require('../lib/rateLimitStore');
const service=require('../beta/feedbackAdmin');
const router=express.Router();
router.use(authenticate,requireRole(['admin']));
router.use((req,res,next)=>{if(req.get('X-Feedback-Admin')&&req.get('X-Feedback-Admin')!==String(req.user.id))return res.status(403).json({code:'beta_feedback_admin_identity_changed'});next();});
router.use(rateLimit({windowMs:3600000,limit:120,keyGenerator:req=>String(req.user.id),store:new PostgresRateLimitStore('beta-feedback-admin'),standardHeaders:true,legacyHeaders:false,passOnStoreError:false,message:{code:'beta_feedback_admin_rate_limited'}}));
const wrap=fn=>async(req,res)=>{try{if(req.body&&Buffer.byteLength(JSON.stringify(req.body))>5000)return res.status(400).json({code:'beta_feedback_admin_invalid_input'});res.json(await fn(req));}catch(error){
 const candidate=error.name==='ZodError'?'beta_feedback_admin_invalid_input':error.message;
 const statuses={beta_feedback_admin_invalid_input:400,beta_feedback_admin_forbidden:403,beta_feedback_admin_disabled:403,beta_feedback_admin_processing_closed:403,beta_feedback_admin_not_found:404,beta_feedback_admin_content_unavailable:409,beta_feedback_admin_version_conflict:409,beta_feedback_admin_idempotency_conflict:409};
 res.status(statuses[candidate]||503).json({code:statuses[candidate]?candidate:'beta_feedback_admin_unavailable'});
}};
router.get('/status',wrap(service.status));
for(const command of ['report','queue','inspect','update','command','audit'])router.post('/'+command,wrap(req=>service.call(req,command)));
module.exports=router;
