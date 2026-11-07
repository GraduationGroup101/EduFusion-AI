const express=require('express');
const rateLimit=require('express-rate-limit');
const {authenticate,requireRole}=require('../middleware/auth');
const {PostgresRateLimitStore}=require('../lib/rateLimitStore');
const service=require('../beta/operator/service');
const {uuid}=require('../beta/operator/evidence');
const router=express.Router();
router.use(authenticate,requireRole(['admin']));
router.use((_req,res,next)=>{res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});next();});
router.get('/status',(_req,res)=>res.json({enabled:service.enabled(),paid_retry:false}));
router.use((_req,res,next)=>service.enabled()?next():res.status(404).json({code:'beta_operator_disabled'}));
router.use(rateLimit({windowMs:3600000,limit:120,keyGenerator:req=>String(req.user.id),
  store:new PostgresRateLimitStore('beta-operator-admin'),standardHeaders:true,legacyHeaders:false,passOnStoreError:false}));
const wrap=fn=>async(req,res)=>{try{
  if(req.body&&Buffer.byteLength(JSON.stringify(req.body))>16384)return res.status(413).json({code:'beta_operator_invalid_input'});
  res.json(await fn(req));
}catch(error){
  const code=error.name==='ZodError'?'beta_operator_invalid_input':String(error.code||'').startsWith('beta_operator_')?error.code:
    String(error.message||'').startsWith('beta_operator_')?error.message:'beta_operator_unavailable';
  const status=/not_found/.test(code)?404:/forbidden|signature|evidence_key|disabled|fence_required/.test(code)?403:
    /invalid_input/.test(code)?400:/stale|conflict|mismatch|already_resolved|live|result_exists|unproven|no_paid_evidence|no_recovery_proof/.test(code)?409:503;
  res.status(status).json({code,retryable:false,error:'Operator action was not completed; existing evidence and holds are retained.'});
}};
router.get('/queue',wrap(req=>service.list(req,'queue')));
router.get('/cases',wrap(req=>service.list(req,'cases')));
router.get('/alerts',wrap(req=>service.list(req,'alerts')));
router.post('/cases',wrap(service.open));
router.get('/cases/:id',wrap(req=>service.inspect(req,uuid.parse(req.params.id))));
for(const name of ['probe','plan','apply','compensate','acknowledge'])router.post('/cases/:id/'+name,wrap(req=>service[name](req,uuid.parse(req.params.id))));
router.post('/cases/:id/alerts/:alert/acknowledge',wrap(req=>service.acknowledgeAlert(req,uuid.parse(req.params.id),uuid.parse(req.params.alert))));
module.exports=router;
