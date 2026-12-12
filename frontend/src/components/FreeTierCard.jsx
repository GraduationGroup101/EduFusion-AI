import { useEffect, useState } from 'react';
import { Gift } from 'lucide-react';
import StatusBadge from './ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useLanguage, useT } from '../i18n';
import { usageService } from '../services/api';

// Learner-facing names. Internal entries (such as paid_fallback) and any key
// not listed here are never shown.
export const FREE_FEATURES = ['general_chat', 'document_ingest', 'document_chat', 'file_quiz', 'transcript', 'lecture_chat',
  'lecture_quiz', 'study_preparation', 'study_chat', 'study_quiz', 'visual_notes', 'oral_session'];
const known = new Set(FREE_FEATURES);
const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : 0);

function renewalDate(value, lang) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(date);
}

/** Read-only monthly free-plan summary. Renders nothing unless the account is in the free-plan cohort. */
export default function FreeTierCard() {
  const t = useT();
  const { lang } = useLanguage();
  const user = useAuth()?.user;
  const learnerId = user?.role === 'learner' ? user.id : null;
  // The response is kept with the account it belongs to, so a switched
  // account never sees the previous account's summary.
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (learnerId == null) return undefined;
    let active = true;
    Promise.resolve().then(() => usageService.free())
      .then(({ data }) => { if (active) setLoaded({ id: learnerId, data }); })
      .catch(() => { if (active) setLoaded(null); });
    return () => { active = false; };
  }, [learnerId]);

  const usage = learnerId != null && loaded?.id === learnerId ? loaded.data : null;
  if (!['assigned', 'pending'].includes(usage?.status)) return null;

  const heading = <h2 id="free-tier-heading" className="flex items-center gap-2 font-semibold text-light-accent">
    <Gift className="h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />{t('freeTier.title')}
  </h2>;
  if (usage.status === 'pending') {
    return <section aria-labelledby="free-tier-heading" className="glass space-y-2 rounded-2xl p-5">
      {heading}
      <p className="text-sm text-light-accent/60">{t('freeTier.pending')}</p>
    </section>;
  }

  const features = (Array.isArray(usage.features) ? usage.features : []).filter((item) => known.has(item?.feature));
  const open = features.filter((item) => count(item.limit) > 0);
  const closed = features.filter((item) => count(item.limit) === 0);
  const renews = renewalDate(usage.renews_at, lang);
  const separator = lang === 'ar' ? '، ' : ', ';
  return (
    <section aria-labelledby="free-tier-heading" className="glass space-y-3 rounded-2xl p-5">
      {heading}
      {!open.length && <div className="space-y-1 text-sm text-light-accent/60">
        <p>{t('freeTier.notOpen')}</p>
        <p>{t('freeTier.stillWorks')}</p>
      </div>}
      {open.length > 0 && <ul className="space-y-2 text-sm">
        {open.map((item) => (
          <li key={item.feature} className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-light-accent">{t(`freeTier.feature.${item.feature}`)}</span>
            <span className="text-light-accent/60">{t('freeTier.used', { used: count(item.used), limit: count(item.limit) })}</span>
            {count(item.pending) > 0 && <span className="text-light-accent/60">{t('freeTier.pendingCount', { pending: count(item.pending) })}</span>}
            {!item.available && <StatusBadge status="neutral">{t('freeTier.unavailableNow')}</StatusBadge>}
          </li>
        ))}
      </ul>}
      {closed.length > 0 && <p className="text-sm text-light-accent/60">
        <StatusBadge status="neutral">{t('freeTier.notYet')}</StatusBadge>{' '}
        {closed.map((item) => t(`freeTier.feature.${item.feature}`)).join(separator)}
      </p>}
      {renews && <p className="text-xs text-light-accent/50">{t('freeTier.renews', { date: renews })}</p>}
    </section>
  );
}
