const fs = require('node:fs');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { ownerKey } = require('./owner');
const { requestUpstream, readJson } = require('./upstream');
const { failure, requestId, upstreamFailure } = require('./chatbotErrors');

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
  const trialOwner = user?.early_access_trial && user.early_access_only && user.role === 'learner' && user.trialParticipant;
  if ((!user?.is_active && !trialOwner) || (user.id_student == null && user.id == null)) throw new Error('Active canonical identity required');
  const subject = crypto.createHash('sha256').update(ownerKey(user)).digest('hex');
  return { sub: subject, workspace: `personal:${subject}` };
}
function sign(user, provision = false, config = configuration(), beta = null) {
  return jwt.sign({ ...claims(user), ...(beta || {}), ...(provision ? { purpose: 'individual-provision' } : {}) }, config.key,
    { algorithm: 'RS256', issuer: config.issuer, audience: config.audience + (provision ? ':provision' : ''), expiresIn: provision ? 45 : 120 });
}
function signShared(user, config = configuration()) {
  if (user?.role !== 'admin' || !user.is_active) throw Object.assign(new Error('Administrator required'), { statusCode: 403 });
  return jwt.sign({ ...claims(user), purpose: 'shared-management' }, config.key,
    { algorithm: 'RS256', issuer: config.issuer, audience: config.audience + ':shared-management', expiresIn: 45 });
}
async function contact(req, url, options, timeoutMs, maxBytes) {
  if (req?.chatbotSignal?.aborted) throw failure(req.chatbotTimedOut ? 'request_timeout' : 'request_cancelled');
  const remaining = req?.chatbotDeadline ? req.chatbotDeadline - Date.now() : timeoutMs;
  if (remaining <= 0) throw failure('request_timeout');
  const budget = Math.min(timeoutMs, remaining);
  let response;
  try {
    response = await requestUpstream(req, url, {
      ...options, redirect: 'error', headers: { ...options.headers,
        'X-Request-ID': requestId(req), 'X-Request-Timeout-Ms': String(Math.min(45000, Math.floor(budget))) },
    }, { timeoutMs: budget, retries: 0, maxBytes });
  } catch (error) {
    if (req?.chatbotCancelled || req?.res?.destroyed) throw failure('request_cancelled');
    if (['AbortError', 'TimeoutError'].includes(error.name)) throw failure('request_timeout');
    if (error.statusCode === 502) throw failure('provider_invalid_response');
    throw failure('chatbot_unreachable');
  }
  if (!response.ok) throw await upstreamFailure(response);
  return response;
}
function configured() {
  try { return configuration(); }
  catch { throw failure('chatbot_configuration_error'); }
}
async function ready(req) {
  // Authentication is performed by the caller. Readiness never signs a user
  // token, provisions a workspace, reads conversations or invokes a provider.
  const config = configured();
  const response = await contact(req, config.base + '/ready', { headers: { Accept: 'application/json' } }, 8000, 4096);
  const data = await readJson(response).catch(() => { throw failure('provider_invalid_response'); });
  if (data?.status !== 'ready') throw failure('chatbot_not_ready');
  return data;
}
async function trialReady(user, boundary) {
  const config = configured();
  const participant = user?.trialParticipant;
  if (!participant || !require('../beta/spend/producer').chatbotBoundaries.includes(boundary)) throw failure('permission_denied');
  const response = await contact({}, config.base + `/internal/beta/chatbot/${boundary}/ready`, {
    headers: { Authorization: `Bearer ${sign(user, true, config, {beta_participant:participant.id})}` },
  }, 8000, 4096);
  return readJson(response);
}
async function request(req, path, options = {}, shared = false) {
  const { betaAccounting = false, binary = false, ...fetchOptions } = options;
  let targetStarted = false;
  try {
    if (req.user?.early_access_trial) {
      const method = fetchOptions.method ?? 'GET';
      const paid = betaAccounting && req.betaFinancialPermit && method === 'POST'
        && (['/api/chat/gateway','/api/lecture/answer'].includes(path) || path.startsWith('/api/documents?filename='));
      const history = /^\/api\/conversations\/[a-f0-9]{64}$/.test(path) && ['GET','DELETE'].includes(method);
      const document = /^\/api\/documents\/[a-f0-9-]{36}$/.test(path);
      const documents = method === 'GET' && (path === '/api/documents' || document || /^\/api\/documents\/[a-f0-9-]{36}\/content$/.test(path))
        || method === 'DELETE' && document;
      if (shared || (!paid && !history && !documents)) throw failure('permission_denied');
    }
    const config = configured();
    const participant=require('../beta/spend/pilot').enabled() || req.user?.early_access_trial
      ? (req.betaParticipant || await require('../beta/store').findParticipant(req.user)) : null;
    const beta=participant ? { beta_participant:participant.id,
      ...(req.betaFinancialPermit ? {beta_financial:req.betaFinancialPermit}: {}) } : null;
    const token = shared ? signShared(req.user, config) : sign(req.user, false, config, beta);
    if (!shared) {
      await contact(req, `${config.base}/internal/individual-grant`, {
        method: 'POST', redirect: 'error', headers: { Authorization: `Bearer ${sign(req.user, true, config, participant ? {beta_participant:participant.id}:null)}` },
      }, 10000, 4096);
    }
    if (path === '/api/lecture/answer' && !req.betaFinancialPermit) await require('../beta/lectureAdmission').take(req, 'lecture_message');
    targetStarted = true;
    const response = await contact(req, config.base + path, {
      ...fetchOptions, redirect: 'error', headers: { ...fetchOptions.headers, Authorization: `Bearer ${token}` },
    }, 60000, betaAccounting ? 256 * 1024 : 2 * 1024 * 1024);
    if (binary) return { content: Buffer.from(await response.arrayBuffer()), disposition: response.headers.get('Content-Disposition') };
    return await readJson(response).catch(() => { throw failure('provider_invalid_response'); });
  } catch (error) {
    // Configuration/signing/provisioning cannot have started this request's
    // inference or indexing. A target HTTP status alone proves nothing: e.g.
    // source_changed or permission_denied can occur AFTER paid embedding.
    if (betaAccounting && !targetStarted) error.betaConfirmedNoWork = true;
    throw error;
  }
}
const sharedRequest = (req, path, options) => request(req, path, options, true);
async function readExisting(req,path){
  // Operator recovery must not provision an empty workspace. Only these owned
  // archive GETs are allowed; ordinary request/provisioning behavior is intact.
  if(!/^\/api\/(conversations|documents)\/[A-Za-z0-9_-]{1,200}$/.test(path))throw failure('invalid_request');
  const config=configured();
  const response=await contact(req,config.base+path,{method:'GET',redirect:'error',
    headers:{Authorization:`Bearer ${sign(req.user,false,config)}`}},60000,2*1024*1024);
  return readJson(response).catch(()=>{throw failure('provider_invalid_response');});
}
module.exports = { enabled, configuration, claims, sign, signShared, request, sharedRequest, ready,trialReady,readExisting };
