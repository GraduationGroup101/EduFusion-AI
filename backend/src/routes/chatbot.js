const express = require('express');
const crypto = require('crypto');
const { authenticate, requireRole } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/limits');
const { getHistory, appendExchange, deleteHistory } = require('../db/appStore');
const { text } = require('../lib/validation');
const { ownerKey } = require('../lib/owner');
const { requestUpstream, readJson, upstreamStatus } = require('../lib/upstream');
const academic = require('../academicAssistant');
const {toGuestHistory}=require('../lib/chatScope');
const {providerHeaders}=require('../lib/providerAuth');
const identity = require('../lib/chatbotIdentity');

const router = express.Router();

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

const upstreamErrorMessage = (data) => {
  if (typeof data?.error === 'string') return data.error;
  if (typeof data?.error?.message === 'string') return data.error.message;
  if (typeof data?.detail === 'string') return data.detail;
  return 'Chatbot service rejected the request';
};

// POST /api/chatbot/chat
router.post('/chat', authenticate, aiLimiter, async (req, res) => {
  try {
    const { question, session_id } = req.body;
    const sessionId = normalizeSessionId(session_id);
    const trimmedQuestion = text(question, 'Question', { max: 2000 });

    if (!trimmedQuestion) {
      return res.status(400).json({ error: 'Question is required' });
    }

    const history = await getHistory(req.user, sessionId);
    // Questions about a student's own standing (or, for staff, any student's) are
    // answered from EduFusion's records; the university chatbot never sees them.
    const local = await academic.respond({ user: req.user, question: trimmedQuestion, history });
    if (local) {
      await appendExchange(req.user, sessionId, trimmedQuestion, local, {scope:'academic'});
      return res.json({ ...local, session_id: sessionId });
    }

    if (identity.enabled()) {
      const mode = req.body.mode || 'general';
      if (!['general', 'documents'].includes(mode)) return res.status(400).json({ error: 'Invalid chat mode' });
      const document_ids = req.body.document_ids || [];
      if (!Array.isArray(document_ids) || document_ids.length > 20 || document_ids.some(id => typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id)))
        return res.status(400).json({ error: 'Invalid document selection' });
      const data = await identity.request(req, '/api/chat/gateway', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmedQuestion, conversation_id: getConversationId(req.user, sessionId), mode, document_ids }),
      });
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

    const data = await readJson(response);
    if (!response.ok) {
      return res.status(upstreamStatus(response.status)).json({
        error: upstreamErrorMessage(data),
        session_id: sessionId,
      });
    }

    const answer = data.answer || data.response;
    if (typeof answer !== 'string' || !answer.trim()) throw Object.assign(new Error('Invalid chatbot response'), { statusCode: 502 });
    data.answer = answer;
    await appendExchange(req.user, sessionId, trimmedQuestion, data, {scope:'general'});

    return res.json({
      ...data,
      session_id: sessionId,
    });
  } catch (err) {
    console.error('[chatbot] chat error:', err.message);
    const isAbort = err.name === 'AbortError';
    return res.status(err.statusCode || (err.name === 'AbortError' ? 504 : 503)).json({
      error: err.statusCode === 400 ? err.message : isAbort
        ? 'Chatbot is taking too long to respond. Please try again.'
        : 'Chatbot service is unavailable. Please try again in a moment.',
    });
  }
});

// Lightweight upstream liveness check used by the EduFusion chat page.
router.get('/health', authenticate, async (req, res) => {
  try {
    if (identity.enabled()) {
      await identity.request(req, '/ready');
      return res.json({ status: 'online', identity: 'canonical', real_ai_verified: false });
    }
    const response = await requestUpstream(req,
      `${CHATBOT_BASE}/live`,
      { headers: { Accept: 'application/json' } },
      { retries: 1, timeoutMs: 20000 }
    );
    const data = await readJson(response);

    if (!response.ok) {
      return res.status(upstreamStatus(response.status)).json({ error: upstreamErrorMessage(data) });
    }

    return res.json({ status: 'online', upstream: data });
  } catch (err) {
    console.error('[chatbot] health error:', err.message);
    return res.status(503).json({ error: 'Chatbot service is unavailable' });
  }
});

// GET /api/chatbot/history/:session_id
router.get('/history/:session_id', authenticate, async (req, res) => {
  try {
    const sessionId = normalizeSessionId(req.params.session_id);
    if (identity.enabled()) {
      const data = await identity.request(req, `/api/conversations/${getConversationId(req.user, sessionId)}`);
      const turns = (data.turns || []).flatMap(turn => [
        { role: 'user', content: turn.question, created_at: turn.created_at },
        { role: 'assistant', content: turn.answer, sources: turn.sources, mode: turn.mode, created_at: turn.created_at },
      ]);
      const academicHistory = (await getHistory(req.user, sessionId)).filter(m => m.scope === 'academic');
      return res.json({ session_id: sessionId, messages: [...turns, ...academicHistory].sort((a,b) => String(a.created_at||'').localeCompare(String(b.created_at||''))) });
    }
    res.json({
      session_id: sessionId,
      messages: await getHistory(req.user, sessionId),
    });
  } catch (err) {
    console.error('[chatbot] history error:', err.message);
    res.status(err.statusCode || 503).json({ error: err.statusCode === 400 ? err.message : 'Unable to read chat history' });
  }
});

