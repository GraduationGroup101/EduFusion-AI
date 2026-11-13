import { Suspense, useRef, useState } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { Menu, ChevronRight, ShieldCheck } from "lucide-react";
import Sidebar from "./Sidebar";
import Brand from "../Brand";
import BrandedLoader from "../ui/BrandedLoader";
import ErrorBoundary from "../ui/ErrorBoundary";
import { useAuth } from "../../context/AuthContext";
import { LearnerTourProvider } from "../onboarding/LearnerTour";
import {BetaProvider} from '../beta/BetaContext';
import { LanguageToggle, useT, useLanguage } from '../../i18n';

const titles = {
  "/dashboard": "nav.overview",
  "/dashboard/chatbot": "nav.chatbot",
  "/dashboard/my-prediction": "nav.predict",
  "/dashboard/ai-tool": "nav.predict",
  "/dashboard/edupredict": "nav.predict",
  "/dashboard/question-gen": "nav.quiz",
  "/dashboard/lecturescribe": "nav.lecture",
  "/dashboard/oral-exam": "nav.oral",
  "/dashboard/account": "nav.security",
  "/dashboard/admin/at-risk": "nav.atRisk",
  "/dashboard/admin/clock": "nav.clock",
  "/dashboard/admin/chatbot-files": "nav.chatbot",
};
export default function DashboardLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef(null);
  const { pathname } = useLocation();
  const { user } = useAuth();
  const t=useT(),{lang,dir}=useLanguage();const isBeta=Boolean(user?.beta_participant_id);
  const betaTitles={'/dashboard':'bc.account','/dashboard/beta':'bc.account','/dashboard/chatbot':'nav.chatbot','/dashboard/question-gen':'bc.feature.document_generation','/dashboard/lecturescribe':'bc.scribe','/dashboard/oral-exam':'bc.oral','/dashboard/account':'bc.security'};
  const route = pathname.replace(/\/+$/, '');
  if (user?.early_access_trial && !['/dashboard', '/dashboard/beta', '/dashboard/chatbot', '/dashboard/lecturescribe', '/dashboard/youtube', '/dashboard/question-gen', '/dashboard/oral-exam'].includes(route)) {
    return <Navigate to="/dashboard" replace />;
  }
  const title = route === '/dashboard/admin/beta' ? t('beta.admin')
    : route === '/dashboard/admin/beta-feedback' ? t('bfa.title')
    : route === '/dashboard/admin/beta-reports' ? t('nav.betaReports')
    : t((isBeta && (!user?.early_access_trial || route==='/dashboard/beta') && betaTitles[route]) || titles[route] || 'nav.overview');
  return (
    // The tour exists only for public learners; other roles never mount it.
    <LearnerTourProvider enabled={user?.role === "learner"&&!user?.beta_participant_id} user={user}>
    <BetaProvider key={user?.beta_participant_id||user?.role+':'+user?.id}>
    <div className="workspace-shell flex h-dvh bg-primary" lang={lang} dir={dir}>
      <a href="#workspace-content" className="skip-link">
        {t('bc.skip')}
      </a>
      <Sidebar
        mobileOpen={mobileNavOpen}
        onMobileClose={() => setMobileNavOpen(false)}
        menuRef={menuRef}
      />
      {mobileNavOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-light-accent/25 md:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-label={t('bc.navClose')}
          tabIndex={-1}
        />
      )}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col" inert={mobileNavOpen ? '' : undefined}>
        <header className="workspace-header">
          <button
            type="button"
            ref={menuRef}
            onClick={() => setMobileNavOpen(true)}
            className="p-2 md:hidden"
            aria-label={t('bc.navOpen')}
            aria-expanded={mobileNavOpen}
            aria-controls="workspace-navigation"
            data-tour="menu"
          >
            <Menu size={21} />
          </button>
          <div className="md:hidden">
            <Brand compact />
          </div>
          <nav aria-label={t('nav.breadcrumb')} className="workspace-breadcrumb hidden min-w-0 items-center gap-3 text-sm md:flex">
            <Link to="/dashboard" className="text-light-accent/60">
              {t('bc.workspace')}
            </Link>
            <ChevronRight size={14} className="text-light-accent/35 rtl:rotate-180" aria-hidden="true" />
            <span className="truncate" aria-current="page">{title}</span>
          </nav>
          <div className="ms-auto flex min-w-0 items-center gap-2 text-xs text-secondary">
            <ShieldCheck size={16} />
            <span className="capitalize">
              {["student", "learner"].includes(user?.role)
                ? t('bc.learning')
                : t(user?.role === 'admin' ? 'nav.adminWorkspace' : 'nav.staffWorkspace')}
            </span>
            <LanguageToggle className="shrink-0" />
          </div>
        </header>
        <main
          id="workspace-content"
          className="workspace-content min-h-0 min-w-0 flex-1 overflow-y-auto"
          tabIndex={-1}
        >
          {/* Lazy pages load inside the shell, so navigation never drops the
              sidebar and header for an unbranded screen. */}
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<BrandedLoader variant="panel" label={t('shell.loadingPage', { page: title })} />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
    </BetaProvider></LearnerTourProvider>
  );
}
