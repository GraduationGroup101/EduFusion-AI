const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate, requireRole } = require('../middleware/auth');
const { PostgresRateLimitStore } = require('../lib/rateLimitStore');
const service = require('../beta/spend/admin');
const router = express.Router();
router.use(authenticate, requireRole(['admin']));
router.use((_req,res,next) => { res.set('Cache-Control','no-store'); next(); });
router.use((_req,res,next) => service.enabled() ? next() : res.status(404).json({ code:'beta_spend_disabled' }));
router.use(rateLimit({ windowMs:3600000,limit:120,keyGenerator:req=>String(req.user.id),
  store:new PostgresRateLimitStore('beta-spend-admin'),standardHeaders:true,legacyHeaders:false,passOnStoreError:false }));
const wrap = fn => async (req,res) => { try { res.json(await fn(req)); } catch(error) {
  const code = error.name === 'ZodError' ? 'beta_spend_invalid' : [error.code,error.message].find(value=>/^beta_spend_|^beta_operator_/.test(value||'')) || 'beta_spend_unavailable';
  res.status(/forbidden|evidence|disabled/.test(code) ? 403 : /invalid/.test(code) ? 400 : /conflict|live|checkpoint|outcome_unresolved/.test(code) ? 409 : 503).json({code,retryable:false});
} };
router.get('/',wrap(service.report)); router.post('/commands',wrap(service.command));
router.get('/reservations',wrap(service.queue));
router.get('/readiness',wrap(service.readiness));
module.exports = router;
