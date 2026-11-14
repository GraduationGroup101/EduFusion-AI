const fs = require('node:fs');
const { createPublicKey, verify } = require('node:crypto');
const { fingerprint } = require('../../lectureStudy/validation');
const fail = code => { throw Object.assign(new Error(code), { code }); };
async function status() {
  let url;
  const token = process.env.BETA_SPEND_WITNESS_TOKEN;
  try { url = new URL(process.env.BETA_SPEND_WITNESS_URL); }
  catch { fail('beta_spend_configuration'); }
  if (url.protocol !== 'https:' || url.pathname !== '/grant' || url.username || url.password
    || url.search || url.hash || !token || token.length < 32) fail('beta_spend_configuration');
  url.pathname = '/status';
  const { requestUpstream, readJson } = require('../../lib/upstream');
  const response = await requestUpstream(null, url.href, {
    headers: { Authorization: 'Bearer ' + token }, redirect: 'error',
  }, { timeoutMs: 3000, retries: 0, maxBytes: 1024 });
  if (!response.ok) fail('beta_spend_witness_unavailable');
  const value = await readJson(response);
  if (value?.v !== 1 || !Number.isSafeInteger(value.sequence) || value.sequence < 0
    || typeof value.epoch !== 'string' || typeof value.head !== 'string' || !/^[a-f0-9]{64}$/.test(value.head)
    || typeof value.held !== 'boolean' || typeof value.policy_current !== 'boolean') fail('beta_spend_witness_invalid');
  return value;
}
// An independent, append-only witness is deliberately a launch dependency.
// It must reject stale heads, duplicate grants and unbounded provider profiles.
// Never retry a POST after uncertainty or follow redirects with these claims.
async function request(input) {
  let url, registry;
  try {
    url = new URL(process.env.BETA_SPEND_WITNESS_URL);
    registry = JSON.parse(fs.readFileSync(process.env.BETA_SPEND_WITNESS_KEYS_FILE, 'utf8'));
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash
        || (process.env.BETA_SPEND_WITNESS_TOKEN || '').length < 32) fail('beta_spend_configuration');
  } catch { fail('beta_spend_configuration'); }
  const response = await fetch(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (process.env.BETA_SPEND_WITNESS_TOKEN || '') },
    body: JSON.stringify(input) });
  if (!response.ok) fail('beta_spend_witness_unavailable');
  const reader = response.body.getReader(); const chunks = []; let size = 0;
  try { for (;;) { const part = await reader.read(); if (part.done) break; size += part.value.length;
    if (size > 32768) fail('beta_spend_witness_invalid'); chunks.push(Buffer.from(part.value)); } }
  finally { await reader.cancel().catch(() => {}); }
  const envelope = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  const claim = envelope.claim; const key = Object.hasOwn(registry,claim?.kid) ? registry[claim.kid] : null;
  if (!key || createPublicKey(key).asymmetricKeyType !== 'ed25519' || !/^[A-Za-z0-9_-]{86}$/.test(envelope.signature || '')
      || !verify(null, Buffer.from(fingerprint(claim)), key, Buffer.from(envelope.signature, 'base64url'))) fail('beta_spend_witness_signature');
  // Retain the verified envelope only in memory for the independent producer.
  // Non-enumerable: the existing SQL receipt contract remains unchanged.
  Object.defineProperty(claim, 'envelope', { value: envelope });
  return claim;
}
async function grant(input) {
  const claim = await module.exports.request(input);
  if (claim.v !== 1 || claim.command !== input.command || claim.request_digest !== fingerprint(input)
      || claim.epoch !== input.epoch || claim.previous_head !== input.previous_head || claim.sequence !== input.sequence + 1
      || claim.reservation_id !== input.reservation_id || claim.amount !== input.amount || claim.created !== true
      || input.command === 'reserve' && (claim.profile_id !== input.profile_id || claim.bounds_verified !== true || claim.provider_controls_verified !== true)
      || input.command === 'spend' && (claim.call_id !== input.call_id || claim.call_key !== input.call_key || claim.call_kind !== input.call_kind)
      || !/^[a-f0-9]{64}$/.test(claim.head) || !Number.isFinite(Date.parse(claim.expires_at))
      || Date.parse(claim.expires_at) <= Date.now() || Date.parse(claim.expires_at) > Date.now() + 60000) fail('beta_spend_witness_mismatch');
  return claim;
}
// Oral Exam sends provider requests from this process. Consume the grant in
// the same independent journal used by remote producers before the transport.
function producerConfig(boundary='oral_session') {
  let url;
  try { url = new URL(process.env.BETA_SPEND_WITNESS_URL || ''); }
  catch { fail('beta_spend_configuration'); }
  const token = boundary.startsWith('study_') ? process.env[`BETA_SPEND_WITNESS_${boundary.toUpperCase()}_TOKEN`]
    : process.env.BETA_SPEND_WITNESS_PRODUCER_TOKEN;
  if (url.protocol !== 'https:' || url.pathname !== '/grant' || url.username || url.password || url.search || url.hash
    || !token || token.length < 32 || token === process.env.BETA_SPEND_WITNESS_TOKEN) fail('beta_spend_configuration');
  url.pathname = '/consume';
  return {url,token};
}
async function consume(envelope) {
  const {url,token} = producerConfig(envelope.claim.boundary);
  const response = await fetch(url, { method:'POST', redirect:'error', signal:AbortSignal.timeout(5000),
    headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + token }, body:JSON.stringify(envelope) });
  if (!response.ok) fail('beta_spend_witness_unavailable');
  const reader = response.body?.getReader();
  if (!reader) fail('beta_spend_witness_invalid');
  let body = '';
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      body += Buffer.from(part.value).toString('utf8');
      if (body.length > 1024) fail('beta_spend_witness_invalid');
    }
  } finally { await reader.cancel().catch(() => {}); }
  const result = JSON.parse(body);
  if (result.consumed !== true || result.call_id !== envelope.claim.call_id) fail('beta_spend_witness_mismatch');
}
module.exports = { request, grant, consume, producerConfig, status };
