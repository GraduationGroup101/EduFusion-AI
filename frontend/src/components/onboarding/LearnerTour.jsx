import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useLanguage, useT } from '../../i18n';

// Bump when the steps change enough that learners should see the tour again.
export const TOUR_VERSION = 1;
export const tourKey = (userId) => `edufusion:learner-tour:v${TOUR_VERSION}:${userId}`;

// Each step points at real interface elements (data-tour attributes), in order
// of preference. The tour only points: it never navigates, uploads or submits.
export const TOUR_STEPS = [
  { id: 'welcome', targets: ['welcome', 'dashboard'] },
  { id: 'lecturescribe', targets: ['lecturescribe'] },
  { id: 'chatbot', targets: ['chatbot'] },
  { id: 'quiz', targets: ['quiz'] },
  { id: 'oral', targets: ['oral'] },
  { id: 'edupredict', targets: ['edupredict'] },
];

const readState = (userId) => {
  try { return JSON.parse(localStorage.getItem(tourKey(userId)) || 'null'); } catch { return null; }
};
const saveState = (userId, outcome) => {
  try { localStorage.setItem(tourKey(userId), JSON.stringify({ outcome, at: new Date().toISOString() })); } catch { /* The tour may show again. */ }
};

// Visible means laid out, not hidden, on screen and not in an inert region
// other than #root, which the tour itself makes inert (a closed mobile drawer
// is inert and off-canvas, so its links do not count).
const visible = (element) => {
  if (!element || element.closest('[inert]:not(#root)')) return false;
  const rect = element.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1 || rect.right <= 0 || rect.left >= window.innerWidth) return false;
  return getComputedStyle(element).visibility !== 'hidden';
};
const find = (name) => [...document.querySelectorAll(`[data-tour="${name}"]`)].find(visible) || null;
const resolveTarget = (step) => {
  for (const name of step.targets) {
    const element = find(name);
    if (element) return { element, viaMenu: false };
  }
  // On phones the navigation lives behind the menu button; the dashboard cards
  // (also marked) are found first when they are on the page.
  const menu = step.id === 'welcome' ? null : find('menu');
  return menu ? { element: menu, viaMenu: true } : { element: null, viaMenu: false };
};

const TourContext = createContext(null);
/** The learner tour controls, or null for anyone who is not a public learner. */
export const useLearnerTour = () => useContext(TourContext);

export function LearnerTourProvider({ enabled, user, children }) {
  const [index, setIndex] = useState(null);
  const { pathname } = useLocation();
  const userId = enabled ? user?.id : null;
  const autoChecked = useRef(null);

  const start = useCallback(() => setIndex(0), []);
  const close = useCallback((outcome) => {
    if (userId != null) saveState(userId, outcome);
    setIndex(null);
  }, [userId]);

  // First visit to the dashboard, once per learner and tour version.
  useEffect(() => {
    if (userId == null || pathname !== '/dashboard' || autoChecked.current === userId) return undefined;
    if (readState(userId)) { autoChecked.current = userId; return undefined; }
    // Marked only when it opens, so a re-run effect (StrictMode) still opens it.
    const timer = setTimeout(() => { autoChecked.current = userId; setIndex(0); }, 450);
    return () => clearTimeout(timer);
  }, [userId, pathname]);

  // A different account never inherits an open tour.
  useEffect(() => { setIndex(null); }, [userId]);

  const value = useMemo(() => (userId != null ? { start, open: index != null } : null), [userId, start, index]);
  return (
    <TourContext.Provider value={value}>
      {children}
      {userId != null && index != null && (
        <TourStep index={index} onIndex={setIndex} onClose={close} />
      )}
    </TourContext.Provider>
  );
}

const PAD = 6;
const GAP = 14;
const EDGE = 16;

