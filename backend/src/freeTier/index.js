// Monthly free tier for NEW public learner accounts (migration 039).
//
// The database decides who is in the cohort (free_tier_classify) and keeps the
// accounting. This module is the Backend's paid-closed boundary for that cohort:
//
//   * 'assigned' and 'pending' accounts are PAID-CLOSED. Every AI write is
//     denied by default (middleware/auth.js) except the explicit non-billed
//     allowlist below, and routes that could reach a provider from a GET answer
//     locally instead. A classification error fails closed, never to legacy.
//   * No provider adapter has verified per-call bounds, receipts and a worker
//     guard yet, so VERIFIED_ADAPTERS is empty: every effective allowance the
//     API reports is 0 and nothing is dispatched, even when the database holds an
//     approved cost profile and an unpaused fund. Opening a feature requires a
//     reviewed code change here, never configuration or an environment variable.
//
// Every other account (pre-cutoff learners, institutional students, staff,
// pilot participants, Early Access) is 'not_applicable' and keeps its
// existing behaviour unchanged.
const db = require('../db');

const STATUSES = new Set(['assigned', 'pending', 'not_applicable']);
// Intentionally empty. A feature key here would be a reviewed, tested adapter
// that reserves, claims and reports through the free_tier_* functions.
const VERIFIED_ADAPTERS = Object.freeze({});

const NOT_APPLICABLE = Object.freeze({ status: 'not_applicable', closed: false });

const migrationAbsent = async () => {
  try {
    return (await db.query("SELECT to_regclass('public.free_tier_assignments') IS NULL AS absent")).rows[0]?.absent === true;
  } catch { return false; }
};

// Classifies the canonical app_users account. Institutional students live in a
// different table (their id_student is not an app_users id) and are never in
// the cohort, so they are not looked up at all.
async function classify(user) {
  if (!user || user.id_student != null || !Number.isSafeInteger(Number(user.id))) return 'not_applicable';
  // Staff and institutional roles can never be in the cohort: skip the query so
  // a classification failure cannot lock them out. A missing role (sweep
  // callers pass only an id) still classifies.
  if (user.role != null && user.role !== 'learner') return 'not_applicable';
  let status;
  try {
    status = (await db.query('SELECT public.free_tier_classify($1::bigint) AS status', [Number(user.id)])).rows[0]?.status;
  } catch (error) {
    // Migration 039 is not applied at all: no rollout cutoff or assignment can
    // exist, so nobody is in the cohort. A missing function next to existing
    // free-tier tables, or any other failure, fails closed.
    if (error?.code === '42883' && /free_tier_classify/.test(String(error.message)) && await migrationAbsent()) return 'not_applicable';
    throw Object.assign(new Error('free_tier_unavailable'), { code: 'free_tier_unavailable', cause: error });
  }
  if (!STATUSES.has(status)) throw Object.assign(new Error('free_tier_unavailable'), { code: 'free_tier_unavailable' });
  return status;
}

async function resolve(user) {
  const status = await classify(user);
  return status === 'not_applicable' ? NOT_APPLICABLE : Object.freeze({ status, closed: true });
}

const closed = (req) => req?.freeTier?.closed === true;

const pathOf = (req) => String(req.originalUrl || '').split('?')[0].replace(/\/+$/, '');
// AI writes that are not billed for this cohort. Each one is re-checked in its
// handler where noted; everything else under the AI prefixes is denied.
const ALLOWED_WRITES = [
  // Deterministic grading of a saved quiz (lectureStudy/validation.grade).
  /^\/api\/lecture-study\/quizzes\/[a-f0-9-]{36}\/attempts$/i,
  // Local text extraction in a worker thread; nothing is stored or sent.
  /^\/api\/oral-exam\/materials\/extract$/i,
  // Only as far as the local academic answer: routes/chatbot.js denies before
  // any identity provisioning or upstream request.
  /^\/api\/chatbot\/chat$/i,
  // Only an owned, completed saved copy: routes/lectureScribe.js denies any
  // shared in-flight job or provider submission.
  /^\/api\/lecture-scribe\/jobs$/i,
];
const allowsWrite = (req) => req.method === 'POST' && ALLOWED_WRITES.some((pattern) => pattern.test(pathOf(req)));

const deny = (res) => res.status(403).json({ code: 'free_feature_unavailable',
  error: 'This feature is not available on the free plan yet.' });

// Effective allowance: the database figure only for a verified adapter.
const effective = (feature) => {
  const limit = Object.hasOwn(VERIFIED_ADAPTERS, feature.feature) && VERIFIED_ADAPTERS[feature.feature] ? Number(feature.limit) || 0 : 0;
  const used = Number(feature.used) || 0;
  const pending = Number(feature.pending) || 0;
  return { feature: String(feature.feature), limit, used, pending, available: limit - used - pending > 0 };
};

const monthBounds = (now = new Date()) => {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const renews = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { period_start: start.toISOString().replace('.000Z', 'Z'), renews_at: renews.toISOString().replace('.000Z', 'Z') };
};

// The owner's own amounts only: no rate, money, provider or account identifier.
async function usage(user) {
  const status = await classify(user);
  if (status === 'not_applicable') return { status };
  if (status === 'pending') return { status, available: false, ...monthBounds(), features: [] };
  const row = (await db.query('SELECT public.free_tier_usage($1::bigint) AS usage', [Number(user.id)])).rows[0]?.usage;
  const data = typeof row === 'string' ? JSON.parse(row) : row;
  if (data?.status !== 'assigned' || !Array.isArray(data.features)) {
    throw Object.assign(new Error('free_tier_unavailable'), { code: 'free_tier_unavailable' });
  }
  const features = data.features.map(effective);
  return { status: 'assigned', available: features.some((feature) => feature.available),
    period_start: String(data.period_start), renews_at: String(data.renews_at), features };
}

module.exports = { VERIFIED_ADAPTERS, classify, resolve, closed, allowsWrite, deny, usage, effective };
