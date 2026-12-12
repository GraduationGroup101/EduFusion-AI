import {lazy,Suspense} from 'react';
import {useAuth} from '../../context/AuthContext';
import {useBeta} from './BetaContext';
import {BetaFrame,BetaAllowances} from './BetaSummary';
import {BetaOperations} from './BetaOperations';
import {useT} from '../../i18n';
import {FeedbackEntry} from './FeedbackLinks';
const Question=lazy(()=>import('./BetaQuestionChat').then(m=>({default:m.BetaQuestionPage})));
const Chat=lazy(()=>import('./BetaQuestionChat').then(m=>({default:m.BetaChatPage})));
const Lecture=lazy(()=>import('./BetaLecture'));
const Oral=lazy(()=>import('./BetaOral'));
export function BetaToolRoute({tool,children}) {
  const beta=useBeta(),t=useT(),user=useAuth()?.user;
  if(!beta || (tool==='account' && user?.early_access_trial))return children;
  const Page={question:Question,chat:Chat,lecture:Lecture,oral:Oral,account:BetaAccountView}[tool];
  return <Suspense fallback={<p role="status">{t('bc.loading')}</p>}><Page/></Suspense>;
}
export function BetaAccountView() {
  const t = useT();
  const user = useAuth()?.user;
  const trial = user?.early_access_trial;
  return <BetaFrame title={t('bc.account')}>
    {!trial && <FeedbackEntry />}
    <BetaAllowances restrictedTrial={trial} /><BetaOperations />
    {!trial && <p className="text-sm">{t('bc.activationHeld')}</p>}
    <p className="text-sm">{t('bc.guarantee')}</p>
  </BetaFrame>;
}
