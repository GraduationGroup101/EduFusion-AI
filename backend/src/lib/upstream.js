const { setTimeout: delay } = require('node:timers/promises');

// Bound the decoded bytes, including responses without a Content-Length.
// Abrupt exit from the iterator cancels the underlying fetch stream.
async function readBoundedBody(response, maxBytes) {
  const chunks = [];
  let bytes = 0;
  if (response.body) {
    for await (const chunk of response.body) {
      bytes += chunk.byteLength;
      if (bytes > maxBytes) {
        throw Object.assign(new Error('Upstream response is too large'), { statusCode: 502 });
      }
      chunks.push(Buffer.from(chunk));
    }
  }
  return Buffer.concat(chunks, bytes);
}

// One deadline covers connection, retries and response body consumption.
const requestUpstream = async (req, url, options = {}, { timeoutMs = 80000, retries = 0, maxBytes = 10 * 1024 * 1024 } = {}) => {
  const controller = new AbortController();
  const signals = [controller.signal, options.signal, req?.chatbotSignal].filter(Boolean);
  const signal = signals.length > 1 ? AbortSignal.any(signals) : controller.signal;
  const abort = () => { if (!req?.res?.writableEnded) controller.abort(); };
  if (req?.res?.destroyed) throw new DOMException('Client disconnected', 'AbortError');
  req?.res?.once('close', abort);
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    for (let attempt = 0; ; attempt += 1) {
      signal.throwIfAborted();
      // A redirect can replay a POST or forward service-specific headers.
      const response = await fetch(url, { ...options, signal, redirect: 'error' });
      if (response.status === 503 && attempt < retries && (!options.method || options.method === 'GET')) {
        await response.body?.cancel?.();
        await delay(1000, undefined, { signal });
        continue;
      }
      const body = await readBoundedBody(response, maxBytes);
      return new Response([204, 205, 304].includes(response.status) ? null : body, {
        status: response.status, headers: response.headers,
      });
    }
  } finally {
    clearTimeout(timer);
    req?.res?.removeListener('close', abort);
  }
};

const readJson = async (response) => {
  try { return await response.json(); }
  catch { throw Object.assign(new Error('The external service returned an invalid response'), { statusCode: 502 }); }
};

// An upstream 401 describes our provider connection, not the user's session.
const upstreamStatus = (status) => [401, 403].includes(status) ? 502 : status;
const sendError = (res, error, message = 'The external service is temporarily unavailable') =>
  res.status(error.statusCode || (error.name === 'AbortError' ? 504 : 503)).json({ error: error.statusCode >= 400 && error.statusCode < 500 ? error.message : message });

module.exports = { readBoundedBody, requestUpstream, readJson, upstreamStatus, sendError };
