const express = require('express');
const crypto = require('crypto');
const { authenticate, requireRole } = require('../middleware/auth');
const { aiLimiter, learnerBudget } = require('../middleware/limits');
const uploadBudget = learnerBudget('upload');
const { getHistory, appendExchange, deleteHistory } = require('../db/appStore');
const { text } = require('../lib/validation');
const { ownerKey } = require('../lib/owner');
const { requestUpstream, readJson } = require('../lib/upstream');
const academic = require('../academicAssistant');
const {toGuestHistory}=require('../lib/chatScope');
const {providerHeaders}=require('../lib/providerAuth');
const identity = require('../lib/chatbotIdentity');
const { failure, requestId, sendFailure, upstreamFailure } = require('../lib/chatbotErrors');
const betaChatbot = require('../beta/chatbot');
const freeTier = require('../freeTier');
// Free-tier accounts never reach the chatbot or identity service from here.
const freeTierClosed = (req, res, next) => (freeTier.closed(req) ? freeTier.deny(res) : next());

const router = express.Router();
router.use((req, res, next) => {
  req.chatbotStartedAt = Date.now();
  const budget = req.path === '/health' ? 8000 : 80000;
  req.chatbotDeadline = req.chatbotStartedAt + budget;
  const controller = new AbortController();
  req.chatbotSignal = controller.signal;
  res.set('X-Request-ID', requestId(req));
  res.set('Cache-Control', 'no-store');
  const timer = setTimeout(() => {
    req.chatbotTimedOut = true;
    controller.abort();
    if (req.betaParticipant) return betaChatbot.send(res, { status: 202, body: {
      code: 'beta_operation_pending', ...(req.betaOperationId ? { operation_id: req.betaOperationId } : {}),
    } });
    sendFailure(req, res, failure('request_timeout'));
  }, budget);
  timer.unref?.();
  res.once('finish', () => clearTimeout(timer));
  res.once('close', () => {
    clearTimeout(timer);
    if (!res.writableEnded) { req.chatbotCancelled = true; controller.abort(); }
  });
  next();
});

const CURRENT_CHATBOT_BASE = 'https://final-iug-chat-botv3.onrender.com';
const LEGACY_CHATBOT_BASES = new Set([
  'https://iug-chatbot.onrender.com',
  // v2 was removed from Render (it now answers 404 with x-render-routing: no-server).
  'https://final-iug-chat-botv2.onrender.com',
]);
const configuredChatbotBase = String(
  process.env.CHATBOT_API_URL || CURRENT_CHATBOT_BASE
).replace(/\/+$/, '');
// Vercel/Render can retain an old dashboard environment variable after a code
// deploy. Never let the retired chatbot URL override the working endpoint.
const CHATBOT_BASE = LEGACY_CHATBOT_BASES.has(configuredChatbotBase)
  ? CURRENT_CHATBOT_BASE
  : configuredChatbotBase;
const normalizeSessionId = (value) => {
  const id = value === undefined ? 'default' : text(value, 'Session ID', {max:100});
  if (/^lecture:/i.test(id)) throw Object.assign(new Error('Lecture conversations belong to the lecture workspace'),{statusCode:400});
  return id;
};
const getConversationId = (user, sessionId) => crypto.createHash('sha256').update(`${ownerKey(user)}:${sessionId}`).digest('hex');

const assertActive = req => {
  if (req.chatbotSignal.aborted) throw failure(req.chatbotTimedOut ? 'request_timeout' : 'request_cancelled');
};