function TourStep({ index, onIndex, onClose }) {
  const t = useT();
  const { dir, lang } = useLanguage();
  const step = TOUR_STEPS[index];
  const last = index === TOUR_STEPS.length - 1;
  const card = useRef(null);
  const heading = useRef(null);
  const returnFocus = useRef(null);
  const [layout, setLayout] = useState({ spot: null, position: null, viaMenu: false });

  const measure = useCallback(() => {
    const { element, viaMenu } = resolveTarget(step);
    const width = window.innerWidth;
    const height = window.innerHeight;
    const box = card.current?.getBoundingClientRect() || { width: Math.min(340, width - 2 * EDGE), height: 220 };
    if (!element) {
      setLayout({ spot: null, viaMenu: false, position: { top: Math.max(EDGE, (height - box.height) / 2), left: Math.max(EDGE, (width - box.width) / 2) } });
      return;
    }
    const rect = element.getBoundingClientRect();
    const spot = { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + 2 * PAD, height: rect.height + 2 * PAD };
    const clampTop = (value) => Math.max(EDGE, Math.min(value, height - box.height - EDGE));
    const clampLeft = (value) => Math.min(Math.max(EDGE, value), width - box.width - EDGE);
    let position;
    if (spot.left + spot.width + GAP + box.width <= width - EDGE) position = { top: clampTop(spot.top), left: spot.left + spot.width + GAP };
    else if (spot.left - GAP - box.width >= EDGE) position = { top: clampTop(spot.top), left: spot.left - GAP - box.width };
    else if (spot.top + spot.height + GAP + box.height <= height - EDGE) position = { top: spot.top + spot.height + GAP, left: clampLeft(spot.left) };
    else if (spot.top - GAP - box.height >= EDGE) position = { top: spot.top - GAP - box.height, left: clampLeft(spot.left) };
    // No side has room (a very short screen): use the larger gap and stay on screen.
    else position = { top: clampTop(height - spot.top - spot.height >= spot.top ? spot.top + spot.height + GAP : spot.top - GAP - box.height), left: clampLeft(spot.left) };
    setLayout({ spot, position, viaMenu });
  }, [step]);

  useLayoutEffect(() => {
    const { element } = resolveTarget(step);
    element?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    measure();
    // Measure again once the card has its real size.
    const frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [step, measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [measure]);

  // The rest of the page is inert while the tour is open; focus comes back after.
  useEffect(() => {
    returnFocus.current = document.activeElement;
    const root = document.getElementById('root');
    root?.setAttribute('inert', '');
    return () => {
      root?.removeAttribute('inert');
      const previous = returnFocus.current;
      const target = previous && previous !== document.body && visible(previous)
        ? previous : find('menu') || document.getElementById('workspace-content');
      target?.focus?.();
    };
  }, []);
  useEffect(() => { heading.current?.focus(); }, [index]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose('dismissed'); return; }
      if (event.key !== 'Tab' || !card.current) return;
      const items = [...card.current.querySelectorAll('button:not([disabled])')];
      if (!items.length) return;
      const first = items[0];
      const final = items[items.length - 1];
      const inside = card.current.contains(document.activeElement);
      if (!inside) { event.preventDefault(); (event.shiftKey ? final : first).focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) { event.preventDefault(); final.focus(); }
      else if (!event.shiftKey && document.activeElement === final) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const titleId = `tour-title-${step.id}`;
  const bodyId = `tour-body-${step.id}`;
  return createPortal(
    <div className="tour-layer">
      {layout.spot
        ? <div className="tour-spotlight" style={layout.spot} aria-hidden="true" />
        : <div className="tour-backdrop" aria-hidden="true" />}
      <div ref={card} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId} dir={dir} lang={lang}
        className="tour-card" style={layout.position || { visibility: 'hidden' }}>
        <div className="tour-card-head">
          <p className="tour-progress">{t('tour.step', { n: index + 1, total: TOUR_STEPS.length })}</p>
          <button type="button" className="tour-close" onClick={() => onClose('dismissed')} aria-label={t('tour.close')}><X size={16} aria-hidden="true" /></button>
        </div>
        <h2 id={titleId} ref={heading} tabIndex={-1} className="tour-title">{t(`tour.${step.id}.title`)}</h2>
        <p id={bodyId} className="tour-body">
          {t(`tour.${step.id}.body`)}
          {layout.viaMenu && <span className="tour-hint"> {t('tour.menuHint')}</span>}
        </p>
        <ol className="tour-dots" aria-hidden="true">
          {TOUR_STEPS.map((item, position) => <li key={item.id} className={position === index ? 'is-current' : position < index ? 'is-done' : ''} />)}
        </ol>
        <div className="tour-actions">
          {index === 0
            ? <button type="button" className="tour-quiet" onClick={() => onClose('dismissed')}>{t('tour.skip')}</button>
            : <button type="button" className="tour-quiet" onClick={() => onIndex(index - 1)}>{t('tour.back')}</button>}
          <button type="button" className="tour-primary" onClick={() => (last ? onClose('completed') : onIndex(index + 1))}>
            {last ? t('tour.finish') : t('tour.next')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
