const crypto = require('node:crypto');

const definitions = {
  generation_truncated: [502, 'The answer could not be completed. Try a more focused question.', true],
  generation_empty: [502, 'The assistant returned no answer. You may try again.', true],
  provider_invalid_response: [502, 'The assistant returned an invalid response. You may try again.', true],
  provider_rate_limited: [429, 'The AI provider is busy. Please try again shortly.', true],
  provider_timeout: [504, 'The AI provider took too long to respond.', true],
  provider_authentication_failed: [502, 'The AI connection needs administrator attention.', false],
  provider_access_denied: [502, 'The AI connection cannot accept this request. Contact support.', false],
  provider_unavailable: [502, 'The AI provider is temporarily unavailable.', true],
  provider_request_rejected: [502, 'The AI provider could not accept this request.', false],
  request_timeout: [504, 'The request took too long to complete.', true],
  request_cancelled: [499, 'The request was cancelled.', false],
  chatbot_busy: [429, 'The assistant is busy. Please try again shortly.', true],
  chatbot_not_ready: [503, 'The assistant is not ready. Please try again shortly.', true],
  chatbot_unreachable: [503, 'The assistant connection is unavailable. Please try again shortly.', true],
  chatbot_identity_failed: [502, 'The assistant connection needs administrator attention.', false],
  chatbot_configuration_error: [503, 'The assistant connection needs administrator attention.', false],
  chatbot_internal_error: [500, 'The assistant could not complete this request.', false],
  invalid_request: [400, 'Check your question and try again.', false],
  permission_denied: [403, 'You do not have permission to use this resource.', false],
  not_found: [404, 'The requested resource is unavailable.', false],
  source_changed: [409, 'Your sources changed. Please check your selection and try again.', true],
  request_too_large: [413, 'The request is too large.', false],
};
const requestId = req => {
  if (!req.chatbotRequestId) req.chatbotRequestId = crypto.randomUUID();
  return req.chatbotRequestId;
};
const isChatbotFailure = error => Object.hasOwn(definitions, error?.code);
function failure(code, extra = {}) {
  const [statusCode, message, retryable] = definitions[code];
  return Object.assign(new Error(message), { code, statusCode, retryable }, extra);
}
const retrySeconds = value => {
  if (typeof value !== 'string' || !/^\d{1,6}$/.test(value)) return undefined;
  return Math.min(300, Math.max(1, Number(value)));
};
async function upstreamFailure(response) {
  let data;
  try { data = await response.json(); } catch { /* Never expose a raw provider body. */ }
  const known = typeof data?.code === 'string' && Object.hasOwn(definitions, data.code)
    && !['request_cancelled', 'chatbot_unreachable', 'chatbot_configuration_error'].includes(data.code);
  const code = known ? data.code : ({
    400: 'invalid_request', 401: 'chatbot_identity_failed', 403: 'permission_denied',
    404: 'not_found', 409: 'source_changed', 413: 'request_too_large',
    422: 'invalid_request', 429: 'chatbot_busy', 502: 'provider_invalid_response',
    503: 'chatbot_not_ready', 504: 'request_timeout',
  }[response.status] || 'chatbot_internal_error');
  // A server-to-server identity 401 must never log the student out.
  const safeCode = code === 'unauthenticated' ? 'chatbot_identity_failed' : code;
  const retryAfterSeconds = retrySeconds(response.headers.get('Retry-After'))
    ?? retrySeconds(String(data?.retry_after_seconds ?? ''));
  return failure(safeCode, {
    ...(code === 'invalid_request' && response.status === 422 ? { statusCode: 422 } : {}),
    ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
  });
}
function normalize(error, req) {
  if (req?.chatbotCancelled || req?.res?.destroyed) return failure('request_cancelled');
  if (Object.hasOwn(definitions, error?.code)) return failure(error.code, {
    ...(error.code === 'invalid_request' && error.statusCode === 422 ? { statusCode: 422 } : {}),
    ...(retrySeconds(String(error.retryAfterSeconds ?? '')) ? { retryAfterSeconds: retrySeconds(String(error.retryAfterSeconds)) } : {}),
  });
  if (['AbortError', 'TimeoutError'].includes(error?.name)) return failure('request_timeout');
  if (error?.statusCode === 400) return failure('invalid_request');
  if (error?.statusCode === 403) return failure('permission_denied');
  if (error?.statusCode === 502) return failure('provider_invalid_response');
  if (error?.statusCode === 503) return failure('chatbot_configuration_error');
  return failure('chatbot_internal_error');
}
function sendFailure(req, res, error) {
  const safe = normalize(error, req);
  if (safe.code === 'request_cancelled' || res.destroyed || res.headersSent) return;
  const id = requestId(req);
  console.warn(JSON.stringify({ event: 'chatbot_request_failed', request_id: id,
    code: safe.code, status: safe.statusCode,
    elapsed_ms: Math.max(0, Date.now() - (req.chatbotStartedAt || Date.now())) }));
  if (safe.retryAfterSeconds) res.set('Retry-After', String(safe.retryAfterSeconds));
  res.status(safe.statusCode).json({ error: safe.message, code: safe.code,
    request_id: id, retryable: safe.retryable,
    ...(safe.retryAfterSeconds ? { retry_after_seconds: safe.retryAfterSeconds } : {}) });
}
module.exports = { failure, requestId, upstreamFailure, normalize, sendFailure, isChatbotFailure };
