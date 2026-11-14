import { useState } from 'react';
import { Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import { useT } from '../../i18n';
import MarkdownText from '../ui/MarkdownText';
import PracticeQuiz from './PracticeQuiz';

export default function QuizResult({ text, questions }) {
  const t = useT();
  const [showText, setShowText] = useState(false);
  const practice = Boolean(questions?.length);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('quiz.copied'));
    } catch {
      toast.error(t('transcriptView.copy_failed_select_the_text_and'));
    }
  }

  return <>
    {text && <div className="flex flex-wrap items-center gap-2 mb-3">
      {practice && <button type="button" className="button-outline" onClick={() => setShowText(current => !current)}>
        {t(showText ? 'quiz.view.practice' : 'quiz.view.text')}
      </button>}
      <button type="button" onClick={copy} className="button-outline" aria-label={t('quiz.copy')}><Copy size={16} aria-hidden="true" /></button>
    </div>}
    {practice && !showText ? <PracticeQuiz questions={questions} />
      : <MarkdownText text={text} className="max-h-[620px] overflow-auto rounded-xl border border-border bg-white p-4 md:p-6 text-sm leading-7" />}
  </>;
}
