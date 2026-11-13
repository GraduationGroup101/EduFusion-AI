-- Existing approvals retain their invitation-based reservation rules. Only new
-- approval decisions reserve a seat independently of a paid invitation.
ALTER TABLE public.beta_applications
  ADD COLUMN decision_reserved BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN onboarding_hash TEXT UNIQUE CHECK (onboarding_hash ~ '^[a-f0-9]{64}$'),
  ADD COLUMN onboarding_authorized_by BIGINT REFERENCES public.app_users(id),
  ADD COLUMN onboarding_authorized_at TIMESTAMPTZ,
  ADD COLUMN onboarding_expires_at TIMESTAMPTZ,
  ADD COLUMN account_user_id BIGINT UNIQUE REFERENCES public.app_users(id),
  ADD CONSTRAINT beta_onboarding_grant_consistent CHECK (
    (onboarding_hash IS NULL AND onboarding_expires_at IS NULL)
    OR (status = 'approved' AND decision_reserved AND onboarding_authorized_by IS NOT NULL
      AND onboarding_authorized_at IS NOT NULL AND onboarding_expires_at IS NOT NULL
      AND onboarding_expires_at > onboarding_authorized_at AND account_user_id IS NULL)
  ),
  ADD CONSTRAINT beta_account_activated_consistent CHECK (
    account_user_id IS NULL OR (status = 'active' AND decision_reserved AND onboarding_hash IS NULL
      AND onboarding_authorized_by IS NOT NULL)
  );

-- The persisted OAuth intent is still 'login'. Older readers reject the
-- restricted owner even if they receive a callback started by a newer reader.
ALTER TABLE public.oauth_flows ADD COLUMN onboarding_hash TEXT
  CHECK (onboarding_hash IS NULL OR (intent = 'login' AND beta_invitation_id IS NULL
    AND onboarding_hash ~ '^[a-f0-9]{64}$'));
ALTER TABLE public.app_users ADD COLUMN early_access_only BOOLEAN NOT NULL DEFAULT FALSE
  CHECK (NOT early_access_only OR (role = 'learner' AND NOT is_active));

-- Keep the ordinary account disabled at the database boundary. Only the
-- dedicated cookie and account-only resolver can use this owner's session.
CREATE FUNCTION public.edufusion_register_early_access_learner(p_name TEXT, p_email TEXT, p_education TEXT)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE v_id BIGINT;
BEGIN
  v_id := public.edufusion_register_learner(p_name, p_email, p_education, NULL, NULL);
  UPDATE public.app_users SET early_access_only = TRUE, is_active = FALSE WHERE id = v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.edufusion_register_early_access_learner(TEXT, TEXT, TEXT) FROM PUBLIC;

-- Keep the authorization types mutually exclusive during an image rollback.
CREATE FUNCTION public.edufusion_check_paid_invitation_scope() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.beta_applications WHERE id = NEW.application_id
    AND (onboarding_hash IS NOT NULL OR account_user_id IS NOT NULL)) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Account-only application cannot have a paid invitation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER beta_paid_invitation_scope BEFORE INSERT ON public.beta_invitations
FOR EACH ROW EXECUTE FUNCTION public.edufusion_check_paid_invitation_scope();
REVOKE ALL ON FUNCTION public.edufusion_check_paid_invitation_scope() FROM PUBLIC;

DO $$
DECLARE role_name NAME;
BEGIN
  -- Remove grants inherited from database-owner default privileges before
  -- exposing the fixed registration function to the Backend runtime only.
  FOR role_name IN
    SELECT DISTINCT r.rolname FROM pg_catalog.pg_proc p
    CROSS JOIN LATERAL pg_catalog.aclexplode(p.proacl) a
    JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
    WHERE p.oid IN ('public.edufusion_register_early_access_learner(text,text,text)'::regprocedure,
      'public.edufusion_check_paid_invitation_scope()'::regprocedure)
      AND a.grantee <> p.proowner
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.edufusion_register_early_access_learner(text,text,text),
      public.edufusion_check_paid_invitation_scope() FROM %I', role_name);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'edufusion_backend_runtime') THEN
    GRANT EXECUTE ON FUNCTION public.edufusion_register_early_access_learner(TEXT, TEXT, TEXT) TO edufusion_backend_runtime;
    GRANT SELECT (early_access_only) ON public.app_users TO edufusion_backend_runtime;
    REVOKE INSERT ON public.beta_applications FROM edufusion_backend_runtime;
    GRANT INSERT (id, campaign_id, name, email, education_level, intended_use, lang, status, created_at)
      ON public.beta_applications TO edufusion_backend_runtime;
    GRANT UPDATE (decision_reserved, onboarding_hash, onboarding_authorized_by, onboarding_authorized_at,
      onboarding_expires_at, account_user_id) ON public.beta_applications TO edufusion_backend_runtime;
  END IF;
END $$;
