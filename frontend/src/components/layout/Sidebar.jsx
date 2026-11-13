import Brand from '../Brand';
import {FeedbackAdminEntry} from '../../pages/BetaFeedbackAdmin';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Mic, MessageSquare, FileQuestion, Youtube, LayoutDashboard, LogOut, ChevronLeft, ChevronRight, TrendingUp, User, AlertTriangle, Clock, X, ShieldCheck, Compass, ClipboardList } from 'lucide-react';
import { useLearnerTour } from '../onboarding/LearnerTour';
import toast from 'react-hot-toast';
import {useT} from '../../i18n';

const overview = { path: '/dashboard', icon: LayoutDashboard, label: 'nav.dashboard', exact: true };
const learning = [
  { path: '/dashboard/oral-exam', icon: Mic, label: 'nav.oral' },
  { path: '/dashboard/chatbot', icon: MessageSquare, label: 'nav.chatbot' },
  { path: '/dashboard/question-gen', icon: FileQuestion, label: 'nav.quiz' },
  { path: '/dashboard/lecturescribe', icon: Youtube, label: 'nav.lecture' },
];
const insights = [
  { path: '/dashboard/admin/at-risk', icon: AlertTriangle, label: 'nav.atRisk' },
  { path: '/dashboard/admin/clock', icon: Clock, label: 'nav.clock' },
  { path: '/dashboard/admin/chatbot-files', icon: MessageSquare, label: 'nav.chatbot' },
];

// Learners see EduPredict too: their page explains it is for institutions.
const EDUPREDICT = { student: '/dashboard/my-prediction', admin: '/dashboard/ai-tool', learner: '/dashboard/edupredict' };

// Public learners follow one path through the tools: turn a lecture into
// notes, ask about it, practise with a quiz, then explain it aloud. EduPredict
// sits apart because it is information about an institutional service.
// Students and admins keep the groups above unchanged.
const learnerGroups = [
  { title: 'nav.overview', items: [{ ...overview, tour: 'dashboard' }] },
  { title: 'nav.path', path: true, items: [
    { path: '/dashboard/lecturescribe', icon: Youtube, label: 'nav.lecture', step: 1, tour: 'lecturescribe' },
    { path: '/dashboard/chatbot', icon: MessageSquare, label: 'nav.chatbot', step: 2, tour: 'chatbot' },
    { path: '/dashboard/question-gen', icon: FileQuestion, label: 'nav.quiz', step: 3, tour: 'quiz' },
    { path: '/dashboard/oral-exam', icon: Mic, label: 'nav.oral', step: 4, tour: 'oral' },
  ] },
  { title: 'nav.institutions', institutional: true, items: [
    { path: EDUPREDICT.learner, icon: TrendingUp, label: 'nav.predict', note: 'nav.info', tour: 'edupredict' },
  ] },
];

