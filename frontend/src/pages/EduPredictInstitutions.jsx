import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Building2, LineChart, ShieldCheck, Sparkles, TrendingUp, Users } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatusBadge from '../components/ui/StatusBadge';
import { useLanguage, useT } from '../i18n';

// A course timeline whose risk line falls after an early alert, drawn in the
// brand colours. Decorative: the text beside it carries the meaning.
function AnalyticsIllustration() {
  return (
    <svg viewBox="0 0 360 240" className="h-auto w-full" aria-hidden="true" focusable="false">
      <rect x="12" y="16" width="336" height="208" rx="20" className="fill-surface stroke-border" strokeWidth="1.5" />
      <rect x="32" y="36" width="96" height="10" rx="5" className="fill-secondary/25" />
      <rect x="32" y="54" width="60" height="8" rx="4" className="fill-light-accent/10" />
      {[0, 1, 2, 3].map((row) => (
        <line key={row} x1="32" x2="328" y1={96 + row * 30} y2={96 + row * 30} className="stroke-border" strokeDasharray="4 6" />
      ))}
      <path d="M32 116 C 70 108, 96 92, 132 100 S 176 150, 206 156 S 270 176, 328 180" fill="none" className="stroke-accent/70" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 186 C 80 176, 120 168, 160 150 S 250 112, 328 96" fill="none" className="stroke-secondary" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M32 186 C 80 176, 120 168, 160 150 S 250 112, 328 96 L 328 196 L 32 196 Z" className="fill-secondary/10" />
      <circle cx="132" cy="100" r="9" className="fill-accent/15" />
      <circle cx="132" cy="100" r="4.5" className="fill-accent" />
      <line x1="132" x2="132" y1="110" y2="196" className="stroke-accent/50" strokeDasharray="3 4" />
      <g transform="translate(142 66)">
        <rect width="78" height="24" rx="12" className="fill-accent/10" />
        <circle cx="13" cy="12" r="4" className="fill-accent" />
        <rect x="23" y="9" width="44" height="6" rx="3" className="fill-accent/40" />
      </g>
      <circle cx="328" cy="96" r="6" className="fill-secondary" />
      <g transform="translate(262 32)">
        <rect width="66" height="40" rx="10" className="fill-secondary/10" />
        <rect x="10" y="10" width="28" height="6" rx="3" className="fill-secondary/50" />
        <rect x="10" y="22" width="46" height="8" rx="4" className="fill-secondary" />
      </g>
    </svg>
  );
}

const FEATURES = [
  [TrendingUp, 'edupredict.feature.early'],
  [LineChart, 'edupredict.feature.scenarios'],
  [Users, 'edupredict.feature.advisors'],
];

// What a public learner sees for EduPredict: what it does and who it is for.
// The backend refuses every prediction request from these accounts.
export default function EduPredictInstitutions() {
  const t = useT();
  const { dir, lang } = useLanguage();
  return (
    <div dir={dir} lang={lang} className="space-y-6">
      <PageHeader title="EduPredict" icon={TrendingUp} description={t('edupredict.subtitle')}>
        <StatusBadge status="neutral">{t('edupredict.badge')}</StatusBadge>
      </PageHeader>

      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="glass glow-border grid items-center gap-8 rounded-2xl p-6 md:grid-cols-2 md:p-8" aria-labelledby="edupredict-heading">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />{t('edupredict.badge')}
          </span>
          <h2 id="edupredict-heading" className="mt-4 font-display text-2xl font-bold leading-tight text-light-accent md:text-3xl">{t('edupredict.title')}</h2>
          <p className="mt-3 text-sm leading-relaxed text-light-accent/65">{t('edupredict.body')}</p>
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-surface-2/60 px-3 py-2.5 text-xs leading-relaxed text-light-accent/60">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />{t('edupredict.privacy')}
          </p>
        </div>
        <AnalyticsIllustration />
      </motion.section>

      <div className="grid gap-4 md:grid-cols-3">
        {FEATURES.map(([Icon, key], index) => (
          <motion.section key={key} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * (index + 1) }}
            className="glass rounded-2xl p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10">
              <Icon className="h-5 w-5 text-secondary" aria-hidden="true" />
            </span>
            <h3 className="mt-4 font-semibold text-light-accent">{t(`${key}.title`)}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-light-accent/60">{t(`${key}.body`)}</p>
          </motion.section>
        ))}
      </div>

      <section className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <p className="font-semibold text-light-accent">{t('edupredict.meanwhile.title')}</p>
            <p className="mt-1 text-sm text-light-accent/60">{t('edupredict.meanwhile.body')}</p>
          </div>
        </div>
        <Link to="/dashboard/oral-exam" className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2.5 text-sm font-semibold text-white">
          {t('edupredict.meanwhile.cta')}<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
