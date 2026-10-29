import { useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { useT } from '../../i18n';

// Answer the generated questions in place. Multiple choice and true/false are
// scored in the browser; essays are compared with the model answer.
export default function PracticeQuiz({ questions }) {
  const t = useT();
  const [answers, setAnswers] = useState({});
  const [checked, setChecked] = useState(false);
  const objective = questions.filter((item) => item.type !== 'essay');
  const score = objective.filter((item) => answers[item.id] === item.answer_index).length;
  const unanswered = questions.some((item) => answers[item.id] === undefined || answers[item.id] === '');
  const answer = (id, value) => setAnswers((current) => ({ ...current, [id]: value }));
  const retry = () => { setAnswers({}); setChecked(false); };

  return (
    <form onSubmit={(event) => { event.preventDefault(); setChecked(true); }} className="space-y-4">
      {questions.map((item, index) => {
        const chosen = answers[item.id];
        const correct = checked && item.type !== 'essay' ? chosen === item.answer_index : null;
        return (
          <fieldset key={item.id} className="rounded-xl border border-border bg-white p-4">
            <legend className="sr-only">{t('quiz.practice.question', { n: index + 1 })}</legend>
            <p className="text-xs font-mono uppercase text-light-accent/45">{t(`quiz.type.${item.type}`)}</p>
            <p dir="auto" className="mt-1 font-semibold text-light-accent whitespace-pre-wrap">{index + 1}. {item.prompt}</p>
            {item.type !== 'essay' && (
              <div className="mt-3 space-y-2">
                {item.choices.map((choice, position) => {
                  const isAnswer = checked && position === item.answer_index;
                  const isWrongPick = checked && chosen === position && !isAnswer;
                  return (
                    <label
                      key={position}
                      dir="auto"
                      className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors ${isAnswer ? 'border-green-600 bg-green-50' : isWrongPick ? 'border-red-500 bg-red-50' : 'border-border hover:border-accent/45'} ${checked ? '' : 'cursor-pointer'}`}
                    >
                      <input type="radio" name={item.id} disabled={checked} checked={chosen === position} onChange={() => answer(item.id, position)} className="accent-secondary" />
                      <span className="flex-1">{item.type === 'tf' ? t(`quiz.practice.${choice.toLowerCase()}`) : choice}</span>
                    </label>
                  );
                })}
              </div>
            )}
            {item.type === 'essay' && (
              <textarea
                aria-label={t('quiz.practice.answerLabel', { n: index + 1 })}
                dir="auto"
                maxLength={4000}
                rows={4}
                disabled={checked}
                value={chosen || ''}
                onChange={(event) => answer(item.id, event.target.value)}
                className="mt-3 w-full rounded-lg border border-border bg-white p-3 text-sm focus:outline-none focus:border-secondary"
              />
            )}
            {checked && (
              <div className="mt-3 rounded-lg bg-secondary/10 p-3 text-sm" dir="auto">
                <p className="flex items-center gap-2 font-semibold text-light-accent">
                  {correct === true && <CheckCircle2 className="w-4 h-4 text-green-700" />}
                  {correct === false && <XCircle className="w-4 h-4 text-red-600" />}
                  {t(correct === null ? 'quiz.practice.model' : correct ? 'quiz.practice.correct' : 'quiz.practice.review')}
                </p>
                {item.type === 'essay' && <p className="mt-1 whitespace-pre-wrap text-light-accent/80">{item.answer}</p>}
              </div>
            )}
          </fieldset>
        );
      })}
      {!checked && (
        <button type="submit" disabled={unanswered} className="h-11 w-full rounded-xl bg-secondary text-white text-sm font-medium disabled:opacity-60 disabled:cursor-not-allowed">
          {t('quiz.practice.check')}
        </button>
      )}
      {checked && (
        <div role="status" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-green-50 p-4 text-sm text-light-accent">
          <span>
            {objective.length > 0 && <strong>{t('quiz.practice.score', { score, total: objective.length })} </strong>}
            {questions.length > objective.length && t('quiz.practice.essays')}
          </span>
          <button type="button" onClick={retry} className="h-9 rounded-lg border border-border bg-white px-3 font-medium flex items-center justify-center gap-2">
            <RotateCcw className="w-4 h-4" />
            {t('quiz.practice.retry')}
          </button>
        </div>
      )}
    </form>
  );
}