// POST /api/chatbot/chat
router.post('/chat', authenticate, aiLimiter, async (req, res) => {
  try {
    const { question, session_id } = req.body;
    const sessionId = normalizeSessionId(session_id);
    const trimmedQuestion = text(question, 'Question', { max: 2000 });

    if (!trimmedQuestion) {
      throw failure('invalid_request');
    }

    const paidClosed = freeTier.closed(req);
    if (paidClosed && req.betaParticipant) return freeTier.deny(res);
    if (req.betaParticipant) return betaChatbot.send(res, await betaChatbot.chat(req, {
      question: trimmedQuestion, sessionId, conversation: getConversationId(req.user, sessionId),
    }));

    const history = await getHistory(req.user, sessionId);
    assertActive(req);
    // Questions about a student's own standing (or, for staff, any student's) are
    // answered from EduFusion's records; the university chatbot never sees them.
    // Free tier: only the learner path, which never calls a model, is consulted.
    const local = paidClosed && req.user.role !== 'learner' ? null
      : await academic.respond({ user: req.user, question: trimmedQuestion, history });
    assertActive(req);
    if (local) {
      await appendExchange(req.user, sessionId, trimmedQuestion, local, {scope:'academic'});
      return res.json({ ...local, session_id: sessionId });
    }
    // Never provision an identity workspace or contact the chatbot for the cohort.
    if (paidClosed) return freeTier.deny(res);

    if (identity.enabled()) {
      const mode = req.body.mode || 'general';
      if (!['general', 'documents'].includes(mode)) throw failure('invalid_request');
      const document_ids = req.body.document_ids || [];
      if (!Array.isArray(document_ids) || document_ids.length > 20 || document_ids.some(id => typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id)))
        throw failure('invalid_request');
      const data = await identity.request(req, '/api/chat/gateway', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmedQuestion, conversation_id: getConversationId(req.user, sessionId), mode, document_ids }),
      });
      if (typeof data?.answer !== 'string' || !data.answer.trim()) throw failure('provider_invalid_response');
      // The scoped service owns non-academic history, including revocation.
      // Never duplicate document-derived answers into the legacy history store.
      return res.json({ ...data, session_id: sessionId });
    }

    const response = await requestUpstream(req,
      `${CHATBOT_BASE}/api/chat/gateway`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...providerHeaders('chatbot', req.user) },
        body: JSON.stringify({
          question: trimmedQuestion,
          conversation_id: getConversationId(req.user, sessionId),
          history: toGuestHistory(history),
        }),
      },
      { timeoutMs: 80000 }
    );

    if (!response.ok) {
      throw await upstreamFailure(response);
    }
    const data = await readJson(response);

    const answer = data.answer || data.response;
    if (typeof answer !== 'string' || !answer.trim()) throw failure('provider_invalid_response');
    data.answer = answer;
    await appendExchange(req.user, sessionId, trimmedQuestion, data, {scope:'general'});

    return res.json({
      ...data,
      session_id: sessionId,
    });
  } catch (err) {
    if (req.betaParticipant) return betaChatbot.sendError(req, res, err);
    return sendFailure(req, res, err);
  }
});

// Non-mutating readiness: never initializes a workspace or invokes AI.
router.get('/health', (req, res, next) => { req.authReadOnly = true; next(); }, authenticate, freeTierClosed, async (req, res) => {
  try {
    if (identity.enabled()) {
      await identity.ready(req);
      return res.json({ status: 'online', identity: 'canonical', real_ai_verified: false });
    }
    const response = await requestUpstream(req,
      `${CHATBOT_BASE}/live`,
      { headers: { Accept: 'application/json' } },
      { retries: 0, timeoutMs: 8000 }
    );
    if (!response.ok) {
      throw await upstreamFailure(response);
    }
    const data = await readJson(response);

    return res.json({ status: 'online', upstream: data });
  } catch (err) {
    return sendFailure(req, res, err);
  }
});

