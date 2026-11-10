const express=require('express');
const rateLimit=require('express-rate-limit');
const {authenticate,requireRole}=require('../middleware/auth');
const {PostgresRateLimitStore}=require('../lib/rateLimitStore');
const operator=require('../beta/operator/service');
const spend=require('../beta/spend/admin');
const router=express.Router();
router.use(authenticate,requireRole(['admin']));
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.use(rateLimit({windowMs:3600000,limit:120,keyGenerator:req=>String(req.user.id),store:new PostgresRateLimitStore('beta-client-admin'),standardHeaders:true,legacyHeaders:false,passOnStoreError:false}));
const fields={queue:['target_kind','target_id','feature','status','state','created_at','updated_at'],cases:['id','target_kind','target_id','state','outcome','created_at','resolved_at'],alerts:['id','code','severity','created_at']};
router.get('/:section',async(req,res)=>{
  try{
    const section=req.params.section;
    if(section==='spend'){
      if(!spend.enabled())return res.status(404).json({code:'beta_reports_disabled'});
      const data=await spend.report(req);
      return res.json({ceiling_micro_usd:data.fund.ceiling,accounted_micro_usd:data.accounted_micro_usd,reported_micro_usd:data.reported_micro_usd,
        remaining_micro_usd:data.remaining_micro_usd,cohort_limit:data.fund.cohort_limit,hard_stop:data.hard_stop,low_budget:data.low_budget,
        launch_ready:false,activation_held:true,external_billing_guarantee:false});
    }
    if(!Object.hasOwn(fields,section))return res.status(404).json({code:'beta_reports_unavailable'});
    if(!operator.enabled())return res.status(404).json({code:'beta_reports_disabled'});
    const data=await operator.list(req,section);
    return res.json({items:data.items.map(item=>Object.fromEntries(fields[section].filter(key=>Object.hasOwn(item,key)).map(key=>[key,item[key]]))),next_cursor:data.next_cursor});
  }catch{res.status(503).json({code:'beta_reports_unavailable'});}
});
module.exports=router;
