const { getAllowedOrigins } = require('../lib/corsOrigins');
const { readSessionToken } = require('../lib/session');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Cookie-authenticated writes must come from our own pages. A cross-site page
// cannot add a custom header without a CORS preflight, which CORS refuses, and
// a browser always sends Origin on cross-site writes, so both checks together
// block forged requests. Requests without a session cookie (server-to-server
// callbacks, the login form itself) are not affected.
const requireSameOrigin = (req, res, next) => {
  if (SAFE_METHODS.has(req.method) || !readSessionToken(req)) return next();
  const origin = req.get('origin');
  const ownOrigin = `${req.protocol}://${req.get('host')}`;
  const originAllowed = !origin || origin === ownOrigin || getAllowedOrigins().has(origin);
  if (!originAllowed || !req.get('x-requested-with')) {
    return res.status(403).json({ error: 'Request blocked by cross-site protection', code: 'csrf_rejected' });
  }
  next();
};

module.exports = { requireSameOrigin };
