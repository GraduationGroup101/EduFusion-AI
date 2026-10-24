import { useEffect, useRef, useState } from 'react';
import { chatbotService as service } from '../services/api';
import ConfirmDialog from './ui/ConfirmDialog';

export default function SharedKnowledge() {
  const [docs, setDocs] = useState([]), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [view, setView] = useState(null), [rename, setRename] = useState(null), [title, setTitle] = useState('');
  const [deleting, setDeleting] = useState(null), [replacement, setReplacement] = useState(null);
  const upload = useRef(null), alive = useRef(true), gate = useRef(false);
  const button = 'btn-secondary text-sm';
  const load = async () => { const { data } = await service.sharedDocuments(); if (alive.current) setDocs(data.documents || []); };
  useEffect(() => { alive.current = true; load().catch(() => { if (alive.current) setError('Shared knowledge could not be loaded.'); });
    return () => { alive.current = false; }; }, []);
  const run = async (work) => {
    if (gate.current) return;
    gate.current = true;
    setBusy(true); setError('');
    try { await work(); await load(); }
    catch (e) { if (alive.current) setError(e.response?.data?.error || 'The document operation failed. It was not retried.'); }
    finally { gate.current = false; if (alive.current) setBusy(false); }
  };
  const receive = (event) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!file.size || file.size > 2 * 1024 * 1024 || !/\.(txt|md|json|pdf)$/i.test(file.name)) {
      setError('Choose a nonempty TXT, MD, JSON or text PDF up to 2 MiB.'); return;
    }
    run(async () => { await service.uploadShared(file, replacement?.id); setReplacement(null); setView(null); });
  };
  const download = async (doc) => {
    const { data } = await service.sharedOriginal(doc.id);
    const url = URL.createObjectURL(data); const a = document.createElement('a'); a.href = url;
    a.download = doc.filename || doc.title; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <section className="border border-border rounded-xl p-5 mb-6 space-y-4" aria-label="Shared knowledge management">
    <h1 className="font-display text-xl font-bold">Shared Knowledge Base</h1>
    <p className="text-sm text-muted">Published documents are available to general Chatbot conversations for all signed-in users. Student private documents stay separate.</p>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <input ref={upload} type="file" className="sr-only" aria-label="Shared knowledge file" accept=".txt,.md,.json,.pdf" onChange={receive}/>
    <button className={button} disabled={busy} onClick={() => { setReplacement(null); upload.current.click(); }}>Upload shared document</button>
    <p className="text-xs text-muted">TXT, MD, JSON or text PDF · up to 2 MiB · processing uses the configured embedding provider.</p>
    {!docs.length && <p role="status">The shared knowledge base is empty. Upload a document to make it available to general chat.</p>}
    {docs.map(doc => <article className="border border-border p-3 rounded-lg space-y-2" key={doc.id}>
      <h2 className="font-semibold" dir="auto">{doc.title}</h2>
      <p className="text-xs text-muted">{doc.chunks} indexed chunks · {doc.size_bytes} original bytes</p>
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={busy} onClick={() => run(async () => { setView((await service.sharedDocument(doc.id)).data); })}>View text</button>
        <button className={button} disabled={busy} onClick={() => run(() => download(doc))}>Download original</button>
        <button className={button} disabled={busy} onClick={() => { setRename(doc); setTitle(doc.title); }}>Rename</button>
        <button className={button} disabled={busy} onClick={() => { setReplacement(doc); upload.current.click(); }}>Replace file</button>
        <button className={button} disabled={busy} onClick={() => setDeleting(doc)}>Delete</button>
      </div>
    </article>)}
    {rename && <form onSubmit={e => { e.preventDefault(); run(async () => { await service.renameShared(rename.id, title.trim()); setRename(null); }); }} className="flex flex-wrap gap-2">
      <label>Document title<input aria-label="Shared document title" value={title} maxLength={200} onChange={e => setTitle(e.target.value)}/></label>
      <button className={button} disabled={busy || !title.trim()}>Save title</button>
      <button type="button" className={button} onClick={() => setRename(null)}>Cancel</button>
    </form>}
    {view && <section aria-label="Shared document text"><h2>{view.title}</h2>
      <button className={button} onClick={() => setView(null)}>Close text</button>
      <pre className="whitespace-pre-wrap max-h-96 overflow-auto text-sm" dir="auto">{view.chunks.map(c => c.text).join('\n\n')}</pre>
    </section>}
    <ConfirmDialog open={!!deleting} title="Delete this shared document?" description="It will be removed from general Chatbot retrieval. Private student documents are unaffected."
      confirmLabel="Delete shared document" busy={busy} onCancel={() => setDeleting(null)}
      onConfirm={() => run(async () => { await service.deleteShared(deleting.id); setDeleting(null); setView(null); })}/>
  </section>;
}
