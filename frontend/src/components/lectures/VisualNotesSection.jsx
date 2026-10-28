import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, BookOpenText, ExternalLink, Loader2, RefreshCw, RotateCcw, X, Youtube } from 'lucide-react';
import { lectureVisualService as service } from '../../services/api';

const button = 'inline-flex items-center gap-2 border border-border px-3 py-2 text-sm hover:border-accent disabled:opacity-40';
const ACTIVE = ['queued', 'processing', 'awaiting_approval', 'approved'];
const POLL_MS = 6000;
// The stages LectureScribe reports while it makes the notes, in the student's words.
const STAGES = {
  download: 'Downloading the video',
  transcribe: 'Writing out what the lecturer says',
  slides: 'Finding the slides',
  align: 'Matching the speech to the slides',
  estimate: 'Planning the explanation',
  analysis: 'Explaining each slide',
  publish: 'Saving the notes',
  pdf: 'Printing the PDF',
  cleanup: 'Finishing',
};
const errorOf = (error, fallback) => error?.response?.data?.error || fallback;
const titleOf = (r) => r.title || r.url;

function stateText(r) {
  if (r.status === 'done') return 'Ready';
  if (r.status === 'failed') return 'Stopped';
  if (r.status === 'cancelled') return 'Cancelled';
  if (r.status === 'queued') return 'Waiting in the queue';
  if (r.status === 'awaiting_approval' || r.status === 'approved') return 'Waiting to explain the slides';
  return STAGES[r.stage] || 'Working on it';
}

/** Visual study notes: a YouTube lecture becomes the lecturer's explanation written out, beside the slides he
 *  explained on (lettered to match the text), with takeaways, questions and a PDF. Shown only where the server
 *  has them switched on. */
export default function VisualNotesSection() {
  const [status, setStatus] = useState(null);
  const [requests, setRequests] = useState([]);
  const [url, setUrl] = useState('');
  const [language, setLanguage] = useState('auto');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(null);
  const alive = useRef(true);

  const load = useCallback(async () => {
    try {
      const { data } = await service.status();
      if (!alive.current) return;
      setStatus(data);
      if (data.enabled) {
        const list = await service.list();
        if (alive.current) setRequests(list.data.requests || []);
      }
    } catch (failure) {
      if (alive.current) setStatus((current) => current || { enabled: false, error: errorOf(failure, '') });
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    load();
    return () => { alive.current = false; };
  }, [load]);

  const working = requests.some((r) => ACTIVE.includes(r.status));
  useEffect(() => {
    if (!working) return undefined;
    const timer = setInterval(() => { if (!document.hidden) load(); }, POLL_MS);
    return () => clearInterval(timer);
  }, [working, load]);

  const submit = async (event) => {
    event.preventDefault();
    if (!url.trim()) { setError('Paste a YouTube lecture link.'); return; }
    setBusy(true);
    setError('');
    try {
      await service.create({ youtube_url: url.trim(), language });
      setUrl('');
      await load();
    } catch (failure) { setError(errorOf(failure, 'The lecture could not be added. Try again.')); }
    finally { setBusy(false); }
  };

  const act = async (fn, r) => {
    setError('');
    try { await fn(r.id); await load(); } catch (failure) { setError(errorOf(failure, 'That did not work. Try again.')); }
  };

  // The tab is opened on the click itself (a tab opened later is blocked), then sent to the notes once they are
  // assembled for this account.
  const open = async (r) => {
    const tab = window.open('', '_blank');
    setOpening(r.id);
    setError('');
    try {
      let { data: job } = await service.open(r.video_id);
      for (let i = 0; i < 60 && !['completed', 'failed'].includes(job.status); i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        ({ data: job } = await service.job(job.id));
      }
      if (job.status !== 'completed') throw Object.assign(new Error(), { response: { data: { error: job.error || 'The notes could not be opened.' } } });
      if (tab) tab.location.href = service.readerUrl(job.id);
      else window.location.href = service.readerUrl(job.id);
    } catch (failure) {
      tab?.close();
      setError(errorOf(failure, 'The notes could not be opened. Try again.'));
    } finally { setOpening(null); }
  };

  if (!status?.enabled) return null;
  return (
    <section className="glass glow-border p-5 md:p-6 space-y-5" aria-labelledby="visual-notes-title">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id="visual-notes-title" className="font-display text-xl font-semibold flex items-center gap-2">
            <BookOpenText size={20} aria-hidden="true" />Visual study notes
          </h2>
          <p className="text-sm text-light-accent/60 mt-1 max-w-2xl">
            The lecturer&apos;s explanation written out beside the slides he explained on, lettered to match the text, with
            key takeaways, review questions and a PDF. Lectures with slides work best.
          </p>
        </div>
        <button type="button" className={button} onClick={load} aria-label="Refresh visual notes"><RefreshCw size={16} /></button>
      </header>

      <form onSubmit={submit} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-end">
        <label className="block text-sm font-semibold text-light-accent">YouTube lecture URL
          <span className="relative mt-2 block">
            <Youtube className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-red-500" aria-hidden="true" />
            <input type="url" inputMode="url" dir="ltr" autoComplete="off" value={url} placeholder="https://www.youtube.com/watch?v=..."
              onChange={(event) => { setUrl(event.target.value); setError(''); }}
              className="w-full h-12 border border-border bg-white pl-12 pr-4 text-sm font-normal outline-none focus:border-secondary" />
          </span>
        </label>
        <label className="block text-sm font-semibold text-light-accent">Lecture language
          <select value={language} onChange={(event) => setLanguage(event.target.value)} className="mt-2 block h-12 w-full border border-border bg-white px-3 text-sm font-normal">
            <option value="auto">Detect automatically</option>
            <option value="ar">Arabic — العربية</option>
            <option value="en">English</option>
          </select>
        </label>
        <button type="submit" disabled={busy} className="inline-flex h-12 items-center justify-center gap-2 bg-secondary px-6 text-sm font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed">
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <BookOpenText size={16} aria-hidden="true" />}Make visual notes
        </button>
      </form>

      {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{error}
      </p>}
      {working && !status.worker_online && <p role="status" className="text-sm bg-amber-50 p-3">
        Processing is paused on the server right now. Your lecture waits in the queue and starts on its own.
      </p>}

      {requests.length ? <ul className="divide-y divide-border border-y border-border">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p dir="auto" className="font-semibold break-words">{titleOf(r)}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-light-accent/70">
                {ACTIVE.includes(r.status) && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
                {stateText(r)}
              </p>
              {r.status === 'failed' && r.error && <p className="mt-1 text-xs text-red-700 break-words">{r.error}</p>}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {r.status === 'done' && <button type="button" className={button} disabled={opening === r.id} onClick={() => open(r)}>
                {opening === r.id ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <ExternalLink size={15} aria-hidden="true" />}Open notes
              </button>}
              {r.status === 'failed' && <button type="button" className={button} onClick={() => act(service.retry, r)}><RotateCcw size={15} aria-hidden="true" />Try again</button>}
              {['queued', 'awaiting_approval'].includes(r.status) && <button type="button" className={button} onClick={() => act(service.cancel, r)}><X size={15} aria-hidden="true" />Cancel</button>}
            </div>
          </li>
        ))}
      </ul> : <p className="text-sm text-light-accent/60">Paste a lecture above. Making the notes takes about 5 to 15 minutes; you can leave this page.</p>}
    </section>
  );
}
