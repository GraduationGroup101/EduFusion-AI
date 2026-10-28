import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Building2, FileQuestion, MessageSquare, Mic, TrendingUp, Youtube } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatusBadge from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useLanguage, useT } from '../i18n';

const TOOLS = [
  { path: '/dashboard/chatbot', icon: MessageSquare, key: 'learner.home.chatbot' },
  { path: '/dashboard/lecturescribe', icon: Youtube, key: 'learner.home.lecturescribe' },
  { path: '/dashboard/oral-exam', icon: Mic, key: 'learner.home.oral' },
  { path: '/dashboard/question-gen', icon: FileQuestion, key: 'learner.home.quiz' },
];

// A public learner's dashboard: the tools they can use, and EduPredict shown
// for what it is (an institutional feature) rather than hidden.
export default function LearnerHome() {
  const t = useT();
  const { dir, lang } = useLanguage();
  const { user } = useAuth();
  return (
    <div dir={dir} lang={lang} className="space-y-6 p-6">
      <PageHeader title={t('learner.home.title', { name: user?.display_name || '' })} description={t('learner.home.subtitle')}>
        <StatusBadge status="neutral">{t('account.role.learner')}</StatusBadge>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map(({ path, icon: Icon, key }, index) => (
          <motion.div key={path} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * index }}>
            <Link to={path} className="glass group flex h-full items-start gap-4 rounded-2xl p-5 transition-colors hover:border-secondary/40">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10">
                <Icon className="h-5 w-5 text-secondary" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-light-accent">{t(`${key}.title`)}</span>
                <span className="mt-1 block text-sm leading-relaxed text-light-accent/60">{t(`${key}.body`)}</span>
              </span>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-light-accent/30 transition-colors group-hover:text-secondary rtl:rotate-180" aria-hidden="true" />
            </Link>
          </motion.div>
        ))}
      </div>
      <Link to="/dashboard/edupredict" className="glass glow-border flex flex-wrap items-center gap-4 rounded-2xl p-5">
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
      </Link>
    </div>
  );
}