// GET /api/chatbot/history/:session_id
router.get('/history/:session_id', authenticate, async (req, res) => {
  try {
    const sessionId = normalizeSessionId(req.params.session_id);
    if (req.user.early_access_trial && !identity.enabled()) throw failure('chatbot_configuration_error');
    // Free tier: only the locally stored (academic) history, never the identity service.
    if (identity.enabled() && !freeTier.closed(req)) {
      const data = await identity.request(req, `/api/conversations/${getConversationId(req.user, sessionId)}`);
      const turns = (data.turns || []).flatMap(turn => [
        { role: 'user', content: turn.question, created_at: turn.created_at },
        { role: 'assistant', content: turn.answer, sources: turn.sources, mode: turn.mode, created_at: turn.created_at },
      ]);
      const academicHistory = req.user.early_access_trial ? [] : (await getHistory(req.user, sessionId)).filter(m => m.scope === 'academic');
      return res.json({ session_id: sessionId, messages: [...turns, ...academicHistory].sort((a,b) => String(a.created_at||'').localeCompare(String(b.created_at||''))) });
    }
    res.json({
      session_id: sessionId,
      messages: await getHistory(req.user, sessionId),
    });
  } catch (err) {
    sendFailure(req, res, err);
  }
});

// DELETE /api/chatbot/history/:session_id
router.delete('/history/:session_id', authenticate, async (req, res) => {
  try {
    const sessionId = normalizeSessionId(req.params.session_id);
    if (identity.enabled() && !freeTier.closed(req)) await identity.request(req, `/api/conversations/${getConversationId(req.user, sessionId)}`, { method: 'DELETE' });
    await deleteHistory(req.user, sessionId);
    res.json({ success: true, session_id: sessionId });
  } catch (err) {
    sendFailure(req, res, err);
  }
});

// Raw uploads stay bounded and are authenticated before parsing or forwarding.
const requireCanonical = (req, res, next) => identity.enabled()
  ? next() : res.status(503).json({ error: 'Personal documents are unavailable' });
const documentRoute = handler => async (req, res) => {
  try { await handler(req, res); }
  catch (err) {
    if (req.betaParticipant) return betaChatbot.sendError(req, res, err);
    sendFailure(req, res, err);
  }
};
router.get('/documents', authenticate, freeTierClosed, requireCanonical, documentRoute(async (req, res) => {
  res.json(await identity.request(req, '/api/documents'));
}));
const validDocumentId = (id) => /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
const sendOriginal = async (req, res, path) => {
  const data = await identity.request(req, path, { binary: true });
  res.set('Content-Disposition', data.disposition || 'attachment');
  res.set('Content-Security-Policy', "default-src 'none'; sandbox");
  res.type('application/octet-stream').send(data.content);
};
router.get('/documents/:id/content', authenticate, freeTierClosed, requireCanonical, documentRoute(async (req, res) => {
  if (!validDocumentId(req.params.id)) return res.status(404).json({ error: 'Document not found' });
  await sendOriginal(req, res, `/api/documents/${req.params.id}/content`);
}));
router.get('/shared/documents', authenticate, freeTierClosed, requireCanonical, documentRoute(async (req, res) => {
  res.json(await identity.request(req, '/api/shared/documents'));
}));
router.get('/shared/documents/:id', authenticate, freeTierClosed, requireCanonical, documentRoute(async (req, res) => {
  if (!validDocumentId(req.params.id)) return res.status(404).json({ error: 'Document not found' });
  res.json(await identity.request(req, `/api/shared/documents/${req.params.id}`));
}));
router.get('/shared/documents/:id/content', authenticate, freeTierClosed, requireCanonical, documentRoute(async (req, res) => {
  if (!validDocumentId(req.params.id)) return res.status(404).json({ error: 'Document not found' });
  await sendOriginal(req, res, `/api/shared/documents/${req.params.id}/content`);
}));
for (const method of ['post', 'put']) router[method](method === 'post' ? '/shared/documents' : '/shared/documents/:id',
  authenticate, requireRole(['admin']), requireCanonical, aiLimiter,
  express.raw({ type: 'application/octet-stream', limit: '2mb' }), documentRoute(async (req, res) => {
    if (method === 'put' && !validDocumentId(req.params.id)) return res.status(404).json({ error: 'Document not found' });
    const filename = req.query.filename;
    if (typeof filename !== 'string' || !filename || filename.length > 200 || /[/\\\r\n\0]/.test(filename) || !Buffer.isBuffer(req.body))
      return res.status(400).json({ error: 'A plain filename and binary file are required' });
    const path = '/api/shared/manage/documents' + (method === 'put' ? `/${req.params.id}` : '');
    res.status(method === 'post' ? 201 : 200).json(await identity.sharedRequest(req, path + `?filename=${encodeURIComponent(filename)}`, {
      method: method.toUpperCase(), headers: { 'Content-Type': 'application/octet-stream' }, body: req.body,
    }));
  }));
