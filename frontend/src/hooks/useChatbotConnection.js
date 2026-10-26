import { useCallback, useEffect, useRef, useState } from 'react';
import { chatbotService } from '../services/api';

export const HEALTH_RETRY_DELAYS = [5000, 15000, 30000];

export default function useChatbotConnection() {
  const [status, setStatus] = useState('checking');
  const alive = useRef(false);
  const version = useRef(0);
  const timer = useRef(null);
  const controller = useRef(null);
  const attempt = useRef(0);
  const probeRef = useRef(null);
  const stop = useCallback(() => {
    version.current++;
    clearTimeout(timer.current);
    timer.current = null;
    controller.current?.abort();
    controller.current = null;
  }, []);
  const schedule = useCallback(() => {
    if (!alive.current || attempt.current >= HEALTH_RETRY_DELAYS.length) return;
    const delay = HEALTH_RETRY_DELAYS[attempt.current++];
    timer.current = setTimeout(() => { timer.current = null; probeRef.current?.(); }, delay);
  }, []);
  const probe = useCallback(async () => {
    stop();
    if (!alive.current) return;
    const currentVersion = version.current;
    const currentController = new AbortController();
    controller.current = currentController;
    try {
      await chatbotService.health({ signal: currentController.signal });
      if (!alive.current || currentVersion !== version.current) return;
      attempt.current = 0;
      setStatus('online');
    } catch (error) {
      if (!alive.current || currentController.signal.aborted || currentVersion !== version.current) return;
      if ([401, 403].includes(error.response?.status)) {
        setStatus('restricted');
        return;
      }
      if (error.response?.data?.code === 'account_service_unavailable') {
        setStatus('restricted');
        schedule();
        return;
      }
      setStatus('offline');
      schedule();
    } finally {
      if (controller.current === currentController) controller.current = null;
    }
  }, [schedule, stop]);
  probeRef.current = probe;
  // A chat authorized before a newer readiness/access check cannot certify
  // the result of that newer check when its delayed response arrives.
  const observe = useCallback(() => version.current, []);
  const reachable = useCallback(observation => {
    if (!alive.current || observation !== version.current) return;
    stop();
    attempt.current = 0;
    setStatus('online');
  }, [stop]);
  const unavailable = useCallback(observation => {
    if (!alive.current || observation !== version.current) return;
    stop();
    attempt.current = 0;
    setStatus('offline');
    schedule();
  }, [schedule, stop]);
  const check = useCallback(() => {
    attempt.current = 0;
    if (alive.current) setStatus('checking');
    return probe();
  }, [probe]);
  useEffect(() => {
    alive.current = true;
    probe();
    return () => { alive.current = false; stop(); };
  }, [probe, stop]);
  return { status, observe, reachable, unavailable, check };
}
