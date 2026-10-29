import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bot, Paperclip, Send, Trash2, Upload, User, ShieldCheck, X } from 'lucide-react';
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
  return <ChatbotWorkspace key={identity} identity={identity} learner={user?.role === 'learner'} />;
}

function ChatbotWorkspace({ identity, learner = false }) {
  const [sessionId] = useState(() => sessionFor(identity));
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState('general');
  const [documents, setDocuments] = useState([]);
  const [sharedDocuments, setSharedDocuments] = useState([]);
  const [selected, setSelected] = useState([]);
  const [panelOpen, setPanelOpen] = useState(false);
  // Focus moves into the panel only when it was opened from its button.
  const [panelFocus, setPanelFocus] = useState(false);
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
  const panelButtonRef = useRef(null);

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
  // The composer grows with the question, up to a few lines, then scrolls.
  useEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 160)}px`;
  }, [input]);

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

  const selectedDocuments = selected.map(id => documents.find(doc => doc.id === id)).filter(Boolean);
  const prompts = learner ? LEARNER_PROMPTS : STUDENT_PROMPTS;
  const changeMode = value => {
    setMode(value);
    // Choosing "My documents" opens the library so documents can be picked at once.
    setPanelFocus(false);
    setPanelOpen(value === 'documents');
  };
  const closePanel = useCallback(({ restoreFocus = true } = {}) => {
    setPanelOpen(false);
    if (restoreFocus) panelButtonRef.current?.focus();
  }, []);

  return <div className="chat-workspace">
    <header className="chat-header">
      <div className="flex min-w-0 items-center gap-3"><Bot className="shrink-0 text-secondary" aria-hidden="true" /><div className="min-w-0">
        <h1 className="font-display font-semibold text-light-accent">Academic Chatbot</h1>
        <p className="text-xs text-accent/60">Learn in Arabic or English</p>
      </div></div>
      <div className="flex items-center gap-3"><StatusBadge status={serviceStatus}>{{ checking: 'Checking service', online: 'Online', offline: 'Offline', restricted: 'Access unavailable' }[serviceStatus]}</StatusBadge>
        <button type="button" onClick={clearChat} disabled={loading || uploading || historyLoading} className="chat-tool"><Trash2 size={16} aria-hidden="true" />Clear</button>
      </div>
    </header>
    {serviceStatus === 'offline' && <div role="status" className="chat-notice">
      <p>The connection is unavailable. Your questions stay here.</p>
      <button type="button" className="underline" onClick={connection.check}>Check connection</button>
    </div>}
    <div ref={messagesRef} className="chat-messages" aria-live="polite">
      {historyLoading && <p role="status">Loading your conversation…</p>}
      {!historyLoading && messages.length === 0 && <div className="chat-empty text-center">
        <BrandMark className="w-16 h-16 mx-auto mb-4" /><h2 className="font-display text-xl">What would you like to know?</h2>
        <p className="text-sm mt-2">{learner ? 'Ask an educational question, or attach your notes and saved lectures to ask about them.'
          : 'Ask an educational question, use your documents, or check your own academic progress.'}</p>
        <div className="prompt-grid">{prompts.map(prompt => <button type="button" key={prompt} dir="auto" onClick={() => { setInput(prompt); inputRef.current?.focus(); }}>{prompt}</button>)}</div>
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
    <form onSubmit={sendMessage} className="chat-composer">
      {panelOpen && mode === 'documents' && <DocumentPanel documents={documents} selected={selected} setSelected={setSelected} focusOnOpen={panelFocus}
        lectureId={lectureId} setLectureId={setLectureId}
        disabled={loading || uploading} uploading={uploading} onClose={closePanel} toggleRef={panelButtonRef}
        onUpload={file => documentOperation(() => chatbotService.upload(file))}
        onDelete={doc => documentOperation(() => chatbotService.deleteDocument(doc.id))}
        onImport={id => documentOperation(() => chatbotService.importLecture(id))} />}
      <div className="chat-toolbar">
        <select aria-label="Conversation mode" disabled={loading || uploading} value={mode} onChange={e => changeMode(e.target.value)} className="chat-mode">
          <option value="general">General tutoring and shared knowledge</option><option value="documents">My documents</option>
        </select>
        {mode === 'documents' && <button type="button" ref={panelButtonRef} className={`chat-tool ${panelOpen ? 'is-open' : ''}`}
          aria-expanded={panelOpen} aria-controls="chat-documents" onClick={() => { setPanelFocus(true); setPanelOpen(open => !open); }}>
          <Paperclip size={16} aria-hidden="true" />Documents{selected.length > 0 && <span className="chat-count">{selected.length}</span>}
        </button>}
        {mode === 'documents' && selectedDocuments.length > 0 && <ul className="chat-chips" aria-label="Selected documents">
          {selectedDocuments.map(doc => <li key={doc.id} className="chat-chip"><span dir="auto" className="truncate">{doc.title}</span>
            <button type="button" aria-label={`Remove ${doc.title}`} disabled={loading || uploading}
              onClick={() => setSelected(ids => ids.filter(id => id !== doc.id))}><X size={13} aria-hidden="true" /></button></li>)}
        </ul>}
        {mode === 'documents' && !selectedDocuments.length && !panelOpen && <span className="chat-scope">Searching your whole library</span>}
        {uploading && !panelOpen && <span role="status" className="chat-scope">Processing document…</span>}
      </div>
      <div className="chat-input-row">
        <textarea aria-label="Your question" dir="auto" ref={inputRef} value={input} onChange={e => setInput(e.target.value)} maxLength={2000} rows={1}
          placeholder="Type your question..." className="chat-input"
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); sendMessage(); } }} />
        <button aria-label="Send question" type="submit" disabled={!input.trim() || loading || uploading || historyLoading} className="chat-send"><Send size={19} aria-hidden="true" /></button>
      </div>
    </form>
  </div>;
}

const STUDENT_PROMPTS = ['Am I at risk in any of my courses?', 'Explain Newton’s second law.', 'اشرح لي مفهوم الاشتقاق'];
// Public learners have no academic record, so their suggestions stay on learning.
const LEARNER_PROMPTS = ['Explain Newton’s second law.', 'Summarise how photosynthesis works.', 'اشرح لي مفهوم الاشتقاق'];

// The personal document library, opened from the composer. It floats above the
// composer so choosing documents never pushes the conversation out of view.
function DocumentPanel({ documents, selected, setSelected, focusOnOpen, lectureId, setLectureId, disabled, uploading, onClose, toggleRef, onUpload, onDelete, onImport }) {
  const panel = useRef(null);
  const [room, setRoom] = useState(null);
  useEffect(() => { if (focusOnOpen) panel.current?.focus(); }, [focusOnOpen]);
  useLayoutEffect(() => {
    const fit = () => {
      const composer = panel.current?.parentElement?.getBoundingClientRect();
      const scroller = panel.current?.closest('#workspace-content')?.getBoundingClientRect();
      if (composer) setRoom(Math.max(160, Math.floor(composer.top - (scroller?.top ?? 0) - 12)));
    };
    fit();
    window.addEventListener('resize', fit);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    if (panel.current?.parentElement) observer?.observe(panel.current.parentElement);
    return () => { window.removeEventListener('resize', fit); observer?.disconnect(); };
  }, []);
  useEffect(() => {
    const outside = event => {
      if (panel.current?.contains(event.target) || toggleRef.current?.contains(event.target) || event.target.closest?.('.chat-toolbar')) return;
      onClose({ restoreFocus: false });
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [onClose, toggleRef]);
  return <div id="chat-documents" ref={panel} role="dialog" aria-label="Your documents" tabIndex={-1} className="chat-panel" style={room ? { maxHeight: `min(${room}px, 460px)` } : undefined}
    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); } }}>
    <div className="chat-panel-head">
      <div><p className="font-semibold text-light-accent">Your documents</p>
        <p className="text-xs text-light-accent/60">Select up to 20, or leave all unselected to search your whole library.</p></div>
      <button type="button" className="icon-button" aria-label="Close documents" onClick={() => onClose()}><X size={17} aria-hidden="true" /></button>
    </div>
    <ul className="chat-panel-list">
      {!documents.length && <li className="text-sm text-light-accent/60">No documents yet. Upload a text PDF, TXT, MD or JSON file.</li>}
      {documents.map(doc => <li key={doc.id} className="chat-doc">
        <label dir="auto"><input type="checkbox" disabled={disabled || (!selected.includes(doc.id) && selected.length >= 20)} checked={selected.includes(doc.id)}
          onChange={e => setSelected(ids => e.target.checked ? [...ids, doc.id] : ids.filter(id => id !== doc.id))} /> {doc.title}</label>
        <button type="button" className="icon-button" aria-label={`Delete ${doc.title}`} disabled={disabled} onClick={() => onDelete(doc)}><Trash2 size={15} aria-hidden="true" /></button>
      </li>)}
    </ul>
    <div className="chat-panel-foot">
      <label className={`chat-upload ${disabled ? 'is-disabled' : ''}`}><Upload size={16} aria-hidden="true" />Upload a document
        <input aria-label="Upload document" type="file" accept=".pdf,.txt,.md,.json" disabled={disabled} className="sr-only" onChange={e => {
          const file = e.target.files?.[0]; e.target.value = '';
          if (!file) return;
          if (file.size > 2 * 1024 * 1024) return toast.error('Maximum file size is 2 MB');
          onUpload(file);
        }} />
      </label>
      <span className="text-xs text-light-accent/55">Text PDF, TXT, MD or JSON, up to 2 MB.</span>
      <details className="chat-import">
        <summary>Import a saved lecture transcript</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          <input aria-label="Saved lecture job ID" value={lectureId} onChange={e => setLectureId(e.target.value)} placeholder="Saved lecture job ID" className="chat-field"
            onKeyDown={e => { if (e.key !== 'Enter') return; e.preventDefault(); if (!disabled && lectureId.trim()) onImport(lectureId.trim()); }} />
          <button type="button" className="chat-tool" disabled={disabled || !lectureId.trim()} onClick={() => onImport(lectureId.trim())}>Import my saved transcript</button>
        </div>
      </details>
      {uploading && <p role="status" className="text-xs">Processing document…</p>}
    </div>
  </div>;
}
