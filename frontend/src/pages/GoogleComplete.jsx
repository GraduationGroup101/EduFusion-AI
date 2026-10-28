import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertCircle, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import Brand from '../components/Brand';
import BrandedLoader from '../components/ui/BrandedLoader';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import { authErrorKey } from '../services/authErrors';
import EmailVerification from '../components/auth/EmailVerification';
import { LanguageToggle, useLanguage, useT } from '../i18n';

const EDUCATION = ['No Formal quals', 'Lower Than A Level', 'A Level or Equivalent', 'HE Qualification', 'Post Graduate Qualification'];
const IMD = ['0-10%', '10-20%', '20-30%', '30-40%', '40-50%', '50-60%', '60-70%', '70-80%', '80-90%', '90-100%'];
const AGES = ['0-35', '35-55', '55<='];

const inputClass = (invalid) =>
  'mt-2 block w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-light-accent transition-colors focus:outline-none focus:ring-2 ' +
  (invalid ? 'border-accent focus:ring-accent/20' : 'border-border focus:border-secondary focus:ring-secondary/20');

const initialProfile = {
  student_name: '', id_student: '', pin: '', pin_confirm: '', email: '', course_presentation_id: '',
  gender: 'M', age_band: '0-35', disability: 'N', highest_education: 'A Level or Equivalent',
  imd_band: '50-60%', region: 'Unknown', num_of_prev_attempts: '0', studied_credits: '60',
};

