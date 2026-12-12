import { useCallback, useEffect, useRef, useState } from 'react';

// Polling skips slow requests. A manual refresh after a mutation supersedes
// stale reads, including those started in a different page or library scope.
export function useLectureRefresh(read, intervalMs) {
  const [busy, setBusy] = useState(false);
  const active = useRef(null);
  const refresh = useCallback(async () => {
    const owner = active.current;
    if (!owner) return;
    const token = Symbol();
    owner.pending = token;
    const current = () => active.current === owner && owner.pending === token;
    setBusy(true);
    try {
      await owner.read(current);
    } finally {
      if (current()) {
        owner.pending = null;
        setBusy(false);
      }
    }
  }, []);

  useEffect(() => {
    active.current = { read };
    refresh();
    return () => { active.current = null; };
  }, [read, refresh]);

  useEffect(() => {
    if (!intervalMs) return;
    const timer = setInterval(() => {
      if (!document.hidden && !active.current?.pending) refresh();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs, refresh]);

  return { refresh, busy };
}
