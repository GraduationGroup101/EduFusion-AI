import { interfaceErrorKey } from '../i18n/interfaceErrors';
import { useT } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { chatbotService as service } from '../services/api';
import ConfirmDialog from './ui/ConfirmDialog';

export default function SharedKnowledge() {
  const localize = useT();
  const [docs, setDocs] = useState([]), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [view, setView] = useState(null), [rename, setRename] = useState(null), [title, setTitle] = useState('');
  const [deleting, setDeleting] = useState(null), [replacement, setReplacement] = useState(null);
  const upload = useRef(null), alive = useRef(true), gate = useRef(false);
  const button = 'btn-secondary text-sm';
  const load = async () => { const { data } = await service.sharedDocuments(); if (alive.current) setDocs(data.documents || []); };
  useEffect(() => { alive.current = true; load().catch(() => { if (alive.current) setError(localize("sharedKnowledge.shared_knowledge_could_not_be_loaded")); });
    return () => { alive.current = false; }; }, []);
  const run = async (work) => {
    if (gate.current) return;
    gate.current = true;
    setBusy(true); setError('');
    try { await work(); await load(); }
    catch (e) { if (alive.current) setError(interfaceErrorKey(e, "sharedKnowledge.the_document_operation_failed_it_was")); }
    finally { gate.current = false; if (alive.current) setBusy(false); }
  };
  const receive = (event) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!file.size || file.size > 2 * 1024 * 1024 || !/\.(txt|md|json|pdf)$/i.test(file.name)) {
      setError(localize("sharedKnowledge.choose_a_nonempty_txt_md_json")); return;
    }
    run(async () => { await service.uploadShared(file, replacement?.id); setReplacement(null); setView(null); });
  };
  const download = async (doc) => {
    const { data } = await service.sharedOriginal(doc.id);
    const url = URL.createObjectURL(data); const a = document.createElement('a'); a.href = url;
    a.download = doc.filename || doc.title; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <section className="border border-border rounded-xl p-5 mb-6 space-y-4" aria-label={localize("sharedKnowledge.shared_knowledge_management")}>
    <h1 className="font-display text-xl font-bold">{localize("sharedKnowledge.shared_knowledge_base")}</h1>
    <p className="text-sm text-muted">{localize("sharedKnowledge.published_documents_are_available_to_general")}</p>
    {error && <p role="alert" className="text-red-700">{localize(error)}</p>}
    <input ref={upload} type="file" className="sr-only" aria-label={localize("sharedKnowledge.shared_knowledge_file")} accept=".txt,.md,.json,.pdf" onChange={receive}/>
    <button className={button} disabled={busy} onClick={() => { setReplacement(null); upload.current.click(); }}>{localize("sharedKnowledge.upload_shared_document")}</button>
    <p className="text-xs text-muted">{localize("sharedKnowledge.txt_md_json_or_text_pdf")}</p>
    {!docs.length && <p role="status">{localize("sharedKnowledge.the_shared_knowledge_base_is_empty")}</p>}
    {docs.map(doc => <article className="border border-border p-3 rounded-lg space-y-2" key={doc.id}>
      <h2 className="font-semibold" dir="auto">{doc.title}</h2>
      <p className="text-xs text-muted">{doc.chunks} {localize("sharedKnowledge.indexed_chunks")} {doc.size_bytes} {localize("sharedKnowledge.original_bytes")}</p>
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={busy} onClick={() => run(async () => { setView((await service.sharedDocument(doc.id)).data); })}>{localize("sharedKnowledge.view_text")}</button>
        <button className={button} disabled={busy} onClick={() => run(() => download(doc))}>{localize("sharedKnowledge.download_original")}</button>
        <button className={button} disabled={busy} onClick={() => { setRename(doc); setTitle(doc.title); }}>{localize("sharedKnowledge.rename")}</button>
        <button className={button} disabled={busy} onClick={() => { setReplacement(doc); upload.current.click(); }}>{localize("sharedKnowledge.replace_file")}</button>
        <button className={button} disabled={busy} onClick={() => setDeleting(doc)}>{localize("oralExam.delete")}</button>
      </div>
    </article>)}
    {rename && <form onSubmit={e => { e.preventDefault(); run(async () => { await service.renameShared(rename.id, title.trim()); setRename(null); }); }} className="flex flex-wrap gap-2">
      <label>{localize("sharedKnowledge.document_title")}<input aria-label={localize("sharedKnowledge.shared_document_title")} value={title} maxLength={200} onChange={e => setTitle(e.target.value)}/></label>
      <button className={button} disabled={busy || !title.trim()}>{localize("sharedKnowledge.save_title")}</button>
      <button type="button" className={button} onClick={() => setRename(null)}>{localize("visualNotesSection.cancel")}</button>
    </form>}
    {view && <section aria-label={localize("sharedKnowledge.shared_document_text")}><h2>{view.title}</h2>
      <button className={button} onClick={() => setView(null)}>{localize("sharedKnowledge.close_text")}</button>
      <pre className="whitespace-pre-wrap max-h-96 overflow-auto text-sm" dir="auto">{view.chunks.map(c => c.text).join('\n\n')}</pre>
    </section>}
    <ConfirmDialog open={!!deleting} title={localize("sharedKnowledge.delete_this_shared_document")} description={localize("sharedKnowledge.it_will_be_removed_from_general")}
      confirmLabel={localize("sharedKnowledge.delete_shared_document")} busy={busy} onCancel={() => setDeleting(null)}
      onConfirm={() => run(async () => { await service.deleteShared(deleting.id); setDeleting(null); setView(null); })}/>
  </section>;
}