for (const method of ['patch', 'delete']) router[method]('/shared/documents/:id', authenticate,
  requireRole(['admin']), requireCanonical, documentRoute(async (req, res) => {
    if (!validDocumentId(req.params.id)) return res.status(404).json({ error: 'Document not found' });
    res.json(await identity.sharedRequest(req, `/api/shared/manage/documents/${req.params.id}`, {
      method: method.toUpperCase(), ...(method === 'patch' ? { headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: text(req.body.title, 'Title', { max: 200 }) }) } : {}),
    }));
  }));
router.post('/documents', authenticate, freeTierClosed, requireCanonical, aiLimiter, uploadBudget,
  express.raw({ type: 'application/octet-stream', limit: '2mb' }), documentRoute(async (req, res) => {
    const filename = req.query.filename;
    if (typeof filename !== 'string' || !filename || filename.length > 200 || /[/\\\\\r\n\0]/.test(filename) || !Buffer.isBuffer(req.body))
      return res.status(400).json({ error: 'A plain filename and binary file are required' });
    if (req.betaParticipant) return betaChatbot.send(res, await betaChatbot.ingest(req, filename, req.body));
    res.status(201).json(await identity.request(req, `/api/documents?filename=${encodeURIComponent(filename)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: req.body,
    }));
  }));
router.delete('/documents/:id', authenticate, freeTierClosed, requireCanonical, documentRoute(async (req, res) => {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(req.params.id))
    return res.status(404).json({ error: 'Document not found' });
  res.json(await identity.request(req, `/api/documents/${req.params.id}`, { method: 'DELETE' }));
}));
router.post('/documents/from-lecture/:jobId', authenticate, freeTierClosed, requireCanonical, aiLimiter, documentRoute(async (req, res) => {
  const { ownsJob } = require('../db/appStore');
  const { getStoredTranscript } = require('../db/lectureCache');
  const jobId = req.params.jobId;
  if (req.user.early_access_trial) {
    let source;
    try { source = await require('../beta/lectureSource').material(req, jobId); }
    catch (error) { if (error.code === 'beta_source_required') throw failure('not_found'); throw error; }
    const bytes = Buffer.from(source.transcript,'utf8');
    if (bytes.length > 2 * 1024 * 1024) return res.status(413).json({ error: 'Transcript too large' });
    return betaChatbot.send(res, await betaChatbot.ingest(req, `lecture-${jobId}.txt`, bytes));
  }
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(jobId) || !await ownsJob(req.user, jobId))
    return res.status(404).json({ error: 'Lecture not found' });
  // Ownership is checked before touching the shared transcript cache. Never
  // trigger transcription or copy an entire learning database for this import.
  const transcript = await getStoredTranscript(jobId, 'cleaned') || await getStoredTranscript(jobId, 'raw');
  if (!transcript?.content) return res.status(409).json({ error: 'No saved transcript available' });
  const body = Buffer.from(transcript.content, 'utf8');
  if (body.length > 2 * 1024 * 1024) return res.status(413).json({ error: 'Transcript too large' });
  if (req.betaParticipant) return betaChatbot.send(res, await betaChatbot.ingest(req, `lecture-${jobId}.txt`, body));
  res.status(201).json(await identity.request(req, `/api/documents?filename=${encodeURIComponent(`lecture-${jobId}.txt`)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body,
  }));
}));

module.exports = router;
module.exports.CHATBOT_BASE = CHATBOT_BASE;