export default function Sidebar({ mobileOpen = false, onMobileClose, menuRef }) {
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const asideRef = useRef(null);
  const closeRef = useRef(onMobileClose);
  closeRef.current = onMobileClose;
  const { user, logout } = useAuth();
  const t = useT();
  const navigate = useNavigate();
  const tour = useLearnerTour();
  const compact = collapsed && !isMobile;
  const trialItems = [{path:'/dashboard/beta',icon:ShieldCheck,label:'bc.account'},
    {path:'/dashboard/chatbot',icon:MessageSquare,label:'nav.chatbot'}];
  const groups = user?.early_access_trial ? [{title:'bc.title',items:trialItems}]
    : user?.beta_participant_id ? [{title:'bc.title',items:[{path:'/dashboard/beta',icon:ShieldCheck,label:'bc.account'},
    {path:'/dashboard/lecturescribe',icon:Youtube,label:'bc.scribe'},{path:'/dashboard/chatbot',icon:MessageSquare,label:'nav.chatbot'},
    {path:'/dashboard/question-gen',icon:FileQuestion,label:'bc.feature.document_generation'},{path:'/dashboard/oral-exam',icon:Mic,label:'bc.oral'}]}] : user?.role === 'learner' ? learnerGroups : [
    { title: 'nav.overview', items: [overview] },
    ...(user?.role === 'admin' ? [{ title: 'nav.insights', items: insights }] : []),
    { title: 'nav.tools', items: [
      ...(EDUPREDICT[user?.role] ? [{ path: EDUPREDICT[user.role], icon: TrendingUp, label: 'nav.predict' }] : []),
      ...learning.filter(item=>['student','learner'].includes(user?.role)||item.path!=='/dashboard/chatbot'),
    ] },
  ];

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const update = () => { setIsMobile(query.matches); if (!query.matches) closeRef.current(); };
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!mobileOpen || !isMobile) return;
    const drawer = asideRef.current;
    const previous = menuRef?.current;
    const focusFirst = () => drawer.querySelector('button')?.focus();
    const frame = requestAnimationFrame(focusFirst);
    const keepFocus = event => { if (!drawer.contains(event.target)) focusFirst(); };
    const onKey = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRef.current(); }
      if (event.key !== 'Tab') return;
      const items = [...drawer.querySelectorAll('a[href], button:not([disabled])')].filter(el => el.getClientRects().length);
      const first = items[0], last = items[items.length - 1];
      if (!drawer.contains(document.activeElement)) { event.preventDefault(); first?.focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('focusin', keepFocus);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', keepFocus);
      previous?.focus();
    };
  }, [mobileOpen, isMobile, menuRef]);

  const handleLogout = async () => {
    onMobileClose();
    await logout();
    navigate('/login', { replace: true });
    toast.success(t('bc.signedout'));
  };

  return <aside id="workspace-navigation" ref={asideRef}
    className={`workspace-sidebar ${compact ? 'is-collapsed' : ''} ${mobileOpen ? 'is-open' : ''}`}
    role={isMobile && mobileOpen ? 'dialog' : undefined}
    aria-modal={isMobile && mobileOpen ? true : undefined}
    aria-label={t(user?.beta_participant_id ? 'bc.nav' : 'nav.workspaceNavigation')} inert={isMobile && !mobileOpen ? '' : undefined}>
    <div className="sidebar-brand">
      <Brand compact={compact} />
      <button type="button" onClick={onMobileClose} className="icon-button md:hidden" aria-label={t('bc.navClose')}><X size={20} /></button>
    </div>
    <nav aria-label={t(user?.beta_participant_id ? 'bc.nav' : 'nav.mainNavigation')} className="sidebar-links">
      {user?.role === 'admin' && (
        <>
          <NavLink to="/dashboard/admin/beta" end onClick={onMobileClose} title={t('beta.admin')}
            aria-label={compact ? t('beta.admin') : undefined}
            className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-item-active' : ''}`}>
            <ClipboardList size={19} aria-hidden="true" />
            {!compact && <span>{t('beta.admin')}</span>}
          </NavLink>
          <FeedbackAdminEntry />
        </>
      )}
      {groups.map(group => <div key={group.title} className={`nav-group${group.path ? ' nav-path' : ''}${group.institutional ? ' nav-institutional' : ''}`}
        role={group.path || group.institutional ? 'group' : undefined} aria-label={group.path || group.institutional ? t(group.title) : undefined}>
        {!compact && <p className="nav-section">{t(group.title)}</p>}
        {group.items.map(({ path, icon: Icon, label, exact, step, note, tour: target }) => <NavLink key={path} to={path} title={t(label)}
          aria-label={compact ? (step ? t('nav.step', { step, label: t(label) }) : t(label)) : undefined} end={exact} onClick={onMobileClose} data-tour={target}
          className={({isActive}) => `sidebar-link ${isActive ? 'sidebar-item-active' : ''}`}>
          {step && !compact ? <span className="path-step" aria-hidden="true">{step}</span> : <Icon size={19} aria-hidden="true" />}
          {!compact && (step || note ? <span className="min-w-0 flex-1 truncate">{step && <span className="sr-only">{t('nav.stepNumber', { step })}</span>}{t(label)}</span> : <span>{t(label)}</span>)}
          {!compact && step && <Icon size={16} className="path-icon" aria-hidden="true" />}
          {!compact && note && <><span className="nav-note" aria-hidden="true">{t(note)}</span><span className="sr-only">{t('nav.institutionsHint')}</span></>}
        </NavLink>)}
      </div>)}
    </nav>
    <div className="sidebar-account">
      <NavLink to={user?.early_access_trial ? '/dashboard/beta' : '/dashboard/account'} onClick={onMobileClose} title={t(user?.early_access_trial ? 'bc.account' : user?.beta_participant_id ? 'bc.security' : 'nav.accountAndSecurity')} aria-label={compact ? t(user?.early_access_trial ? 'bc.account' : user?.beta_participant_id ? 'bc.security' : 'nav.accountAndSecurity') : undefined}
        className={({isActive}) => `account-identity account-link ${isActive ? 'sidebar-item-active' : ''}`}><span className="account-avatar"><User size={17}/></span>
        {!compact && <div className="min-w-0 flex-1"><p className="truncate font-semibold" dir="auto">{user?.student_name || user?.display_name || user?.username}</p><p className="truncate text-xs text-muted"><span className="capitalize">{t('nav.role.' + (user?.role || 'staff'))}</span>{user?.student_name ? ` · ${user.username}` : ''}</p></div>}
        {!compact && <ShieldCheck size={15} className="shrink-0 text-muted" aria-hidden="true"/>}
      </NavLink>
      {tour && <button type="button" onClick={() => { onMobileClose(); tour.start(); }} className="sidebar-link tour-replay" title={t('nav.replay')}
        aria-label={compact ? t('nav.replay') : undefined}><Compass size={17} aria-hidden="true" />{!compact && <span>{t('nav.replay')}</span>}</button>}
      <div className="account-actions">
        <button onClick={handleLogout} className="sidebar-link" aria-label={t('bc.signout')} title={t('bc.signout')}><LogOut size={17}/>{!compact && <span>{t('bc.signout')}</span>}</button>
        <button onClick={() => setCollapsed(value => !value)} className="icon-button hidden md:inline-flex" aria-label={compact ? t('bc.expand') : t('bc.collapse')} title={compact ? t('bc.expand') : t('bc.collapse')}>
          {compact ? <ChevronRight size={18} className="rtl:rotate-180"/> : <ChevronLeft size={18} className="rtl:rotate-180"/>}
        </button>
      </div>
    </div>
  </aside>;
}
