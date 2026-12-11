const { resolveSession } = require('../lib/session');
const { logAccountError } = require('../lib/accountError');
const { assertBetaLaunchReady, isAIWrite } = require('../beta/access');
const freeTier = require('../freeTier');
const responseEnded = (req, res) => res.headersSent || res.destroyed || req.chatbotSignal?.aborted;

// Authenticates the request from its httpOnly session cookie. The session row
// and the account are both re-checked on every request, so logout, revocation
// and deactivation take effect immediately.
const authenticate = async (req, res, next) => {
  try {
    const resolved = await resolveSession(req, res, { touch: req.authReadOnly !== true });
    if (responseEnded(req, res)) return;
    if (!resolved) {
      return res.status(401).json({ error: 'Not signed in', code: 'unauthenticated' });
    }
    req.user = resolved.user;
    req.authSession = resolved.session;
    if (req.user.early_access_trial && !require('../beta/earlyAccessTrial').allowsRequest(req)) {
      return res.status(403).json({ code: 'beta_launch_pending' });
    }
    if(req.get('X-Beta-Participant')) {
      const participant=await require('../beta/store').findParticipant(req.user);
      if(participant?.id!==req.get('X-Beta-Participant'))return res.status(403).json({code:'beta_identity_changed',retryable:false});
    }
    if (isAIWrite(req)) req.betaParticipant = await assertBetaLaunchReady(req.user, req);
    // Monthly free tier: a new public learner is paid-closed. Every AI write is
    // denied by default; only the explicit non-billed allowlist continues, and
    // those handlers re-check before any provider work.
    req.freeTier = await freeTier.resolve(req.user);
    if (responseEnded(req, res)) return;
    if (req.freeTier.closed && isAIWrite(req) && !freeTier.allowsWrite(req)) return freeTier.deny(res);
    next();
  } catch (err) {
    if (err.code === 'beta_launch_pending') {
      return res.status(403).json({ code: err.code, error: 'Beta AI access is awaiting launch' });
    }
    if (err.code === 'free_tier_unavailable') {
      if (responseEnded(req, res)) return;
      logAccountError('free_tier_classification', err.cause || err);
      return res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'free_tier_unavailable', retryable: true });
    }
    if (responseEnded(req, res)) return;
    logAccountError('session_lookup', err);
    return res.status(503).json({ error: 'Account service is temporarily unavailable',
      code: 'account_service_unavailable', retryable: true });
  }
};

const requireRole = (roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};

module.exports = { authenticate, requireRole };
