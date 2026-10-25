const crypto = require('node:crypto');
const { OAuth2Client } = require('google-auth-library');

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

const googleConfig = (env = process.env) => {
  const clientId = String(env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = String(env.GOOGLE_CLIENT_SECRET || '').trim();
  const allowedDomains = String(env.GOOGLE_ALLOWED_DOMAINS || '')
    .split(',').map((domain) => domain.trim().toLowerCase()).filter(Boolean);
  const enabled = Boolean(clientId && clientSecret);
  return {
    enabled,
    signupEnabled: enabled && env.GOOGLE_SIGNUP_ENABLED === 'true',
    clientId,
    clientSecret,
    allowedDomains,
  };
};

// The public origin users reach the app on. Google redirects back to it, and
// the reverse proxy forwards /api to this backend.
const appOrigin = (env = process.env) => String(env.APP_ORIGIN || env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
const redirectUri = (env = process.env) => `${appOrigin(env)}/api/auth/google/callback`;

const randomToken = () => crypto.randomBytes(32).toString('base64url');
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const pkceChallenge = (verifier) => crypto.createHash('sha256').update(verifier).digest('base64url');

const authorizationUrl = ({ state, nonce, codeVerifier }, env = process.env) => {
  const config = googleConfig(env);
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri(env),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: pkceChallenge(codeVerifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
    access_type: 'online',
  });
  // A single allowed domain is also a hint for Google's account chooser; the
  // returned claims are always checked regardless.
  if (config.allowedDomains.length === 1) params.set('hd', config.allowedDomains[0]);
  return `${AUTHORIZE_URL}?${params}`;
};

class GoogleSignInError extends Error {
  constructor(code, cause) {
    super(code);
    this.name = 'GoogleSignInError';
    this.code = code;
    if (cause) this.cause = cause;
  }
}

let clientFactory = (config) => new OAuth2Client({ clientId: config.clientId, clientSecret: config.clientSecret, redirectUri: redirectUri() });
/** Tests replace the Google client; production uses google-auth-library. */
const setGoogleClientFactory = (factory) => { clientFactory = factory; };

// Exchanges the authorization code (with its PKCE verifier) and returns the
// verified identity. The ID token's signature, audience, issuer and expiry are
// checked by google-auth-library; nonce, verified email and domain are checked here.
const verifyAuthorizationCode = async ({ code, codeVerifier, nonce }, env = process.env) => {
  const config = googleConfig(env);
  const client = clientFactory(config);
  let payload;
  try {
    const { tokens } = await client.getToken({ code, codeVerifier, redirect_uri: redirectUri(env) });
    if (!tokens?.id_token) throw new Error('No ID token returned');
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: config.clientId });
    payload = ticket.getPayload();
  } catch (error) {
    throw new GoogleSignInError('google_unavailable', error);
  }
  if (!payload?.sub || typeof payload.nonce !== 'string' || payload.nonce.length !== nonce.length
      || !crypto.timingSafeEqual(Buffer.from(payload.nonce), Buffer.from(nonce))) {
    throw new GoogleSignInError('flow_expired');
  }
  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : null;
  if (!email || payload.email_verified !== true) throw new GoogleSignInError('email_unverified');
  if (config.allowedDomains.length) {
    const domain = String(payload.hd || '').toLowerCase();
    if (!config.allowedDomains.includes(domain) || !email.endsWith(`@${domain}`)) throw new GoogleSignInError('domain_not_allowed');
  }
  return {
    subject: String(payload.sub),
    email,
    name: typeof payload.name === 'string' ? payload.name.slice(0, 200) : '',
  };
};

module.exports = {
  googleConfig,
  redirectUri,
  randomToken,
  sha256,
  authorizationUrl,
  verifyAuthorizationCode,
  setGoogleClientFactory,
  GoogleSignInError,
};
