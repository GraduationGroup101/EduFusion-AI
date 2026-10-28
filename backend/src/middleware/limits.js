const rateLimit = require('express-rate-limit');
const { ownerKey } = require('../lib/owner');
const { PostgresRateLimitStore } = require('../lib/rateLimitStore');

const DAY = 24 * 60 * 60 * 1000;

// Public learners create their own accounts with Google, so one person can
// hold several. Each costly tool therefore has a daily budget per learner and
// one shared daily budget for all learners together. Both live in Postgres, so
// restarts and extra instances do not reset them. Students and staff skip both.
const LEARNER_BUDGETS = {
  ai: { perLearner: ['LEARNER_DAILY_AI_REQUESTS', 40], shared: ['LEARNERS_DAILY_AI_REQUESTS', 2000] },
  lecture: { perLearner: ['LEARNER_DAILY_LECTURES', 3], shared: ['LEARNERS_DAILY_LECTURES', 100] },
  oral: { perLearner: ['LEARNER_DAILY_ORAL_EXAMS', 3], shared: ['LEARNERS_DAILY_ORAL_EXAMS', 100] },
  upload: { perLearner: ['LEARNER_DAILY_UPLOADS', 20], shared: ['LEARNERS_DAILY_UPLOADS', 1000] },
};
const amount = ([name, fallback]) => (process.env[name] ? Number(process.env[name]) : fallback);
const notLearner = (req) => req.user?.role !== 'learner';

const learnerBudget = (name) => {
  const budget = LEARNER_BUDGETS[name];
  const options = { windowMs: DAY, skip: notLearner, standardHeaders: true, legacyHeaders: false };
  return [
    rateLimit({
      ...options,
      limit: () => amount(budget.perLearner),
      keyGenerator: (req) => ownerKey(req.user),
      store: new PostgresRateLimitStore(`learner-${name}`),
      message: { error: 'You have reached the daily limit for this tool. Please try again later.', code: 'learner_quota_reached' },
    }),
    rateLimit({
      ...options,
      limit: () => amount(budget.shared),
      keyGenerator: () => 'all',
      store: new PostgresRateLimitStore(`learners-${name}`),
      message: { error: 'This tool has reached its daily capacity for public accounts. Please try again later.', code: 'learner_capacity_reached' },
    }),
  ];
};

const burstLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30,
  keyGenerator: (req) => ownerKey(req.user),
  standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.', code: 'request_rate_limited', retryable: true },
});
const aiLimiter = [burstLimiter, ...learnerBudget('ai')];
// Document extraction is CPU-bound, so uploads get their own per-student budget.
const materialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 20,
  keyGenerator: (req) => ownerKey(req.user),
  standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many uploads. Please wait a few minutes and try again.' },
});
module.exports = { aiLimiter, materialLimiter, learnerBudget, LEARNER_BUDGETS };
