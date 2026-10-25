const { resolveSession } = require('../lib/session');
const { logAccountError } = require('../lib/accountError');

// Authenticates the request from its httpOnly session cookie. The session row
// and the account are both re-checked on every request, so logout, revocation
// and deactivation take effect immediately.
const authenticate = async (req, res, next) => {
  try {
    const resolved = await resolveSession(req, res);
    if (!resolved) {
      return res.status(401).json({ error: 'Not signed in', code: 'unauthenticated' });
    }
    req.user = resolved.user;
    req.authSession = resolved.session;
    next();
  } catch (err) {
    logAccountError('session_lookup', err);
    return res.status(503).json({ error: 'Account service is temporarily unavailable' });
  }
};

const requireRole = (roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};

module.exports = { authenticate, requireRole };
