const fs = require('node:fs');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { ownerKey } = require('./owner');
const { requestUpstream, readJson } = require('./upstream');

const enabled = () => process.env.CHATBOT_IDENTITY_MODE === 'rs256';
function configuration() {
  const url = new URL(process.env.CHATBOT_API_URL || '');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('Invalid chatbot endpoint');
  }
  if (/onrender\.com$/i.test(url.hostname)) throw new Error('Legacy chatbot endpoint is not an identity service');
  const issuer = process.env.CHATBOT_JWT_ISSUER;
  const audience = process.env.CHATBOT_JWT_AUDIENCE || 'edufusion-chatbot';
  if (!issuer || !process.env.CHATBOT_SIGNING_KEY_FILE) throw new Error('Chatbot identity is not configured');
  const key = crypto.createPrivateKey(fs.readFileSync(process.env.CHATBOT_SIGNING_KEY_FILE));
  if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength < 2048) throw new Error('RSA signing key required');
  return { base: url.origin, issuer, audience, key };
}
function claims(user) {
  // Called only after authenticate has reloaded the active canonical account.
  if (!user?.is_active || (user.id_student == null && user.id == null)) throw new Error('Active canonical identity required');
  const subject = crypto.createHash('sha256').update(ownerKey(user)).digest('hex');
  return { sub: subject, workspace: `personal:${subject}` };
}
function sign(user, provision = false, config = configuration()) {
  return jwt.sign({ ...claims(user), ...(provision ? { purpose: 'individual-provision' } : {}) }, config.key,
    { algorithm: 'RS256', issuer: config.issuer, audience: config.audience + (provision ? ':provision' : ''), expiresIn: provision ? 45 : 120 });
}
function signShared(user, config = configuration()) {
  if (user?.role !== 'admin' || !user.is_active) throw Object.assign(new Error('Administrator required'), { statusCode: 403 });
  return jwt.sign({ ...claims(user), purpose: 'shared-management' }, config.key,
    { algorithm: 'RS256', issuer: config.issuer, audience: config.audience + ':shared-management', expiresIn: 45 });
}
async function request(req, path, options = {}, shared = false) {
  const config = configuration();
  const token = shared ? signShared(req.user, config) : sign(req.user, false, config);
  if (!shared) {
    const provision = await requestUpstream(req, `${config.base}/internal/individual-grant`, {
    method: 'POST', redirect: 'error', headers: { Authorization: `Bearer ${sign(req.user, true, config)}` },
  }, { timeoutMs: 10000, maxBytes: 4096 });
  if (!provision.ok) throw Object.assign(new Error('Chatbot workspace unavailable'), { statusCode: provision.status === 403 ? 403 : 503 });
  }
  const { binary = false, ...fetchOptions } = options;
  const response = await requestUpstream(req, config.base + path, {
    ...fetchOptions, redirect: 'error', headers: { ...fetchOptions.headers, Authorization: `Bearer ${token}` },
  }, { timeoutMs: 60000, retries: 0, maxBytes: 2 * 1024 * 1024 });
  if (!response.ok) throw Object.assign(new Error('Chatbot request unavailable'), {
    statusCode: [400, 404, 409, 413, 422, 429].includes(response.status) ? response.status : 503,
  });
  if (binary) return { content: Buffer.from(await response.arrayBuffer()), disposition: response.headers.get('Content-Disposition') };
  return readJson(response);
}
const sharedRequest = (req, path, options) => request(req, path, options, true);
module.exports = { enabled, configuration, claims, sign, signShared, request, sharedRequest };
