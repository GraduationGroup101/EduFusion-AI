const { getAllowedOrigins } = require('../lib/corsOrigins');
const { readSessionToken } = require('../lib/session');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Behind TLS-terminating proxies the backend may see plain HTTP, so the page's
// own origin is recognised by host (the proxy forwards the public Host header).
const sameHost = (origin, host) => {
  try { return Boolean(host) && new URL(origin).host === host; } catch { return false; }
};

// Cookie-authenticated writes must come from our own pages. A cross-site page
// cannot add a custom header without a CORS preflight, which CORS refuses, and
// a browser always sends Origin on cross-site writes, so both checks together
// block forged requests. Requests without a session cookie (server-to-server
// callbacks, the login form itself) are not affected.
const requireSameOrigin = (req, res, next) => {
  if (SAFE_METHODS.has(req.method) || !(readSessionToken(req) || readSessionToken(req, 'early_access'))) return next();
  const origin = req.get('origin');
  const originAllowed = !origin || sameHost(origin, req.get('host')) || getAllowedOrigins().has(origin);
  if (!originAllowed || !req.get('x-requested-with')) {
    return res.status(403).json({ error: 'Request blocked by cross-site protection', code: 'csrf_rejected' });
  }
  next();
};

module.exports = { requireSameOrigin };
