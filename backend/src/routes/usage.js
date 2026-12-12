const express = require('express');
const { authenticate } = require('../middleware/auth');
const { logAccountError } = require('../lib/accountError');
const freeTier = require('../freeTier');

const router = express.Router();

// GET /api/usage/free — the signed-in account's own monthly free-tier amounts.
// Owner-scoped by the session alone (no account parameter is read). Cohort
// accounts get { status, available, period_start, renews_at, features: [{
// feature, limit, used, pending, available }] } with the EFFECTIVE limit (0 for
// every feature until an adapter is verified in code). 'pending' accounts get
// an empty feature list. Every other account gets exactly
// { status: 'not_applicable' } and keeps its existing behaviour. No rate,
// money, provider, secret or account identifier is ever returned.
router.get('/free', authenticate, async (req, res) => {
  try {
    res.json(await freeTier.usage(req.user));
  } catch (error) {
    logAccountError('free_tier_usage', error.cause || error);
    res.status(503).json({ error: 'Usage is temporarily unavailable', code: 'free_tier_unavailable', retryable: true });
  }
});

module.exports = router;
