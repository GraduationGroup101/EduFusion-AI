-- Keep account-only owners inactive for ordinary authentication, including
-- previous readers. Existing sessions retain their current behavior.
ALTER TABLE public.auth_sessions ADD COLUMN early_access_trial BOOLEAN NOT NULL DEFAULT FALSE,
  ADD CONSTRAINT early_access_trial_google_owner CHECK (
    NOT early_access_trial OR (app_user_id IS NOT NULL AND student_id IS NULL AND auth_method = 'google')
  );