// DELETE /api/chatbot/history/:session_id
router.delete('/history/:session_id', authenticate, async (req, res) => {
  try {
    const sessionId = normalizeSessionId(req.params.session_id);
    if (identity.enabled()) await identity.request(req, `/api/conversations/${getConversationId(req.user, sessionId)}`, { method: 'DELETE' });
    await deleteHistory(req.user, sessionId);
    res.json({ success: true, session_id: sessionId });
  } catch (err) {
    console.error('[chatbot] history delete error:', err.message);
    res.status(err.statusCode || 503).json({ error: err.statusCode === 400 ? err.message : 'Unable to clear chat history' });
  }
});

// Raw uploads stay bounded and are authenticated before parsing or forwarding.
const requireCanonical = (req, res, next) => identity.enabled()
  ? next() : res.status(503).json({ error: 'Personal documents are unavailable' });
const documentRoute = handler => async (req, res) => {
  try { await handler(req, res); }
  catch (err) { res.status(err.statusCode || 503).json({ error: 'Document operation unavailable' }); }
};
router.get('/documents', authenticate, requireCanonical, documentRoute(async (req, res) => {
  res.json(await identity.request(req, '/api/documents'));
}));
const validDocumentId = (id) => /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
const sendOriginal = async (req, res, path) => {
  const data = await identity.request(req, path, { binary: true });
  res.set('Content-Disposition', data.disposition || 'attachment');
  res.set('Content-Security-Policy', "default-src 'none'; sandbox");
  res.type('application/octet-stream').send(data.content);
};
router.get('/documents/:id/content', authenticate, requireCanonical, documentRoute(async (req, res) => {
  if (!validDocumentId(req.params.id)) return res.status(404).json({ error: 'Document not found' });
  await sendOriginal(req, res, `/api/documents/${req.params.id}/content`);
}));
router.get('/shared/documents', authenticate, requireCanonical, documentRoute(async (req, res) => {
  res.json(await identity.request(req, '/api/shared/documents'));
}));
router.get('/shared/documents/:id', authenticate, requireCanonical, documentRoute(async (req, res) => {
  if (!validDocumentId(req.params.id)) return res.status(404).json({ error: 'Document not found' });
  res.json(await identity.request(req, `/api/shared/documents/${req.params.id}`));
}));
router.get('/shared/documents/:id/content', authenticate, requireCanonical, documentRoute(async (req, res) => {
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
router.post('/documents', authenticate, requireCanonical, aiLimiter,
  express.raw({ type: 'application/octet-stream', limit: '2mb' }), documentRoute(async (req, res) => {
    const filename = req.query.filename;
    if (typeof filename !== 'string' || !filename || filename.length > 200 || /[/\\\\\r\n\0]/.test(filename) || !Buffer.isBuffer(req.body))
      return res.status(400).json({ error: 'A plain filename and binary file are required' });
    res.status(201).json(await identity.request(req, `/api/documents?filename=${encodeURIComponent(filename)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: req.body,
    }));
  }));
router.delete('/documents/:id', authenticate, requireCanonical, documentRoute(async (req, res) => {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(req.params.id))
    return res.status(404).json({ error: 'Document not found' });
  res.json(await identity.request(req, `/api/documents/${req.params.id}`, { method: 'DELETE' }));
}));
router.post('/documents/from-lecture/:jobId', authenticate, requireCanonical, aiLimiter, documentRoute(async (req, res) => {
  const { ownsJob } = require('../db/appStore');
  const { getStoredTranscript } = require('../db/lectureCache');
  const jobId = req.params.jobId;
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(jobId) || !await ownsJob(req.user, jobId))
    return res.status(404).json({ error: 'Lecture not found' });
  // Ownership is checked before touching the shared transcript cache. Never
  // trigger transcription or copy an entire learning database for this import.
  const transcript = await getStoredTranscript(jobId, 'cleaned') || await getStoredTranscript(jobId, 'raw');
  if (!transcript?.content) return res.status(409).json({ error: 'No saved transcript available' });
  const body = Buffer.from(transcript.content, 'utf8');
  if (body.length > 2 * 1024 * 1024) return res.status(413).json({ error: 'Transcript too large' });
  res.status(201).json(await identity.request(req, `/api/documents?filename=${encodeURIComponent(`lecture-${jobId}.txt`)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body,
  }));
}));

module.exports = router;
module.exports.CHATBOT_BASE = CHATBOT_BASE;
