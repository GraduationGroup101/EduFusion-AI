-- Database admission is opt-in for one account-trial campaign and fund epoch.
-- The migration creates no binding and grants no service access to the new paths.
CREATE TABLE public.beta_database_spend_campaign (
  fund_id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (fund_id),
  campaign_id UUID NOT NULL UNIQUE REFERENCES public.beta_campaigns(id),
  epoch UUID NOT NULL,
  bound_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (fund_id) REFERENCES public.beta_spend_fund(id)
);

CREATE INDEX beta_spend_audit_latest_monitor ON public.beta_spend_audit(id DESC)
  WHERE event = 'monitor';

CREATE FUNCTION public.beta_database_spend_check(pid UUID, expected_epoch UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE binding public.beta_database_spend_campaign; participant public.beta_participants;
  fund public.beta_spend_fund; monitor public.beta_spend_audit;
BEGIN
  -- Match the existing reservation lock order. The fund lock covers the check,
  -- reservation and dispatch until COMMIT, including an emergency pause.
  SELECT p.* INTO participant FROM public.beta_participants p
    JOIN public.beta_campaigns c ON c.id=p.campaign_id
    JOIN public.beta_applications a ON a.id=p.application_id
      AND a.campaign_id=c.id AND a.account_user_id=p.app_user_id
    JOIN public.auth_identities i ON i.app_user_id=p.app_user_id
      AND i.provider='google' AND i.provider_subject=p.google_subject
      AND i.email_verified AND i.email=a.email
    WHERE p.id=pid AND c.capacity=5 AND c.work_enabled AND c.approvals_open
      AND NOT c.activation_open AND NOT c.invite_required
      AND a.status='active' AND a.decision_reserved AND a.onboarding_authorized_by IS NOT NULL
    FOR UPDATE OF p FOR SHARE OF c, a, i;
  IF participant.id IS NULL OR participant.revoked_at IS NOT NULL
    OR participant.expires_at<=clock_timestamp()
    OR participant.expires_at>participant.activated_at+interval '168 hours'
    OR EXISTS(SELECT 1 FROM public.beta_operator_cases WHERE participant_id=pid AND state<>'resolved')
  THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;

  SELECT * INTO fund FROM public.beta_spend_fund WHERE id FOR UPDATE;
  SELECT * INTO binding FROM public.beta_database_spend_campaign
    WHERE fund_id AND epoch=expected_epoch FOR SHARE;
  IF binding.campaign_id IS DISTINCT FROM participant.campaign_id OR fund.epoch IS DISTINCT FROM expected_epoch
    OR fund.paused IS DISTINCT FROM FALSE OR fund.cohort_limit<>5
    OR fund.ceiling>50000000 OR fund.participant_ceiling>5000000
  THEN RAISE EXCEPTION 'beta_spend_paused'; END IF;

  SELECT * INTO monitor FROM public.beta_spend_audit WHERE event='monitor' ORDER BY id DESC LIMIT 1;
  IF monitor.id IS NULL OR monitor.created_at<binding.bound_at
    OR monitor.created_at<clock_timestamp()-interval '10 minutes'
    OR jsonb_typeof(monitor.data->'active') IS DISTINCT FROM 'array'
    OR (monitor.data->'active') - 'budget_low'::text <> '[]'::jsonb
    OR EXISTS(SELECT 1 FROM public.beta_spend_reservations
      WHERE state='uncertain' OR accounted>amount OR
        (state IN ('reserved','dispatched') AND created_at<clock_timestamp()-interval '15 minutes'))
  THEN RAISE EXCEPTION 'beta_spend_monitor_hold'; END IF;
END $$;

CREATE FUNCTION public.beta_database_spend_admit(pid UUID, kind TEXT, target UUID,
  boundary_name TEXT, profile_hash TEXT, reservation UUID, expected_epoch UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE saved JSONB; admitted UUID;
BEGIN
  PERFORM public.beta_database_spend_check(pid,expected_epoch);
  -- Reuse the existing quota/target binding and serialized participant, pilot,
  -- provider and feature liability checks. A replay never produces a new dispatch.
  saved:=public.beta_spend_reserve(pid,kind,target,boundary_name,profile_hash,reservation);
  UPDATE public.beta_spend_reservations r SET state='dispatched'
    WHERE r.id=(saved->>'id')::uuid AND r.id=reservation AND r.state='reserved'
      AND r.witness IS NULL
      AND EXISTS(SELECT 1 FROM public.beta_spend_profiles
        WHERE id=r.profile_id AND expires_at>clock_timestamp())
    RETURNING r.id INTO admitted;
  IF admitted IS NULL THEN RAISE EXCEPTION 'beta_spend_already_admitted'; END IF;
  INSERT INTO public.beta_spend_audit(event,data) VALUES('database_dispatch',
    jsonb_build_object('reservation',admitted,'epoch',expected_epoch,'profile',profile_hash));
  RETURN admitted;
END $$;

-- Some installations have default grants. Remove them explicitly, including
-- grants to the runtime and operator. The protected rollout will wire access.
DO $$ DECLARE grantee TEXT; BEGIN
  REVOKE ALL ON public.beta_database_spend_campaign FROM PUBLIC;
  REVOKE ALL ON FUNCTION public.beta_database_spend_check(UUID,UUID),
    public.beta_database_spend_admit(UUID,TEXT,UUID,TEXT,TEXT,UUID,UUID) FROM PUBLIC;
  FOR grantee IN SELECT rolname FROM pg_roles WHERE rolname<>current_user AND rolname NOT LIKE 'pg_%' LOOP
    EXECUTE format('REVOKE ALL ON public.beta_database_spend_campaign FROM %I',grantee);
    EXECUTE format('REVOKE ALL ON FUNCTION public.beta_database_spend_check(UUID,UUID),
      public.beta_database_spend_admit(UUID,TEXT,UUID,TEXT,TEXT,UUID,UUID) FROM %I',grantee);
  END LOOP;
END $$;
