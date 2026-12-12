import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Compass, FileQuestion, MessageSquare, Mic, TrendingUp, Youtube } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatusBadge from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useLearnerTour } from '../components/onboarding/LearnerTour';
import { useLanguage, useT } from '../i18n';
import { BetaStatus } from '../components/beta/BetaSummary';
import { useBeta } from '../components/beta/BetaContext';
import FreeTierCard from '../components/FreeTierCard';

// The same learning path as the sidebar: lecture, questions, practice, oral.
export const LEARNER_PATH = [
  { path: '/dashboard/lecturescribe', icon: Youtube, key: 'learner.home.lecturescribe', tour: 'lecturescribe', capability: 'lecture_source' },
  { path: '/dashboard/chatbot', icon: MessageSquare, key: 'learner.home.chatbot', tour: 'chatbot', capability: 'general_chat' },
  { path: '/dashboard/question-gen', icon: FileQuestion, key: 'learner.home.quiz', tour: 'quiz', capability: 'question_generator' },
  { path: '/dashboard/oral-exam', icon: Mic, key: 'learner.home.oral', tour: 'oral', capability: 'oral_session' },
];

// A public learner's dashboard: their learning path, and EduPredict shown for
// what it is (an institutional feature) rather than hidden.
export default function LearnerHome() {
  const t = useT();
  const { dir, lang } = useLanguage();
  const { user } = useAuth();
  const tour = useLearnerTour();
  const beta = useBeta();
  const trial = user?.early_access_trial;
  return (
    <div dir={dir} lang={lang} className="space-y-6 p-6">
      <div data-tour="welcome">
        <PageHeader title={t('learner.home.title', { name: user?.display_name || '' })} description={t('learner.home.subtitle')}>
          <StatusBadge status="neutral">{t('account.role.learner')}</StatusBadge>
          {tour && <button type="button" onClick={tour.start} className="button-outline inline-flex items-center gap-2">
            <Compass className="h-4 w-4" aria-hidden="true" />{t('tour.take')}
          </button>}
        </PageHeader>
      </div>
      {trial && <BetaStatus />}
      <FreeTierCard />
      <section aria-labelledby="learning-path-heading">
        <h2 id="learning-path-heading" className="mb-3 font-semibold text-light-accent">{t('learner.home.path')}</h2>
        <ol className="learning-path">
          {LEARNER_PATH.map(({ path, icon: Icon, key, tour: target, capability }, index) => (
            <li key={path}>
              <Link to={path} className="learning-step glass group" data-tour={target}>
                <span className="learning-step-number" aria-hidden="true">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-semibold text-light-accent">
                    <Icon className="h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                    <span className="sr-only">{t('learner.home.stepLabel', { n: index + 1 })} </span>{t(`${key}.title`)}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-light-accent/60">{t(trial && capability==='lecture_source' ? 'bc.scribeLimit' : `${key}.body`)}</span>
                  {trial && !beta?.data?.tools?.[capability]?.new_work_enabled && (
                    <span className="mt-1 block text-sm text-light-accent/60">{t('ea.trialUnavailable')}</span>
                  )}
                </span>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-light-accent/30 transition-colors group-hover:text-secondary rtl:rotate-180" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </section>
      {!trial && <Link to="/dashboard/edupredict" data-tour="edupredict" className="glass flex flex-wrap items-center gap-4 rounded-2xl border-dashed p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10">
          <TrendingUp className="h-5 w-5 text-accent" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 font-semibold text-light-accent">
            EduPredict
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2 py-0.5 text-xs font-semibold text-secondary">
              <Building2 className="h-3 w-3" aria-hidden="true" />{t('edupredict.badge')}
            </span>
          </span>
          <span className="mt-1 block text-sm text-light-accent/60">{t('learner.home.edupredict')}</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-light-accent/40 rtl:rotate-180" aria-hidden="true" />
      </Link>}
    </div>
  );
}
