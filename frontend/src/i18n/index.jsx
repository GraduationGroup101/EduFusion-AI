import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { supportsLanguage, translate } from './resources';

const GOOGLE_ERRORS = new Set([
  'google_not_linked', 'google_already_linked', 'signup_disabled', 'domain_not_allowed',
  'email_unverified', 'flow_expired', 'account_disabled', 'google_unavailable',
]);
/** Message key for an error code handed back from the Google sign-in flow. */
export const googleErrorKey = (code) => (GOOGLE_ERRORS.has(code) ? `google.error.${code}` : 'google.error.generic');
const STORAGE_KEY = 'edufusion:lang';

const initialLanguage = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (supportsLanguage(saved)) return saved;
  } catch { /* Storage unavailable: fall back to the browser language. */ }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
};

const LanguageContext = createContext({ lang: 'en', setLang: () => {} });

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(initialLanguage);
  const setLang = useCallback((next) => {
    if (!supportsLanguage(next)) return;
    setLangState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* Preference only. */ }
  }, []);
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** Current language, its text direction and a setter. */
export function useLanguage() {
  const { lang, setLang } = useContext(LanguageContext);
  return { lang, dir: lang === 'ar' ? 'rtl' : 'ltr', setLang, toggle: () => setLang(lang === 'ar' ? 'en' : 'ar') };
}

/** Translator for the current language: t('key', { name: 'value' }). */
export function useT() {
  const { lang } = useContext(LanguageContext);
  return useCallback((key, vars) => translate(lang, key, vars), [lang]);
}

/** A compact button that switches between Arabic and English. */
export function LanguageToggle({ className = '' }) {
  const { lang, toggle } = useLanguage();
  const t = useT();
  return (
    <button type="button" onClick={toggle} aria-label={[t('lang.switch'), t('lang.switchLabel')].join(' · ')}
      className={`rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-light-accent/70 transition-colors hover:border-secondary hover:text-light-accent ${className}`}>
      <span lang={lang === 'ar' ? 'en' : 'ar'}>{t('lang.switch')}</span>
    </button>
  );
}
