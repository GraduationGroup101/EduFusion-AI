import {lazy,Suspense} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '../../context/AuthContext';
import {useBeta} from './BetaContext';
import {BetaFrame,BetaAllowances} from './BetaSummary';
import {BetaOperations} from './BetaOperations';
import {useT} from '../../i18n';
import {FeedbackEntry} from './BetaFeedback';
const Question=lazy(()=>import('./BetaQuestionChat').then(m=>({default:m.BetaQuestionPage})));
const Chat=lazy(()=>import('./BetaQuestionChat').then(m=>({default:m.BetaChatPage})));
const Lecture=lazy(()=>import('./BetaLecture'));
const Oral=lazy(()=>import('./BetaOral'));
export function BetaToolRoute({tool,children}) {
  const beta=useBeta(),t=useT();if(!beta)return children;
  const Page={question:Question,chat:Chat,lecture:Lecture,oral:Oral,account:BetaAccountView}[tool];
  return <Suspense fallback={<p role="status">{t('bc.loading')}</p>}><Page/></Suspense>;
}
export function BetaAccountView() {
  const t = useT();
  const user = useAuth()?.user;
  const beta = useBeta();
  const trial = user?.early_access_trial;
  return <BetaFrame title={t('bc.account')}>
    {trial ? <section className="space-y-2">
      <h2 className="text-xl font-semibold">{t('nav.chatbot')}</h2>
      <p>{t('ea.trialChatOnly')}</p>
      {beta?.data?.tools?.general_chat?.new_work_enabled
        ? <Link className="button-primary" to="/dashboard/chatbot">{t('ea.openChat')}</Link>
        : <p role="status">{t('ea.trialUnavailable')}</p>}
    </section> : <FeedbackEntry />}
    <BetaAllowances restrictedTrial={trial} /><BetaOperations />
    {!trial && <p className="text-sm">{t('bc.activationHeld')}</p>}
    <p className="text-sm">{t('bc.guarantee')}</p>
  </BetaFrame>;
}
