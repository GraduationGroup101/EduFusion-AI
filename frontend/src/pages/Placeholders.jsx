import { interfaceErrorKey } from '../i18n/interfaceErrors';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Copy,
  FileQuestion,
  FileText,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { adminService, questionGeneratorService } from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';
import StatusBadge, { statusLabel } from '../components/ui/StatusBadge';
import MarkdownText from '../components/ui/MarkdownText';
import PracticeQuiz from '../components/quiz/PracticeQuiz';
import { useLanguage, useT } from '../i18n';

export function AIToolPage() {
  const localize = useT();
  const [studentId, setStudentId] = useState('');
  const [codeModule, setCodeModule] = useState('');
  const [codePresentation, setCodePresentation] = useState('');
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  const searchStudent = async (e) => {
    e.preventDefault();
    if (!studentId.trim()) {
      toast.error(localize("placeholders.enter_a_student_id"));
      return;
    }

    setLoading(true);
    setSearchError('');
    try {
      const params = {};
      if (codeModule.trim()) params.code_module = codeModule.trim().toUpperCase();
      if (codePresentation.trim()) params.code_presentation = codePresentation.trim();
      const { data } = await adminService.getStudentPrediction(studentId.trim(), params);
      setPrediction(data);
    } catch (err) {
      setSearchError(localize("placeholders.we_could_not_load_this_prediction"));
      toast.error(localize(interfaceErrorKey(err, "placeholders.failed_to_fetch_student_prediction")));
      setPrediction(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="EduPredict" icon={TrendingUp} description={localize("placeholders.find_a_student_s_academic_risk")} />

      <form onSubmit={searchStudent} className="glass rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 items-end gap-4">
        <label className="field-label">{localize("placeholders.student_id")}
        <input
          id="student-search"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          placeholder={localize("placeholders.student_id")}
          className="bg-surface border border-border rounded-xl px-4 py-3 text-sm text-light-accent focus:outline-none focus:border-secondary"
        />
        </label>
        <label className="field-label">{localize("placeholders.course_module_optional")}
        <input
          value={codeModule}
          onChange={(e) => setCodeModule(e.target.value)}
          placeholder={localize("placeholders.course_module_optional")}
          className="bg-surface border border-border rounded-xl px-4 py-3 text-sm text-light-accent focus:outline-none focus:border-secondary"
        />
        </label>
        <label className="field-label">{localize("placeholders.presentation_optional")}
        <input
          value={codePresentation}
          onChange={(e) => setCodePresentation(e.target.value)}
          placeholder={localize("placeholders.presentation_optional")}
          className="bg-surface border border-border rounded-xl px-4 py-3 text-sm text-light-accent focus:outline-none focus:border-secondary"
        />
        </label>
        <button disabled={loading} className="flex items-center justify-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-medium text-white disabled:opacity-60">
          <Search className="w-4 h-4" />
          {loading ? localize("placeholders.searching") : localize("placeholders.search")}
        </button>
      </form>

      {searchError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{searchError}</p>}
      {!prediction && !loading && !searchError && <EmptyState icon={Search} title={localize("placeholders.a_clearer_path_starts_with_a")} description={localize("placeholders.enter_a_student_id_above_add")}>
        <button className="text-secondary text-sm font-semibold underline" onClick={() => document.getElementById('student-search')?.focus()}>{localize("placeholders.find_a_student")}</button>
      </EmptyState>}
      {loading && <div role="status" className="empty-state"><Loader2 className="animate-spin text-secondary" /><p>{localize("placeholders.finding_the_latest_academic_outlook")}</p></div>}

      {prediction && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-6 glow-border space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs font-mono uppercase text-light-accent/45">{localize("dashboardHome.risk_level")}</p>
              <p className="text-2xl font-display font-bold text-light-accent">{statusLabel(prediction.risk_level, localize)}</p>
            </div>
            <div>
              <p className="text-xs font-mono uppercase text-light-accent/45">{localize("dashboardHome.probability")}</p>
              <p className="text-2xl font-display font-bold text-light-accent">{(prediction.risk_probability * 100).toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-xs font-mono uppercase text-light-accent/45">{localize("placeholders.at_risk")}</p>
              <p className="text-2xl font-display font-bold text-light-accent">{prediction.at_risk ? localize("placeholders.yes") : localize("placeholders.no")}</p>
            </div>
            <div>
              <p className="text-xs font-mono uppercase text-light-accent/45">{localize("dashboardHome.day")}</p>
              <p className="text-2xl font-display font-bold text-light-accent">{prediction.model_confidence?.day_of_course}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-mono uppercase text-light-accent/45 mb-2">{localize("placeholders.recommended_action")}</p>
            <p className="text-sm text-light-accent">{prediction.recommended_action}</p>
          </div>

          <div>
            <p className="text-xs font-mono uppercase text-light-accent/45 mb-2">{localize("placeholders.reasons")}</p>
            <ul className="space-y-2">
              {(prediction.explanation || []).map((item, index) => (
                <li key={index} className="rounded-xl border border-border bg-surface/70 px-4 py-3 text-sm text-light-accent/75">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      )}
    </div>
  );
}

const QuestionCountControl = ({ label, value, onChange }) => {
  const t = useT();
  const updateValue = (nextValue) => {
    const parsed = Number(nextValue);
    onChange(Number.isFinite(parsed) ? Math.max(0, Math.min(10, Math.trunc(parsed))) : 0);
  };

  return (
    <div className="question-counter">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-light-accent">{label}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateValue(value - 1)}
            className="w-8 h-8 rounded-lg border border-border bg-white text-light-accent/70 hover:text-light-accent hover:border-accent/50 transition-colors flex items-center justify-center"
            aria-label={t('quiz.count.decrease', { label })}
          >
            <Minus className="w-4 h-4" />
          </button>
          <input
            aria-label={t('quiz.count.questions', { label })}
            type="number"
            min="0"
            max="10"
            value={value}
            onChange={(e) => updateValue(e.target.value)}
            className="w-14 h-8 rounded-lg border border-border bg-white text-center text-sm font-semibold text-light-accent focus:outline-none focus:border-secondary"
          />
          <button
            type="button"
            onClick={() => updateValue(value + 1)}
            className="w-8 h-8 rounded-lg border border-border bg-white text-light-accent/70 hover:text-light-accent hover:border-accent/50 transition-colors flex items-center justify-center"
            aria-label={t('quiz.count.increase', { label })}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

const DIFFICULTY_LEVELS = ['easy', 'medium', 'hard'];

const DifficultyControl = ({ value, onChange }) => {
  const t = useT();
  const level = DIFFICULTY_LEVELS[value];
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="quiz-difficulty" className="text-sm font-medium text-light-accent">{t('quiz.difficulty')}</label>
        <span className="text-sm font-semibold text-secondary">{t(`quiz.difficulty.${level}`)}</span>
      </div>
      <input
        id="quiz-difficulty"
        type="range"
        min="0"
        max={DIFFICULTY_LEVELS.length - 1}
        step="1"
        value={value}
        aria-valuetext={t(`quiz.difficulty.${level}`)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-secondary cursor-pointer"
      />
      <div className="flex justify-between text-xs text-light-accent/55" aria-hidden="true">
        {DIFFICULTY_LEVELS.map((item) => <span key={item}>{t(`quiz.difficulty.${item}`)}</span>)}
      </div>
      <p className="text-xs text-light-accent/55">{t(`quiz.difficulty.${level}.hint`)}</p>
    </div>
  );
};

const QUESTION_LANGUAGES = ['auto', 'ar', 'en'];

const LanguageControl = ({ value, onChange }) => {
  const t = useT();
  return (
  <fieldset className="space-y-2">
    <legend className="text-sm font-medium text-light-accent">{t('quiz.language')}</legend>
    <div className="grid grid-cols-3 gap-2">
      {QUESTION_LANGUAGES.map((item) => (
        <label
          key={item}
          className={`h-9 rounded-lg border text-sm font-medium flex items-center justify-center cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-secondary/40 ${value === item ? 'border-secondary bg-secondary/10 text-secondary' : 'border-border bg-white text-light-accent/70 hover:border-accent/45'}`}
        >
          <input
            type="radio"
            name="quiz-language"
            value={item}
            checked={value === item}
            onChange={() => onChange(item)}
            className="sr-only"
          />
          {t(`quiz.language.${item}`)}
        </label>
      ))}
    </div>
  </fieldset>
  );
};

const fileSize = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export function QuestionGeneratorPage() {
  const t = useT();
  const { dir, lang } = useLanguage();
  const fileInputRef = useRef(null);
  const resultsRef = useRef(null);
  const [serviceStatus, setServiceStatus] = useState('checking');
  const [file, setFile] = useState(null);
  const [numMcq, setNumMcq] = useState(5);
  const [numTf, setNumTf] = useState(5);
  const [numEssay, setNumEssay] = useState(3);
  const [difficulty, setDifficulty] = useState(1);
  const [language, setLanguage] = useState('auto');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [showText, setShowText] = useState(false);

  const totalQuestions = useMemo(() => numMcq + numTf + numEssay, [numMcq, numTf, numEssay]);
  const questionsText = result?.questions || '';
  const practice = result?.quiz?.questions?.length ? result.quiz.questions : null;

  useEffect(() => {
    let cancelled = false;

    const checkHealth = async () => {
      try {
        await questionGeneratorService.health();
        if (!cancelled) setServiceStatus('online');
      } catch {
        if (!cancelled) setServiceStatus('offline');
      }
    };

    checkHealth();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectFile = (selectedFile) => {
    if (!selectedFile) return;
    if (!selectedFile.size || selectedFile.size > 4 * 1024 * 1024 || !/\.(pdf|docx|txt|pptx)$/i.test(selectedFile.name)) {
      setFile(null);
      setResult(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      toast.error(t(!selectedFile.size ? 'quiz.error.empty' : selectedFile.size > 4 * 1024 * 1024 ? 'quiz.error.size' : 'quiz.error.type'));
      return;
    }
    setFile(selectedFile);
    setResult(null);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    selectFile(e.dataTransfer.files?.[0]);
  };

  const handleGenerate = async (e) => {
    e.preventDefault();

    if (!file) {
      toast.error(t('quiz.error.noFile'));
      return;
    }

    if (totalQuestions <= 0) {
      toast.error(t('quiz.hint.noQuestions'));
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const { data } = await questionGeneratorService.generate({
        file,
        num_mcq: numMcq,
        num_tf: numTf,
        num_essay: numEssay,
        difficulty: DIFFICULTY_LEVELS[difficulty],
        language,
      });

      setResult(data);
      setShowText(false);
      toast.success(t('quiz.generated'));
      // The questions render below the form: bring them into view.
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (err) {
      toast.error(t(interfaceErrorKey(err, err.response?.status === 422 ? 'quiz.error.validation' : 'quiz.error.generic')));
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFile(null);
    setNumMcq(5);
    setNumTf(5);
    setNumEssay(3);
    setDifficulty(1);
    setLanguage('auto');
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const copyQuestions = async () => {
    if (!questionsText) return;
    await navigator.clipboard.writeText(questionsText);
    toast.success(t('quiz.copied'));
  };

  return (
    <div dir={dir} lang={lang} className="question-generator-page p-6 space-y-6">
      <PageHeader title={t('quiz.title')} icon={FileQuestion} tone="cream" description={t('quiz.description')}>
        <div role="status"><StatusBadge status={serviceStatus}>{t(`quiz.status.${serviceStatus}`)}</StatusBadge></div>
      </PageHeader>
      {serviceStatus === 'offline' && <p className="text-sm text-muted">{t('quiz.offline')}</p>}

      <form onSubmit={handleGenerate} className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-5">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-5 glow-border space-y-5">
          <input
            ref={fileInputRef}
            type="file"
            hidden
            className="hidden"
            accept=".pdf,.docx,.txt,.pptx"
            onChange={(e) => selectFile(e.target.files?.[0])}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="file-upload w-full rounded-xl border-2 border-dashed border-secondary/35 bg-white/70 hover:border-accent/45 hover:bg-white transition-colors flex flex-col items-center justify-center gap-4 px-5 text-center"
          >
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: '#087F75' }}>
              {file ? <FileText className="w-7 h-7 text-white" /> : <Upload className="w-7 h-7 text-white" />}
            </div>
            <div>
              <p className="text-base font-semibold text-light-accent break-all">
                {file ? file.name : t('quiz.upload')}
              </p>
              <p className="text-xs text-light-accent/45 mt-1">
                {file ? fileSize(file.size) : t('quiz.upload.hint')}
              </p>
            </div>
          </button>

          <div className="question-counts">
            <QuestionCountControl label={t('quiz.type.mcq')} value={numMcq} onChange={setNumMcq} />
            <QuestionCountControl label={t('quiz.type.tf')} value={numTf} onChange={setNumTf} />
            <QuestionCountControl label={t('quiz.type.essay')} value={numEssay} onChange={setNumEssay} />
          </div>
          <p className="text-xs text-light-accent/55">{t('quiz.count.limit')}</p>
          <DifficultyControl value={difficulty} onChange={setDifficulty} />
          <LanguageControl value={language} onChange={setLanguage} />

          {!loading && (!file || totalQuestions <= 0) && (
            <p className="text-xs text-light-accent/55">{t(!file ? 'quiz.hint.noFile' : 'quiz.hint.noQuestions')}</p>
          )}
          {loading && <p role="status" className="text-xs text-light-accent/55">{t('quiz.loading')}</p>}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={loading || !file || totalQuestions <= 0}
              className="generate-button h-11 flex-1 rounded-xl bg-secondary text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileQuestion className="w-4 h-4" />}
              {loading ? t('quiz.generating') : t('quiz.generate', { count: totalQuestions })}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="h-11 rounded-xl border border-border bg-white px-4 text-sm font-medium text-light-accent/70 hover:text-light-accent hover:border-accent/45 transition-colors flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              {t('quiz.reset')}
            </button>
          </div>
        </motion.div>

        <motion.aside initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-5 glow-border h-fit space-y-4">
          <div>
            <p className="text-xs font-mono uppercase text-light-accent/45">{t('quiz.summary.request')}</p>
            <p className="text-3xl font-display font-bold text-light-accent mt-1">{totalQuestions}</p>
          </div>
          <div className="space-y-2 text-sm text-light-accent/70">
            <div className="flex justify-between"><span>{t('quiz.summary.mcq')}</span><span className="font-semibold text-light-accent">{numMcq}</span></div>
            <div className="flex justify-between"><span>{t('quiz.type.tf')}</span><span className="font-semibold text-light-accent">{numTf}</span></div>
            <div className="flex justify-between"><span>{t('quiz.type.essay')}</span><span className="font-semibold text-light-accent">{numEssay}</span></div>
            <div className="flex justify-between"><span>{t('quiz.difficulty')}</span><span className="font-semibold text-light-accent">{t(`quiz.difficulty.${DIFFICULTY_LEVELS[difficulty]}`)}</span></div>
          </div>
          {result?.filename && (
            <div className="rounded-xl border border-border bg-white px-4 py-3">
              <p className="text-xs font-mono uppercase text-light-accent/40">{t('quiz.summary.from')}</p>
              <p className="text-sm text-light-accent truncate mt-1">{result.filename}</p>
            </div>
          )}
        </motion.aside>
      </form>

      {questionsText && (
        <motion.section ref={resultsRef} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-5 glow-border scroll-mt-4">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-light-accent">{t('quiz.results.title')}</h2>
              <p className="text-xs text-light-accent/45 mt-1">{t('quiz.results.ready')}</p>
            </div>
            <div className="flex items-center gap-2">
              {practice && (
                <button
                  type="button"
                  onClick={() => setShowText((current) => !current)}
                  className="h-10 rounded-xl border border-border bg-white px-3 text-sm font-medium text-light-accent/70 hover:text-light-accent hover:border-accent/45 transition-colors"
                >
                  {t(showText ? 'quiz.view.practice' : 'quiz.view.text')}
                </button>
              )}
              <button
                type="button"
                onClick={copyQuestions}
                className="w-10 h-10 rounded-xl border border-border bg-white text-light-accent/65 hover:text-light-accent hover:border-accent/45 transition-colors flex items-center justify-center"
                aria-label={t('quiz.copy')}
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>
          {practice && !showText
            ? <PracticeQuiz questions={practice} />
            : <MarkdownText text={questionsText} className="max-h-[620px] overflow-auto rounded-xl border border-border bg-white p-4 md:p-6 text-sm leading-7 text-light-accent" />}
        </motion.section>
      )}
    </div>
  );
}
