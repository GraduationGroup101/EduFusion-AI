import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Trash2, User, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { chatbotService } from '../services/api';
import StatusBadge from '../components/ui/StatusBadge';
import MarkdownText from '../components/ui/MarkdownText';
import { BrandMark } from '../components/Brand';
import toast from 'react-hot-toast';
import useChatbotConnection from '../hooks/useChatbotConnection';
import { chatbotFailure, isChatCancellation } from '../services/chatbotErrors';

function FailedQuestion({ failure, retry, disabled }) {
  const [waiting, setWaiting] = useState(() => failure.retryAt > Date.now());
  useEffect(() => {
    const delay = failure.retryAt - Date.now();
    setWaiting(delay > 0);
    if (delay <= 0) return;
    const timer = setTimeout(() => setWaiting(false), delay);
    return () => clearTimeout(timer);
  }, [failure.retryAt]);
  return <div role="alert" dir="auto" className="mt-3 border-t border-white/30 pt-2 space-y-2">
    <p>{failure.text}</p>
    {failure.retryable && <button type="button" onClick={retry} disabled={disabled || waiting}
      className="underline underline-offset-4 disabled:opacity-60">
      {waiting ? (failure.arabic ? 'انتظر قليلًا قبل المحاولة' : 'Please wait before retrying')
        : (failure.arabic ? 'إعادة محاولة السؤال' : 'Retry question')}
    </button>}
  </div>;
}

function sessionFor(identity) {
  const key = `edufusion_chatbot_session_v2:${identity}`;
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const next = crypto.randomUUID();
    localStorage.setItem(key, next);
    return next;
  } catch { return crypto.randomUUID(); }
}

export default function ChatbotPage() {
  const user = useAuth()?.user;
  const identity = user?.id_student != null ? `student:${user.id_student}` : `user:${user?.id ?? 'signed-out'}`;
  // A new account gets an entirely new component, including in-flight state.
  return <ChatbotWorkspace key={identity} identity={identity} />;
}

