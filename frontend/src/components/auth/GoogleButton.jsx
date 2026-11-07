import { useState } from 'react';
import toast from 'react-hot-toast';
import { startGoogleSignIn } from '../../services/api';
import { googleErrorKey, useT } from '../../i18n';
import { betaErrorKey } from '../../i18n/beta';

/** Google's sign-in button: the multicolour "G" on a neutral surface, per Google's branding guidelines. */
export default function GoogleButton({ intent, returnTo, label, betaToken }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await startGoogleSignIn(intent, returnTo, betaToken);
    } catch (err) {
      setBusy(false);
      const code = err.response?.data?.code;
      toast.error(t(code?.startsWith('beta_') ? betaErrorKey(code) : googleErrorKey(code)));
    }
  };
  return (
    <button
      type="button"
      onClick={go}
      disabled={busy}
      aria-busy={busy}
      className="inline-flex w-full items-center justify-center gap-3 rounded-xl border border-border bg-surface py-3 text-sm font-semibold text-light-accent transition-colors hover:border-light-accent/30 hover:bg-surface-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/30 disabled:opacity-60"
    >
      <svg className="h-[18px] w-[18px]" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      {label}
    </button>
  );
}