function Stepper({ step, t }) {
  return (
    <ol className="mb-6 flex items-center gap-3">
      {[t('profile.step.account'), t('profile.step.academic')].map((label, index) => {
        const done = step > index + 1;
        const active = step === index + 1;
        return (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
              done || active ? 'bg-secondary text-white' : 'bg-surface-2 text-light-accent/50'}`}>
              {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
            </span>
            <span className={`text-sm ${active ? 'font-semibold text-light-accent' : 'text-light-accent/55'}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

// One profile form for both ways to create a student account: after a verified
// Google sign-in (mode="google"), or directly with a student ID and PIN (mode="pin").
export default function GoogleComplete({ mode = 'google' }) {
  const pinMode = mode === 'pin';
  const t = useT();
  const { dir, lang } = useLanguage();
  const { establish } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(null);
  const [courses, setCourses] = useState(null);
  const [form, setForm] = useState(initialProfile);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const fields = useRef({});

  useEffect(() => {
    let cancelled = false;
    // PIN sign-up resumes a verification this browser already finished;
    // otherwise the page asks for the email address first.
    if (pinMode) authService.signupPending()
      .then(({ data }) => { if (!cancelled) setPending({ email: data.email, name: '' }); })
      .catch(() => { if (!cancelled) setPending({ email: null, name: '' }); });
    else authService.googlePending()
      .then(({ data }) => {
        if (cancelled) return;
        setPending(data);
        setForm((prev) => ({ ...prev, student_name: prev.student_name || data.name || '' }));
      })
      .catch(() => { if (!cancelled) navigate('/register?google_error=flow_expired', { replace: true }); });
    authService.registrationCourses()
      .then(({ data }) => {
        if (cancelled) return;
        setCourses(data.courses || []);
        if (data.courses?.[0]) setForm((prev) => ({ ...prev, course_presentation_id: prev.course_presentation_id || String(data.courses[0].id) }));
      })
      .catch(() => { if (!cancelled) setCourses([]); });
    return () => { cancelled = true; };
  }, [navigate, pinMode]);

  const update = (name) => (event) => {
    setForm((prev) => ({ ...prev, [name]: event.target.value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setFormError('');
  };

  const range = (name, min, max) => {
    const value = Number(form[name]);
    return form[name] !== '' && Number.isInteger(value) && value >= min && value <= max ? undefined : t('profile.error.range', { min, max });
  };

  const validate = (which) => {
    const next = which === 1 ? {
      student_name: form.student_name.trim() ? undefined : t('profile.error.required'),
      id_student: /^\d{1,10}$/.test(form.id_student) ? undefined : form.id_student ? t('profile.error.id') : t('profile.error.required'),
      pin: form.pin.length >= 6 ? undefined : t('account.error.short.pin'),
      pin_confirm: form.pin_confirm === form.pin ? undefined : t('account.error.mismatch'),
      course_presentation_id: form.course_presentation_id ? undefined : t('profile.error.required'),
    } : {
      num_of_prev_attempts: range('num_of_prev_attempts', 0, 100),
      studied_credits: range('studied_credits', 1, 1000),
    };
    setErrors(next);
    const invalid = Object.keys(next).find((name) => next[name]);
    if (invalid) fields.current[invalid]?.focus();
    return !invalid;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (step === 1) {
      if (validate(1)) setStep(2);
      return;
    }
    if (!validate(2)) return;
    setSaving(true);
    setFormError('');
    try {
      const profile = { ...form };
      delete profile.pin_confirm;
      delete profile.email;
      const save = pinMode ? authService.registerStudent : authService.completeGoogleSignup;
      const { data } = await save({
        ...profile,
        id_student: Number(profile.id_student),
        course_presentation_id: Number(profile.course_presentation_id),
        num_of_prev_attempts: Number(profile.num_of_prev_attempts),
        studied_credits: Number(profile.studied_credits),
        date_registration: 0,
      });
      establish(data.user);
      toast.success(t('profile.done'));
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'student_exists') {
        setStep(1);
        setErrors({ id_student: t('profile.error.taken') });
        setTimeout(() => fields.current.id_student?.focus());
      } else if (pinMode && code === 'registration_closed') {
        setFormError(t('auth.register.closed.body'));
      } else if (pinMode && (code === 'email_unverified' || code === 'code_expired')) {
        setPending({ email: null, name: '' });
        setFormError(t('verify.error.code_expired'));
      } else if (pinMode && code === 'email_taken') {
        setFormError(t('verify.error.email_taken'));
      } else if (!pinMode && (code === 'flow_expired' || code === 'google_already_linked' || code === 'signup_disabled')) {
        navigate(`/register?google_error=${code}`, { replace: true });
      } else {
        setFormError(err.response?.status === 400 ? err.response.data.error : t(authErrorKey(err)));
      }
    } finally {
      setSaving(false);
    }
  };

  if (!pending || courses === null) return <BrandedLoader variant="screen" label={t('session.checking')} />;

  const field = (name, label, { hint, type = 'text', ltr = false, autoComplete, inputMode } = {}) => (
    <div>
      <label htmlFor={`profile-${name}`} className="text-xs font-semibold uppercase tracking-wider text-light-accent/70">{label}</label>
      <input
        ref={(node) => { fields.current[name] = node; }}
        id={`profile-${name}`}
        name={name}
        type={type}
        dir={ltr ? 'ltr' : undefined}
        inputMode={inputMode}
        autoComplete={autoComplete}
        value={form[name]}
        onChange={update(name)}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `profile-${name}-error` : hint ? `profile-${name}-hint` : undefined}
        className={`${inputClass(errors[name])} ${ltr ? 'text-start' : ''}`}
      />
      {errors[name]
        ? <p id={`profile-${name}-error`} className="mt-1.5 text-xs font-medium text-accent">{errors[name]}</p>
        : hint && <p id={`profile-${name}-hint`} className="mt-1.5 text-xs leading-relaxed text-light-accent/45">{hint}</p>}
    </div>
  );

  const select = (name, label, options, hint) => (
    <div>
      <label htmlFor={`profile-${name}`} className="text-xs font-semibold uppercase tracking-wider text-light-accent/70">{label}</label>
      <select
        ref={(node) => { fields.current[name] = node; }}
        id={`profile-${name}`}
        name={name}
        value={form[name]}
        onChange={update(name)}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `profile-${name}-error` : hint ? `profile-${name}-hint` : undefined}
        className={inputClass(errors[name])}
      >
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {errors[name]
        ? <p id={`profile-${name}-error`} className="mt-1.5 text-xs font-medium text-accent">{errors[name]}</p>
        : hint && <p id={`profile-${name}-hint`} className="mt-1.5 text-xs leading-relaxed text-light-accent/45">{hint}</p>}
    </div>
  );

  return (
    <div dir={dir} lang={lang} className="min-h-screen bg-primary px-5 py-8 sm:px-8">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
        <Link to="/"><Brand /></Link>
        <LanguageToggle />
      </div>
      <main className="mx-auto max-w-xl py-10" aria-labelledby="profile-heading">
        <h1 id="profile-heading" className="font-display text-2xl font-bold text-light-accent">{t(pinMode ? 'profile.pinTitle' : 'profile.title')}</h1>
        <p className="mt-1.5 text-sm text-light-accent/60">{pinMode ? (pending.email ? t('profile.pinVerified', { email: pending.email }) : t('profile.pinSubtitle')) : t('profile.subtitle', { email: pending.email })}</p>

        {pinMode && !pending.email ? (
          <div className="mt-8">
            {formError && <p role="alert" className="mb-4 text-sm text-accent">{formError}</p>}
            <EmailVerification onVerified={(email) => { setFormError(''); setPending({ email, name: '' }); }} />
          </div>
        ) : (

        <form onSubmit={submit} noValidate className="mt-8 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <Stepper step={step} t={t} />
          {formError && (
            <p role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3 py-2.5 text-sm text-accent">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{formError}
            </p>
          )}

          {step === 1 ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">{field('student_name', t('profile.name'), { hint: t('profile.name.hint'), autoComplete: 'name' })}</div>
              {field('id_student', t('profile.id'), { hint: t('profile.id.hint'), ltr: true, inputMode: 'numeric', autoComplete: 'username' })}
              <div className="hidden sm:block" />
              {field('pin', t('profile.pin'), { hint: t('profile.pin.hint'), type: 'password', ltr: true, autoComplete: 'new-password' })}
              {field('pin_confirm', t('profile.pinConfirm'), { type: 'password', ltr: true, autoComplete: 'new-password' })}
              <div className="sm:col-span-2">
                {courses.length
                  ? select('course_presentation_id', t('profile.course'), courses.map((course) => ({
                    value: String(course.id),
                    label: `${course.code_module} / ${course.code_presentation} — ${t('profile.course.day', { day: course.current_day })}`,
                  })), t('profile.course.hint'))
                  : <p role="alert" className="text-sm text-accent">{t('profile.course.none')}</p>}
              </div>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {select('gender', t('profile.gender'), ['M', 'F'].map((value) => ({ value, label: t(`profile.gender.${value}`) })))}
              {select('age_band', t('profile.age'), AGES.map((value) => ({ value, label: t(`profile.age.${value}`) })))}
              {select('disability', t('profile.disability'), [{ value: 'N', label: t('profile.no') }, { value: 'Y', label: t('profile.yes') }], t('profile.disability.hint'))}
              {select('highest_education', t('profile.education'), EDUCATION.map((value) => ({ value, label: value })))}
              {select('imd_band', t('profile.imd'), IMD.map((value) => ({ value, label: value })), t('profile.imd.hint'))}
              {field('num_of_prev_attempts', t('profile.attempts'), { hint: t('profile.attempts.hint'), type: 'number', ltr: true, inputMode: 'numeric' })}
              {field('studied_credits', t('profile.credits'), { hint: t('profile.credits.hint'), type: 'number', ltr: true, inputMode: 'numeric' })}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            {step === 2
              ? <button type="button" onClick={() => setStep(1)} className="button-outline"><ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />{t('profile.back')}</button>
              : <Link to="/login" className="text-sm text-light-accent/55 hover:text-light-accent">{t('profile.cancel')}</Link>}
            <button type="submit" disabled={saving || !courses.length} aria-busy={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-secondary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
              {step === 1 ? t('profile.next') : saving ? t('profile.submitting') : t('profile.submit')}
              {step === 1 && <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />}
            </button>
          </div>
        </form>
        )}
      </main>
    </div>
  );
}