function ChatbotWorkspace({ identity }) {
  const [sessionId] = useState(() => sessionFor(identity));
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState('general');
  const [documents, setDocuments] = useState([]);
  const [sharedDocuments, setSharedDocuments] = useState([]);
  const [selected, setSelected] = useState([]);
  const [lectureId, setLectureId] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const connection = useChatbotConnection();
  const serviceStatus = connection.status;
  const busy = useRef(false);
  const alive = useRef(true);
  const sending = useRef(null);
  const inputRef = useRef(null);
  const messagesRef = useRef(null);

  useEffect(() => {
    let active = true;
    chatbotService.getHistory(sessionId).then(({ data }) => {
      if (active) setMessages((data.messages || []).map((m, i) => ({ ...m, id: `history-${i}` })));
    }).catch(() => { if (active) toast.error('Unable to load conversation history'); })
      .finally(() => { if (active) setHistoryLoading(false); });
    chatbotService.documents().then(({ data }) => { if (active) setDocuments(data.documents || []); }).catch(() => {});
    chatbotService.sharedDocuments().then(({ data }) => { if (active) setSharedDocuments(data.documents || []); }).catch(() => {});
    return () => { active = false; };
  }, [sessionId]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; sending.current?.abort(); };
  }, []);

  useEffect(() => { messagesRef.current?.scrollTo?.({ top: messagesRef.current.scrollHeight }); }, [messages]);

  async function submitTurn(turn) {
    if (busy.current || historyLoading || uploading) return;
    busy.current = true;
    setLoading(true);
    setMessages(previous => {
      const current = previous.find(message => message.id === turn.id);
      // A retry is a new server operation after the latest successful turn.
      // Move its existing bubble to that position while retaining its ID and inputs.
      if (current?.failure) return [...previous.filter(message => message.id !== turn.id), { ...current, failure: null }];
      return previous.map(message => message.id === turn.id ? { ...message, failure: null } : message);
    });
    const observation = connection.observe();
    const controller = new AbortController();
    sending.current = controller;
    try {
      const { data } = await chatbotService.sendMessage(turn.content, sessionId, turn.mode, turn.documentIds, { signal: controller.signal });
      if (!alive.current || controller.signal.aborted) return;
      if (typeof data?.answer !== 'string' || !data.answer.trim()) {
        throw { response: { status: 502, data: { code: 'provider_invalid_response' } } };
      }
      setMessages(previous => {
        const next = [...previous];
        const index = next.findIndex(message => message.id === turn.id);
        if (index >= 0) next.splice(index + 1, 0, { role: 'assistant', content: data.answer,
          sources: data.sources || data.top_chunks || [], source: data.source, id: crypto.randomUUID() });
        return next;
      });
      // Academic-record answers can succeed without contacting the chatbot.
      if (data.source !== 'edufusion_records') connection.reachable(observation);
    } catch (error) {
      if (!alive.current || controller.signal.aborted || isChatCancellation(error)) return;
      const failure = chatbotFailure(error, turn.content);
      setMessages(previous => previous.map(message => message.id === turn.id
        ? { ...message, failure: { ...failure, retryAt: Date.now() + failure.retryAfterSeconds * 1000 } } : message));
      if (failure.connectivityFailure) connection.unavailable(observation);
      else if (failure.provesReachable) connection.reachable(observation);
    } finally {
      busy.current = false;
      if (sending.current === controller) sending.current = null;
      if (alive.current) { setLoading(false); inputRef.current?.focus(); }
    }
  }

  function sendMessage(event) {
    event?.preventDefault();
    const question = input.trim();
    if (!question || busy.current || historyLoading || uploading) return;
    const turn = { role: 'user', content: question, id: crypto.randomUUID(),
      mode, documentIds: mode === 'documents' ? [...selected] : [] };
    setInput('');
    setMessages(previous => [...previous, turn]);
    return submitTurn(turn);
  }

  async function clearChat() {
    if (busy.current || historyLoading) return;
    busy.current = true; setLoading(true);
    try { await chatbotService.clearHistory(sessionId); setMessages([]); toast.success('Chat cleared'); }
    catch { toast.error('Unable to clear saved history'); }
    finally { busy.current = false; setLoading(false); }
  }

  async function documentOperation(operation) {
    if (busy.current) return;
    busy.current = true; setUploading(true);
    try {
      await operation();
      const { data } = await chatbotService.documents();
      setDocuments(data.documents || []);
      setSelected(ids => ids.filter(id => (data.documents || []).some(doc => doc.id === id)));
    } catch (error) { toast.error(error.response?.data?.error || 'Document operation failed'); }
    finally { busy.current = false; setUploading(false); }
  }

  return <div className="chat-workspace flex flex-col h-full">
    <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-border/50">
      <div className="flex items-center gap-3"><Bot className="text-secondary" /><div>
        <h1 className="font-display font-semibold text-light-accent">Academic Chatbot</h1>
        <p className="text-xs text-accent/60">Learn in Arabic or English</p>
      </div></div>
      <div className="flex items-center gap-3"><StatusBadge status={serviceStatus}>{{ checking: 'Checking service', online: 'Online', offline: 'Offline', restricted: 'Access unavailable' }[serviceStatus]}</StatusBadge>
        <button onClick={clearChat} disabled={loading || uploading || historyLoading} className="flex items-center gap-1 text-sm"><Trash2 size={16} />Clear</button>
      </div>
    </div>
    {serviceStatus === 'offline' && <div role="status" className="px-6 py-3 border-b border-border/50 text-sm flex flex-wrap gap-3 items-center">
      <p>The connection is unavailable. Your questions stay here.</p>
      <button type="button" className="underline" onClick={connection.check}>Check connection</button>
    </div>}
    <div className="px-6 py-3 border-b border-border/50 space-y-3 text-sm">
      <label>Conversation mode <select aria-label="Conversation mode" disabled={loading || uploading} value={mode} onChange={e => setMode(e.target.value)} className="bg-surface border border-border rounded p-2 ml-2">
        <option value="general">General tutoring and shared knowledge</option><option value="documents">My documents</option>
      </select></label>
      {mode === 'documents' && <div className="space-y-2">
        <label className="block">Add a personal document (text PDF, TXT, MD, JSON; up to 2 MB)
          <input aria-label="Upload document" type="file" accept=".pdf,.txt,.md,.json" disabled={loading || uploading} className="block mt-1 max-w-full" onChange={e => {
            const file = e.target.files?.[0]; e.target.value = '';
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) return toast.error('Maximum file size is 2 MB');
            documentOperation(() => chatbotService.upload(file));
          }} />
        </label>
        <p>Select up to 20 documents, or leave all unchecked to search your library.</p>
        <div className="max-h-32 overflow-y-auto">{documents.map(doc => <div key={doc.id} className="flex justify-between gap-2">
          <label dir="auto"><input type="checkbox" disabled={loading || uploading || (!selected.includes(doc.id) && selected.length >= 20)} checked={selected.includes(doc.id)} onChange={e => setSelected(ids => e.target.checked ? [...ids, doc.id] : ids.filter(id => id !== doc.id))} /> {doc.title}</label>
          <button aria-label={`Delete ${doc.title}`} disabled={loading || uploading} onClick={() => documentOperation(() => chatbotService.deleteDocument(doc.id))}><Trash2 size={16} /></button>
        </div>)}</div>
        <div className="flex flex-wrap gap-2"><input aria-label="Saved lecture job ID" value={lectureId} onChange={e => setLectureId(e.target.value)} placeholder="Saved lecture job ID" className="bg-surface border border-border rounded p-2" />
          <button disabled={loading || uploading || !lectureId.trim()} onClick={() => documentOperation(() => chatbotService.importLecture(lectureId.trim()))}>Import my saved transcript</button>
        </div>
        {uploading && <p role="status">Processing document…</p>}
      </div>}
    </div>
    <div ref={messagesRef} className="flex-1 overflow-y-auto px-6 py-6 space-y-5" aria-live="polite">
      {historyLoading && <p role="status">Loading your conversation…</p>}
      {!historyLoading && messages.length === 0 && <div className="chat-empty text-center">
        <BrandMark className="w-16 h-16 mx-auto mb-4" /><h2 className="font-display text-xl">What would you like to know?</h2>
        <p className="text-sm mt-2">Ask an educational question, use your documents, or check your own academic progress.</p>
        <div className="prompt-grid">{['Am I at risk in any of my courses?', 'Explain Newton’s second law.', 'اشرح لي مفهوم الاشتقاق'].map(prompt => <button key={prompt} onClick={() => { setInput(prompt); inputRef.current?.focus(); }}>{prompt}</button>)}</div>
      </div>}
      {messages.map(message => <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
        {message.role === 'user' ? <User className="shrink-0" /> : <Bot className="shrink-0 text-secondary" />}
        <div dir="auto" className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm break-words ${message.role === 'user' ? 'chat-bubble-user text-white' : 'chat-bubble-bot text-light-accent'}`}>
          {message.role === 'user' ? <p className="whitespace-pre-wrap">{message.content}</p> : <MarkdownText text={message.content} compact />}
          {message.failure && <FailedQuestion failure={message.failure} retry={() => submitTurn(message)}
            disabled={loading || uploading || historyLoading} />}
          {message.source === 'edufusion_records' && <p className="mt-2 text-xs text-secondary"><ShieldCheck className="inline w-4 h-4" /> From EduFusion academic records</p>}
          {!!message.sources?.length && <div className="mt-2 border-t border-border pt-2 text-xs"><p>Sources referenced</p><ul>{message.sources.map((source, i) => <li key={i}>{source.title || source.document_title || [...documents, ...sharedDocuments].find(doc => doc.id === source)?.title || `Document ${i + 1}`}{source.page ? ` · page ${source.page}` : ''}</li>)}</ul></div>}
        </div>
      </div>)}
      {loading && <p role="status">The assistant is preparing your answer…</p>}
    </div>
    <form onSubmit={sendMessage} className="px-6 py-4 border-t border-border/50 flex gap-3">
      <textarea aria-label="Your question" dir="auto" ref={inputRef} value={input} onChange={e => setInput(e.target.value)} maxLength={2000} rows={2} placeholder="Type your question..." className="flex-1 min-w-0 bg-surface border border-border rounded-xl p-3" onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); sendMessage(); } }} />
      <button aria-label="Send question" type="submit" disabled={!input.trim() || loading || uploading || historyLoading} className="rounded-xl px-3 bg-secondary text-white disabled:opacity-40"><Send size={20} /></button>
    </form>
  </div>;
}
