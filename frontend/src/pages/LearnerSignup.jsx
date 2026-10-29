import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertCircle, FileQuestion, MessageSquare, Mic, Youtube } from 'lucide-react';
import Brand from '../components/Brand';
import BrandedLoader from '../components/ui/BrandedLoader';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import { authErrorKey } from '../services/authErrors';
import { LanguageToggle, useLanguage, useT } from '../i18n';

const EDUCATION = ['school', 'secondary', 'university', 'postgraduate', 'self_learner'];
const AGES = ['under_18', '18_24', '25_34', '35_44', '45_plus'];
const GENDERS = ['male', 'female'];
const TOOLS = [[MessageSquare, 'learner.tool.chatbot'], [Youtube, 'learner.tool.lecturescribe'], [Mic, 'learner.tool.oral'], [FileQuestion, 'learner.tool.quiz']];

const inputClass = (invalid) =>
  'mt-2 block w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-light-accent transition-colors focus:outline-none focus:ring-2 ' +
  (invalid ? 'border-accent focus:ring-accent/20' : 'border-border focus:border-secondary focus:ring-secondary/20');

// Finishes a Google sign-up as a public learner: a name and an education level,
// with age and gender optional. No student ID, PIN, course or academic record.
export default function LearnerSignup() {
  const t = useT();
  const { dir, lang } = useLanguage();
  const { establish } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(null);
  const [form, setForm] = useState({ display_name: '', education_level: '', age_band: '', gender: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const fields = useRef({});

  useEffect(() => {
    let cancelled = false;
    authService.googlePending()
      .then(({ data }) => {
        if (cancelled) return;
        setPending(data);
        setForm((prev) => ({ ...prev, display_name: prev.display_name || data.name || '' }));
      })
      .catch(() => { if (!cancelled) navigate('/register?google_error=flow_expired', { replace: true }); });
    return () => { cancelled = true; };
  }, [navigate]);

  const update = (name) => (event) => {
    setForm((prev) => ({ ...prev, [name]: event.target.value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setFormError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    const next = {
      display_name: form.display_name.trim() ? undefined : t('profile.error.required'),
      education_level: form.education_level ? undefined : t('profile.error.required'),
    };
    setErrors(next);
    const invalid = Object.keys(next).find((name) => next[name]);
    if (invalid) { fields.current[invalid]?.focus(); return; }
    setSaving(true);
    setFormError('');
    try {
      const { data } = await authService.completeGoogleSignup({
        display_name: form.display_name.trim(),
        education_level: form.education_level,
        age_band: form.age_band || null,
        gender: form.gender || null,
      });
      establish(data.user);
      toast.success(t('profile.done'));
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const code = err.response?.data?.code;
      if (['flow_expired', 'google_already_linked', 'signup_disabled'].includes(code)) {
        navigate(`/register?google_error=${code}`, { replace: true });
      } else {
        setFormError(err.response?.status === 400 ? t('learner.error.invalid') : t(authErrorKey(err)));
      }
    } finally {
      setSaving(false);
    }
  };

  if (!pending) return <BrandedLoader variant="screen" label={t('session.checking')} />;

  const describedBy = (name, hint) => (errors[name] ? `learner-${name}-error` : hint ? `learner-${name}-hint` : undefined);
  const note = (name, hint) => (errors[name]
    ? <p id={`learner-${name}-error`} className="mt-1.5 text-xs font-medium text-accent">{errors[name]}</p>
    : hint && <p id={`learner-${name}-hint`} className="mt-1.5 text-xs leading-relaxed text-light-accent/45">{hint}</p>);
  const label = (name, text, optional) => (
    <label htmlFor={`learner-${name}`} className="text-xs font-semibold uppercase tracking-wider text-light-accent/70">
      {text}{optional && <span className="ms-1.5 font-normal normal-case tracking-normal text-light-accent/45">{t('learner.optional')}</span>}
    </label>
  );
  const select = (name, text, options, { optional = false, hint } = {}) => (
    <div>
      {label(name, text, optional)}
      <select ref={(node) => { fields.current[name] = node; }} id={`learner-${name}`} name={name} value={form[name]} onChange={update(name)}
        aria-invalid={Boolean(errors[name])} aria-describedby={describedBy(name, hint)} className={inputClass(errors[name])}>
        <option value="">{optional ? t('learner.preferNot') : t('learner.choose')}</option>
        {options.map((value) => <option key={value} value={value}>{t(`learner.${name}.${value}`)}</option>)}
      </select>
      {note(name, hint)}
    </div>
  );

  return (
    <div dir={dir} lang={lang} className="min-h-screen bg-primary px-5 py-8 sm:px-8">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
        <Link to="/"><Brand /></Link>
        <LanguageToggle />
      </div>
      <main className="mx-auto max-w-xl py-10" aria-labelledby="learner-heading">
        <h1 id="learner-heading" className="font-display text-2xl font-bold text-light-accent">{t('learner.title')}</h1>
        <p className="mt-1.5 text-sm text-light-accent/60">{t('learner.subtitle', { email: pending.email })}</p>

        <form onSubmit={submit} noValidate className="mt-8 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          {formError && (
            <p role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3 py-2.5 text-sm text-accent">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{formError}
            </p>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              {label('display_name', t('profile.name'))}
              <input ref={(node) => { fields.current.display_name = node; }} id="learner-display_name" name="display_name" autoComplete="name"
                value={form.display_name} onChange={update('display_name')} maxLength={200}
                aria-invalid={Boolean(errors.display_name)} aria-describedby={describedBy('display_name', t('profile.name.hint'))}
                className={inputClass(errors.display_name)} />
              {note('display_name', t('profile.name.hint'))}
            </div>
            <div className="sm:col-span-2">{select('education_level', t('learner.education'), EDUCATION)}</div>
            {select('age_band', t('learner.age'), AGES, { optional: true })}
            {select('gender', t('learner.gender'), GENDERS, { optional: true })}
          </div>

          <div className="mt-6 rounded-xl bg-secondary/5 p-4">
            <p className="text-sm font-semibold text-light-accent">{t('learner.tools.title')}</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {TOOLS.map(([Icon, key]) => (
                <li key={key} className="flex items-center gap-2 text-sm text-light-accent/75">
                  <Icon className="h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />{t(key)}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-light-accent/55">{t('learner.tools.edupredict')}</p>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <Link to="/login" className="text-sm text-light-accent/55 hover:text-light-accent">{t('profile.cancel')}</Link>
            <button type="submit" disabled={saving} aria-busy={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-secondary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
              {saving ? t('profile.submitting') : t('learner.submit')}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
