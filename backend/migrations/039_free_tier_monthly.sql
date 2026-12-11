-- Monthly free tier for NEW public learner accounts.
--
-- Scope: learner accounts created at or after one explicit UTC rollout cutoff.
-- Existing learners, institutional students, staff, pilot participants and
-- Early Access accounts are never classified here and keep their behaviour.
--
-- This migration is closed by default and stays closed until an operator acts:
--   * no rollout cutoff is set, so no account is classified;
--   * the fund is paused;
--   * no cost profile exists, so every effective allowance is zero.
-- The unit targets below are policy ceilings, not entitlements. A feature opens
-- only with a live, approved, positive per-unit cost envelope.
--
-- Independent of the Early Access/pilot tables' quotas (beta_*): they are read
-- only to exclude those cohorts. All amounts are integer micro-USD.

CREATE FUNCTION public.free_tier_immutable() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'free_tier_immutable';
END $$;

-- The current accounting month: the first day of the UTC calendar month.
CREATE FUNCTION public.free_tier_period() RETURNS DATE
LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT date_trunc('month', clock_timestamp() AT TIME ZONE 'UTC')::date
$$;

-- ---------------------------------------------------------------- cohort

CREATE TABLE public.free_tier_rollout (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  cutoff_at TIMESTAMPTZ NOT NULL,
  set_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER free_tier_rollout_immutable BEFORE UPDATE OR DELETE ON public.free_tier_rollout
FOR EACH ROW EXECUTE FUNCTION public.free_tier_immutable();
CREATE TRIGGER free_tier_rollout_no_truncate BEFORE TRUNCATE ON public.free_tier_rollout
FOR EACH STATEMENT EXECUTE FUNCTION public.free_tier_immutable();

-- One row per classified account, written once. Deliberately no foreign key to
-- app_users: account removal keeps working and the accounting history stays.
CREATE TABLE public.free_tier_assignments (
  app_user_id BIGINT PRIMARY KEY,
  account_created_at TIMESTAMPTZ NOT NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER free_tier_assignments_immutable BEFORE UPDATE OR DELETE ON public.free_tier_assignments
FOR EACH ROW EXECUTE FUNCTION public.free_tier_immutable();
CREATE TRIGGER free_tier_assignments_no_truncate BEFORE TRUNCATE ON public.free_tier_assignments
FOR EACH STATEMENT EXECUTE FUNCTION public.free_tier_immutable();

-- ---------------------------------------------------------------- policy

-- Ceilings can be lowered by the owner but never raised above these values.
CREATE TABLE public.free_tier_fund (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  paused BOOLEAN NOT NULL DEFAULT TRUE,
  pause_reason TEXT NOT NULL DEFAULT 'closed_by_default' CHECK (length(btrim(pause_reason)) BETWEEN 3 AND 200),
  account_month_ceiling_micro_usd BIGINT NOT NULL DEFAULT 500000
    CHECK (account_month_ceiling_micro_usd BETWEEN 0 AND 500000),
  platform_month_ceiling_micro_usd BIGINT NOT NULL DEFAULT 150000000
    CHECK (platform_month_ceiling_micro_usd BETWEEN 0 AND 150000000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO public.free_tier_fund DEFAULT VALUES;

CREATE TABLE public.free_tier_policy (
  feature TEXT PRIMARY KEY CHECK (feature ~ '^[a-z_]{3,40}$'),
  target_units INTEGER NOT NULL CHECK (target_units BETWEEN 0 AND 1000),
  bounds JSONB NOT NULL DEFAULT '{}'::jsonb
);
INSERT INTO public.free_tier_policy(feature, target_units, bounds) VALUES
  ('file_quiz', 4, '{"max_questions": 10, "max_upload_bytes": 4194304}'),
  ('transcript', 2, '{"max_minutes": 60}'),
  ('lecture_chat', 20, '{}'),
  ('lecture_quiz', 2, '{"max_questions": 10}'),
  ('general_chat', 0, '{}'),
  ('document_ingest', 0, '{}'),
  ('document_chat', 0, '{}'),
  ('study_preparation', 0, '{}'),
  ('study_chat', 0, '{}'),
  ('study_quiz', 0, '{}'),
  ('visual_notes', 0, '{}'),
  ('oral_session', 0, '{}'),
  ('paid_fallback', 0, '{}');

-- A verified provider cost for one unit of a feature. None is seeded.
CREATE TABLE public.free_tier_profiles (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  feature TEXT NOT NULL REFERENCES public.free_tier_policy(feature),
  provider TEXT NOT NULL CHECK (provider ~ '^[a-z0-9_]{2,40}$'),
  unit_envelope_micro_usd BIGINT NOT NULL CHECK (unit_envelope_micro_usd > 0),
  max_calls_per_unit INTEGER NOT NULL CHECK (max_calls_per_unit BETWEEN 1 AND 50),
  provider_month_ceiling_micro_usd BIGINT NOT NULL
    CHECK (provider_month_ceiling_micro_usd BETWEEN unit_envelope_micro_usd AND 150000000),
  evidence_reference TEXT NOT NULL CHECK (length(btrim(evidence_reference)) BETWEEN 8 AND 200),
  approved_by TEXT NOT NULL CHECK (length(btrim(approved_by)) BETWEEN 3 AND 100),
  approved_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  CHECK (expires_at > approved_at)
);
CREATE UNIQUE INDEX free_tier_profiles_one_current ON public.free_tier_profiles(feature) WHERE revoked_at IS NULL;

-- ---------------------------------------------------------------- ledger

-- "reserved" is open exposure (reserved, dispatched or uncertain operations);
-- "settled" is what finished operations were charged. One aggregate row per
-- account-month and one per platform-month carry the two spend invariants.
CREATE TABLE public.free_tier_account_months (
  app_user_id BIGINT NOT NULL REFERENCES public.free_tier_assignments(app_user_id),
  period DATE NOT NULL CHECK (EXTRACT(DAY FROM period) = 1),
  reserved_micro_usd BIGINT NOT NULL DEFAULT 0 CHECK (reserved_micro_usd >= 0),
  settled_micro_usd BIGINT NOT NULL DEFAULT 0 CHECK (settled_micro_usd >= 0),
  PRIMARY KEY (app_user_id, period)
);
CREATE TABLE public.free_tier_account_features (
  app_user_id BIGINT NOT NULL REFERENCES public.free_tier_assignments(app_user_id),
  period DATE NOT NULL CHECK (EXTRACT(DAY FROM period) = 1),
  feature TEXT NOT NULL REFERENCES public.free_tier_policy(feature),
  reserved_units INTEGER NOT NULL DEFAULT 0 CHECK (reserved_units >= 0),
  settled_units INTEGER NOT NULL DEFAULT 0 CHECK (settled_units >= 0),
  PRIMARY KEY (app_user_id, period, feature)
);
CREATE TABLE public.free_tier_platform_months (
  period DATE PRIMARY KEY CHECK (EXTRACT(DAY FROM period) = 1),
  reserved_micro_usd BIGINT NOT NULL DEFAULT 0 CHECK (reserved_micro_usd >= 0),
  settled_micro_usd BIGINT NOT NULL DEFAULT 0 CHECK (settled_micro_usd >= 0)
);
CREATE TABLE public.free_tier_provider_months (
  period DATE NOT NULL CHECK (EXTRACT(DAY FROM period) = 1),
  provider TEXT NOT NULL,
  reserved_micro_usd BIGINT NOT NULL DEFAULT 0 CHECK (reserved_micro_usd >= 0),
  settled_micro_usd BIGINT NOT NULL DEFAULT 0 CHECK (settled_micro_usd >= 0),
  PRIMARY KEY (period, provider)
);

-- One unit of a feature for one account, identified by the caller's request key.
CREATE TABLE public.free_tier_operations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  app_user_id BIGINT NOT NULL REFERENCES public.free_tier_assignments(app_user_id),
  feature TEXT NOT NULL REFERENCES public.free_tier_policy(feature),
  provider TEXT NOT NULL,
  profile_id BIGINT NOT NULL REFERENCES public.free_tier_profiles(id),
  period DATE NOT NULL CHECK (EXTRACT(DAY FROM period) = 1),
  request_key TEXT NOT NULL CHECK (request_key ~ '^[A-Za-z0-9_-]{8,100}$'),
  request_hash TEXT NOT NULL CHECK (request_hash ~ '^[a-f0-9]{64}$'),
  state TEXT NOT NULL DEFAULT 'reserved' CHECK (state IN ('reserved', 'dispatched', 'uncertain', 'settled', 'released')),
  envelope_micro_usd BIGINT NOT NULL CHECK (envelope_micro_usd > 0),
  max_calls INTEGER NOT NULL CHECK (max_calls >= 1),
  charged_micro_usd BIGINT CHECK (charged_micro_usd >= 0),
  evidence_reference TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (app_user_id, request_key)
);
CREATE INDEX free_tier_operations_open ON public.free_tier_operations(state, expires_at)
  WHERE state IN ('reserved', 'dispatched', 'uncertain');

-- One row per provider call, written before the call is sent and never changed.
CREATE TABLE public.free_tier_claims (
  operation_id BIGINT NOT NULL REFERENCES public.free_tier_operations(id),
  call_key TEXT NOT NULL CHECK (call_key ~ '^[A-Za-z0-9_-]{1,80}$'),
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (operation_id, call_key)
);
CREATE TRIGGER free_tier_claims_immutable BEFORE UPDATE OR DELETE ON public.free_tier_claims
FOR EACH ROW EXECUTE FUNCTION public.free_tier_immutable();
CREATE TRIGGER free_tier_claims_no_truncate BEFORE TRUNCATE ON public.free_tier_claims
FOR EACH STATEMENT EXECUTE FUNCTION public.free_tier_immutable();

CREATE TABLE public.free_tier_audit (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  event TEXT NOT NULL,
  operation_id BIGINT,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE TRIGGER free_tier_audit_immutable BEFORE UPDATE OR DELETE ON public.free_tier_audit
FOR EACH ROW EXECUTE FUNCTION public.free_tier_immutable();
CREATE TRIGGER free_tier_audit_no_truncate BEFORE TRUNCATE ON public.free_tier_audit
FOR EACH STATEMENT EXECUTE FUNCTION public.free_tier_immutable();

-- ---------------------------------------------------------------- cohort functions

-- Owner only. The cutoff is set once and cannot lie in the past, so accounts
-- that already exist can never be pulled into the cohort.
CREATE FUNCTION public.free_tier_set_rollout(p_cutoff TIMESTAMPTZ) RETURNS TIMESTAMPTZ
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF p_cutoff IS NULL OR p_cutoff < now() THEN RAISE EXCEPTION 'free_tier_cutoff_in_past'; END IF;
  IF EXISTS (SELECT 1 FROM public.free_tier_rollout) THEN RAISE EXCEPTION 'free_tier_rollout_already_set'; END IF;
  INSERT INTO public.free_tier_rollout(cutoff_at) VALUES (p_cutoff);
  INSERT INTO public.free_tier_audit(event, detail) VALUES ('rollout_set', jsonb_build_object('cutoff_at', p_cutoff));
  RETURN p_cutoff;
END $$;

-- 'assigned'       in the cohort (permanent once written, whatever the configuration says later)
-- 'pending'        a new public learner without a verified identity yet: no entitlement, and no legacy access
-- 'not_applicable' every other account
CREATE FUNCTION public.free_tier_classify(p_user BIGINT) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_cutoff TIMESTAMPTZ;
  v_user RECORD;
BEGIN
  IF EXISTS (SELECT 1 FROM public.free_tier_assignments WHERE app_user_id = p_user) THEN RETURN 'assigned'; END IF;
  SELECT cutoff_at INTO v_cutoff FROM public.free_tier_rollout;
  IF v_cutoff IS NULL THEN RETURN 'not_applicable'; END IF;
  SELECT role, created_at, early_access_only INTO v_user FROM public.app_users WHERE id = p_user;
  IF NOT FOUND OR v_user.role <> 'learner' OR v_user.created_at < v_cutoff THEN RETURN 'not_applicable'; END IF;
  -- Early Access accounts and pilot participants have their own contracts.
  IF v_user.early_access_only
    OR EXISTS (SELECT 1 FROM public.beta_participants WHERE app_user_id = p_user)
    OR EXISTS (SELECT 1 FROM public.beta_applications WHERE account_user_id = p_user) THEN
    RETURN 'not_applicable';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.auth_identities WHERE app_user_id = p_user AND email_verified) THEN
    RETURN 'pending';
  END IF;
  INSERT INTO public.free_tier_assignments(app_user_id, account_created_at) VALUES (p_user, v_user.created_at)
    ON CONFLICT (app_user_id) DO NOTHING;
  RETURN 'assigned';
END $$;

-- Amounts only: no money, provider or account identifier leaves this function.
-- "limit" is the effective allowance: zero unless the fund is open and the
-- feature has a live approved cost profile. "pending" includes unresolved
-- operations of earlier months.
CREATE FUNCTION public.free_tier_usage(p_user BIGINT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_period DATE := public.free_tier_period();
  v_paused BOOLEAN;
  v_features JSONB;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.free_tier_assignments WHERE app_user_id = p_user) THEN
    RETURN jsonb_build_object('status', 'not_applicable');
  END IF;
  SELECT paused INTO v_paused FROM public.free_tier_fund;
  SELECT jsonb_agg(jsonb_build_object('feature', x.feature, 'limit', x.effective, 'used', x.used, 'pending', x.pending,
      'available', x.effective - x.used - x.pending > 0) ORDER BY x.feature)
    INTO v_features
    FROM (
      SELECT p.feature,
        CASE WHEN v_paused IS NOT FALSE OR NOT EXISTS (
          SELECT 1 FROM public.free_tier_profiles c
           WHERE c.feature = p.feature AND c.revoked_at IS NULL AND c.expires_at > clock_timestamp()
        ) THEN 0 ELSE p.target_units END AS effective,
        coalesce((SELECT f.settled_units FROM public.free_tier_account_features f
           WHERE f.app_user_id = p_user AND f.feature = p.feature AND f.period = v_period), 0) AS used,
        coalesce((SELECT sum(f.reserved_units) FROM public.free_tier_account_features f
           WHERE f.app_user_id = p_user AND f.feature = p.feature AND f.period <= v_period), 0)::int AS pending
      FROM public.free_tier_policy p
    ) x;
  RETURN jsonb_build_object('status', 'assigned',
    'period_start', to_char(v_period, 'YYYY-MM-DD') || 'T00:00:00Z',
    'renews_at', to_char(v_period + interval '1 month', 'YYYY-MM-DD') || 'T00:00:00Z',
    'features', v_features);
END $$;

-- ---------------------------------------------------------------- operator functions (owner only)

CREATE FUNCTION public.free_tier_set_paused(p_paused BOOLEAN, p_reason TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF p_paused IS NULL THEN RAISE EXCEPTION 'free_tier_invalid_input'; END IF;
  UPDATE public.free_tier_fund SET paused = p_paused, pause_reason = p_reason, updated_at = clock_timestamp() WHERE id;
  INSERT INTO public.free_tier_audit(event, detail) VALUES (CASE WHEN p_paused THEN 'paused' ELSE 'resumed' END,
    jsonb_build_object('reason', p_reason));
END $$;

-- Approves the verified cost of one unit. Replaces the feature's current
-- profile. A feature whose policy ceiling is zero cannot be approved at all.
CREATE FUNCTION public.free_tier_approve_profile(p_feature TEXT, p_provider TEXT, p_unit_micro_usd BIGINT, p_max_calls INTEGER,
  p_provider_month_ceiling_micro_usd BIGINT, p_evidence TEXT, p_approved_by TEXT, p_expires_at TIMESTAMPTZ) RETURNS BIGINT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_fund public.free_tier_fund%ROWTYPE;
  v_target INTEGER;
  v_at TIMESTAMPTZ := clock_timestamp();
  v_id BIGINT;
BEGIN
  SELECT * INTO v_fund FROM public.free_tier_fund WHERE id FOR UPDATE;
  SELECT target_units INTO v_target FROM public.free_tier_policy WHERE feature = p_feature;
  IF v_target IS NULL THEN RAISE EXCEPTION 'free_tier_unknown_feature'; END IF;
  IF v_target = 0 THEN RAISE EXCEPTION 'free_tier_feature_has_no_allowance'; END IF;
  IF p_unit_micro_usd > v_fund.account_month_ceiling_micro_usd THEN
    RAISE EXCEPTION 'free_tier_envelope_exceeds_account_ceiling';
  END IF;
  IF p_expires_at IS NULL OR p_expires_at <= v_at OR p_expires_at > v_at + interval '45 days' THEN
    RAISE EXCEPTION 'free_tier_profile_expiry_out_of_range';
  END IF;
  UPDATE public.free_tier_profiles SET revoked_at = v_at WHERE feature = p_feature AND revoked_at IS NULL;
  INSERT INTO public.free_tier_profiles(feature, provider, unit_envelope_micro_usd, max_calls_per_unit,
      provider_month_ceiling_micro_usd, evidence_reference, approved_by, approved_at, expires_at)
    VALUES (p_feature, p_provider, p_unit_micro_usd, p_max_calls, p_provider_month_ceiling_micro_usd, p_evidence,
      p_approved_by, v_at, p_expires_at)
    RETURNING id INTO v_id;
  INSERT INTO public.free_tier_audit(event, detail) VALUES ('profile_approved',
    jsonb_build_object('profile_id', v_id, 'feature', p_feature, 'approved_by', p_approved_by));
  RETURN v_id;
END $$;

CREATE FUNCTION public.free_tier_revoke_profile(p_profile BIGINT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  PERFORM 1 FROM public.free_tier_fund WHERE id FOR UPDATE;
  UPDATE public.free_tier_profiles SET revoked_at = clock_timestamp() WHERE id = p_profile AND revoked_at IS NULL;
  INSERT INTO public.free_tier_audit(event, detail) VALUES ('profile_revoked', jsonb_build_object('profile_id', p_profile));
END $$;

-- ---------------------------------------------------------------- accounting functions (owner only)
--
-- Not granted to the Backend runtime in this migration: no provider adapter has
-- verified per-call bounds, receipts and a worker guard yet. Every function
-- below first locks the single fund row, so admissions, claims, expiry and
-- settlement are serialized and each check sees committed totals.

-- Reserves one unit, with its full cost envelope, against the feature bucket,
-- the account-month total, the provider bucket and the platform-month total.
-- Unresolved exposure of earlier months counts against the current month.
CREATE FUNCTION public.free_tier_reserve(p_user BIGINT, p_feature TEXT, p_request_key TEXT, p_request_hash TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_fund public.free_tier_fund%ROWTYPE;
  v_operation public.free_tier_operations%ROWTYPE;
  v_profile public.free_tier_profiles%ROWTYPE;
  v_target INTEGER;
  v_period DATE;
  v_total BIGINT;
  v_id BIGINT;
BEGIN
  SELECT * INTO v_fund FROM public.free_tier_fund WHERE id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.free_tier_assignments WHERE app_user_id = p_user) THEN
    RAISE EXCEPTION 'free_tier_not_assigned';
  END IF;
  -- The same request returns its operation without a second debit.
  SELECT * INTO v_operation FROM public.free_tier_operations WHERE app_user_id = p_user AND request_key = p_request_key;
  IF FOUND THEN
    IF v_operation.request_hash <> p_request_hash OR v_operation.feature <> p_feature THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'request_conflict');
    END IF;
    RETURN jsonb_build_object('ok', true, 'replayed', true, 'operation_id', v_operation.id, 'state', v_operation.state);
  END IF;
  SELECT target_units INTO v_target FROM public.free_tier_policy WHERE feature = p_feature;
  IF v_target IS NULL THEN RAISE EXCEPTION 'free_tier_unknown_feature'; END IF;
  IF v_fund.paused THEN RETURN jsonb_build_object('ok', false, 'reason', 'paused'); END IF;
  IF v_target = 0 THEN RETURN jsonb_build_object('ok', false, 'reason', 'feature_disabled'); END IF;
  SELECT * INTO v_profile FROM public.free_tier_profiles
   WHERE feature = p_feature AND revoked_at IS NULL AND expires_at > clock_timestamp();
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'cost_unverified'); END IF;

  v_period := public.free_tier_period();
  SELECT coalesce(sum(reserved_units + CASE WHEN period = v_period THEN settled_units ELSE 0 END), 0) INTO v_total
    FROM public.free_tier_account_features WHERE app_user_id = p_user AND feature = p_feature AND period <= v_period;
  IF v_total + 1 > v_target THEN RETURN jsonb_build_object('ok', false, 'reason', 'quota_exhausted'); END IF;

  SELECT coalesce(sum(reserved_micro_usd + CASE WHEN period = v_period THEN settled_micro_usd ELSE 0 END), 0) INTO v_total
    FROM public.free_tier_account_months WHERE app_user_id = p_user AND period <= v_period;
  IF v_total + v_profile.unit_envelope_micro_usd > v_fund.account_month_ceiling_micro_usd THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'account_budget');
  END IF;

  SELECT coalesce(sum(reserved_micro_usd + CASE WHEN period = v_period THEN settled_micro_usd ELSE 0 END), 0) INTO v_total
    FROM public.free_tier_provider_months WHERE provider = v_profile.provider AND period <= v_period;
  IF v_total + v_profile.unit_envelope_micro_usd > v_profile.provider_month_ceiling_micro_usd THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'provider_budget');
  END IF;

  SELECT coalesce(sum(reserved_micro_usd + CASE WHEN period = v_period THEN settled_micro_usd ELSE 0 END), 0) INTO v_total
    FROM public.free_tier_platform_months WHERE period <= v_period;
  IF v_total + v_profile.unit_envelope_micro_usd > v_fund.platform_month_ceiling_micro_usd THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'platform_budget');
  END IF;

  INSERT INTO public.free_tier_operations(app_user_id, feature, provider, profile_id, period, request_key, request_hash,
      envelope_micro_usd, max_calls, expires_at)
    VALUES (p_user, p_feature, v_profile.provider, v_profile.id, v_period, p_request_key, p_request_hash,
      v_profile.unit_envelope_micro_usd, v_profile.max_calls_per_unit, clock_timestamp() + interval '15 minutes')
    RETURNING id INTO v_id;
  INSERT INTO public.free_tier_account_features(app_user_id, period, feature, reserved_units) VALUES (p_user, v_period, p_feature, 1)
    ON CONFLICT (app_user_id, period, feature) DO UPDATE SET reserved_units = public.free_tier_account_features.reserved_units + 1;
  INSERT INTO public.free_tier_account_months(app_user_id, period, reserved_micro_usd) VALUES (p_user, v_period, v_profile.unit_envelope_micro_usd)
    ON CONFLICT (app_user_id, period) DO UPDATE
      SET reserved_micro_usd = public.free_tier_account_months.reserved_micro_usd + EXCLUDED.reserved_micro_usd;
  INSERT INTO public.free_tier_provider_months(period, provider, reserved_micro_usd) VALUES (v_period, v_profile.provider, v_profile.unit_envelope_micro_usd)
    ON CONFLICT (period, provider) DO UPDATE
      SET reserved_micro_usd = public.free_tier_provider_months.reserved_micro_usd + EXCLUDED.reserved_micro_usd;
  INSERT INTO public.free_tier_platform_months(period, reserved_micro_usd) VALUES (v_period, v_profile.unit_envelope_micro_usd)
    ON CONFLICT (period) DO UPDATE
      SET reserved_micro_usd = public.free_tier_platform_months.reserved_micro_usd + EXCLUDED.reserved_micro_usd;
  RETURN jsonb_build_object('ok', true, 'replayed', false, 'operation_id', v_id, 'state', 'reserved');
END $$;

-- Records one provider call before it is sent. "send" is true exactly once per
-- call key; a repeated claim returns the operation's state and must not be
-- sent again. Nothing is debited here: the envelope was reserved already.
CREATE FUNCTION public.free_tier_claim(p_operation BIGINT, p_call_key TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_fund public.free_tier_fund%ROWTYPE;
  v_operation public.free_tier_operations%ROWTYPE;
  v_reason TEXT;
BEGIN
  SELECT * INTO v_fund FROM public.free_tier_fund WHERE id FOR UPDATE;
  SELECT * INTO v_operation FROM public.free_tier_operations WHERE id = p_operation FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'free_tier_unknown_operation'; END IF;
  IF EXISTS (SELECT 1 FROM public.free_tier_claims WHERE operation_id = p_operation AND call_key = p_call_key) THEN
    RETURN jsonb_build_object('ok', true, 'send', false, 'state', v_operation.state);
  END IF;
  v_reason := CASE
    WHEN v_operation.state NOT IN ('reserved', 'dispatched') THEN 'not_claimable'
    WHEN v_fund.paused THEN 'paused'
    WHEN NOT EXISTS (SELECT 1 FROM public.free_tier_profiles
      WHERE id = v_operation.profile_id AND revoked_at IS NULL AND expires_at > clock_timestamp()) THEN 'cost_unverified'
    WHEN v_operation.state = 'reserved' AND v_operation.expires_at <= clock_timestamp() THEN 'expired'
    WHEN (SELECT count(*) FROM public.free_tier_claims WHERE operation_id = p_operation) >= v_operation.max_calls THEN 'call_limit'
  END;
  IF v_reason IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', v_reason, 'state', v_operation.state);
  END IF;
  INSERT INTO public.free_tier_claims(operation_id, call_key) VALUES (p_operation, p_call_key);
  UPDATE public.free_tier_operations SET state = 'dispatched', updated_at = clock_timestamp() WHERE id = p_operation;
  RETURN jsonb_build_object('ok', true, 'send', true, 'state', 'dispatched');
END $$;

-- Returns a reservation that provably never reached a provider: still
-- 'reserved' and without any claim. Callers hold the fund row lock.
CREATE FUNCTION public.free_tier_return_unstarted(p_operation public.free_tier_operations) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  UPDATE public.free_tier_account_features SET reserved_units = reserved_units - 1
   WHERE app_user_id = p_operation.app_user_id AND period = p_operation.period AND feature = p_operation.feature;
  UPDATE public.free_tier_account_months SET reserved_micro_usd = reserved_micro_usd - p_operation.envelope_micro_usd
   WHERE app_user_id = p_operation.app_user_id AND period = p_operation.period;
  UPDATE public.free_tier_provider_months SET reserved_micro_usd = reserved_micro_usd - p_operation.envelope_micro_usd
   WHERE period = p_operation.period AND provider = p_operation.provider;
  UPDATE public.free_tier_platform_months SET reserved_micro_usd = reserved_micro_usd - p_operation.envelope_micro_usd
   WHERE period = p_operation.period;
  UPDATE public.free_tier_operations SET state = 'released', charged_micro_usd = 0, updated_at = clock_timestamp()
   WHERE id = p_operation.id;
END $$;

CREATE FUNCTION public.free_tier_release_unstarted(p_operation BIGINT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_operation public.free_tier_operations%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.free_tier_fund WHERE id FOR UPDATE;
  SELECT * INTO v_operation FROM public.free_tier_operations WHERE id = p_operation FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'free_tier_unknown_operation'; END IF;
  IF v_operation.state <> 'reserved'
    OR EXISTS (SELECT 1 FROM public.free_tier_claims WHERE operation_id = p_operation) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_releasable', 'state', v_operation.state);
  END IF;
  PERFORM public.free_tier_return_unstarted(v_operation);
  RETURN jsonb_build_object('ok', true, 'state', 'released');
END $$;

-- Sweeps expired reservations that were never dispatched. A dispatched or
-- uncertain operation is never touched here, however old it is.
CREATE FUNCTION public.free_tier_expire_unstarted() RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_operation public.free_tier_operations%ROWTYPE;
  v_count INTEGER := 0;
BEGIN
  PERFORM 1 FROM public.free_tier_fund WHERE id FOR UPDATE;
  FOR v_operation IN
    SELECT o.* FROM public.free_tier_operations o
     WHERE o.state = 'reserved' AND o.expires_at <= clock_timestamp()
       AND NOT EXISTS (SELECT 1 FROM public.free_tier_claims c WHERE c.operation_id = o.id)
     ORDER BY o.id FOR UPDATE OF o
  LOOP
    PERFORM public.free_tier_return_unstarted(v_operation);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END $$;

-- Closes a dispatched operation. With trusted billing evidence the actual
-- charge replaces the envelope (zero releases the unit). Without evidence the
-- conservative envelope is kept. A charge above the envelope is recorded in
-- full and pauses the fund. Callers hold the fund row lock.
CREATE FUNCTION public.free_tier_finalize(p_operation public.free_tier_operations, p_actual_micro_usd BIGINT, p_evidence TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_trusted BOOLEAN := p_evidence IS NOT NULL AND length(btrim(p_evidence)) >= 8 AND p_actual_micro_usd IS NOT NULL;
  v_charge BIGINT;
  v_state TEXT;
  v_result JSONB;
BEGIN
  IF p_actual_micro_usd < 0 THEN RAISE EXCEPTION 'free_tier_invalid_input'; END IF;
  v_charge := CASE WHEN v_trusted THEN p_actual_micro_usd
    ELSE GREATEST(p_operation.envelope_micro_usd, coalesce(p_actual_micro_usd, 0)) END;
  v_state := CASE WHEN v_trusted AND v_charge = 0 THEN 'released' ELSE 'settled' END;
  UPDATE public.free_tier_account_features
     SET reserved_units = reserved_units - 1, settled_units = settled_units + CASE WHEN v_state = 'settled' THEN 1 ELSE 0 END
   WHERE app_user_id = p_operation.app_user_id AND period = p_operation.period AND feature = p_operation.feature;
  UPDATE public.free_tier_account_months
     SET reserved_micro_usd = reserved_micro_usd - p_operation.envelope_micro_usd, settled_micro_usd = settled_micro_usd + v_charge
   WHERE app_user_id = p_operation.app_user_id AND period = p_operation.period;
  UPDATE public.free_tier_provider_months
     SET reserved_micro_usd = reserved_micro_usd - p_operation.envelope_micro_usd, settled_micro_usd = settled_micro_usd + v_charge
   WHERE period = p_operation.period AND provider = p_operation.provider;
  UPDATE public.free_tier_platform_months
     SET reserved_micro_usd = reserved_micro_usd - p_operation.envelope_micro_usd, settled_micro_usd = settled_micro_usd + v_charge
   WHERE period = p_operation.period;
  UPDATE public.free_tier_operations
     SET state = v_state, charged_micro_usd = v_charge, evidence_reference = p_evidence, updated_at = clock_timestamp()
   WHERE id = p_operation.id;
  v_result := jsonb_build_object('ok', true, 'state', v_state, 'charged_micro_usd', v_charge);
  IF v_charge > p_operation.envelope_micro_usd THEN
    UPDATE public.free_tier_fund SET paused = TRUE, pause_reason = 'overrun', updated_at = clock_timestamp() WHERE id;
    INSERT INTO public.free_tier_audit(event, operation_id, detail) VALUES ('overrun', p_operation.id,
      jsonb_build_object('envelope_micro_usd', p_operation.envelope_micro_usd, 'charged_micro_usd', v_charge));
    v_result := v_result || jsonb_build_object('overrun', true);
  END IF;
  RETURN v_result;
END $$;

-- The adapter's report after a dispatch. 'uncertain' keeps the whole liability:
-- it is never released automatically and never sent again.
CREATE FUNCTION public.free_tier_report(p_operation BIGINT, p_outcome TEXT, p_actual_micro_usd BIGINT, p_evidence TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_operation public.free_tier_operations%ROWTYPE;
BEGIN
  IF p_outcome IS NULL OR p_outcome NOT IN ('settled', 'uncertain') THEN RAISE EXCEPTION 'free_tier_invalid_input'; END IF;
  PERFORM 1 FROM public.free_tier_fund WHERE id FOR UPDATE;
  SELECT * INTO v_operation FROM public.free_tier_operations WHERE id = p_operation FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'free_tier_unknown_operation'; END IF;
  IF v_operation.state <> 'dispatched' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_reportable', 'state', v_operation.state);
  END IF;
  IF p_outcome = 'uncertain' THEN
    UPDATE public.free_tier_operations SET state = 'uncertain', updated_at = clock_timestamp() WHERE id = p_operation;
    INSERT INTO public.free_tier_audit(event, operation_id) VALUES ('uncertain', p_operation);
    RETURN jsonb_build_object('ok', true, 'state', 'uncertain');
  END IF;
  RETURN public.free_tier_finalize(v_operation, p_actual_micro_usd, p_evidence);
END $$;

-- Operator reconciliation of a dispatched or uncertain operation, in any
-- month, against trusted billing evidence only.
CREATE FUNCTION public.free_tier_reconcile(p_operation BIGINT, p_actual_micro_usd BIGINT, p_evidence TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_operation public.free_tier_operations%ROWTYPE;
BEGIN
  IF p_actual_micro_usd IS NULL OR p_evidence IS NULL OR length(btrim(p_evidence)) < 8 THEN
    RAISE EXCEPTION 'free_tier_evidence_required';
  END IF;
  PERFORM 1 FROM public.free_tier_fund WHERE id FOR UPDATE;
  SELECT * INTO v_operation FROM public.free_tier_operations WHERE id = p_operation FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'free_tier_unknown_operation'; END IF;
  IF v_operation.state NOT IN ('dispatched', 'uncertain') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_reconcilable', 'state', v_operation.state);
  END IF;
  INSERT INTO public.free_tier_audit(event, operation_id, detail) VALUES ('reconciled', p_operation,
    jsonb_build_object('previous_state', v_operation.state));
  RETURN public.free_tier_finalize(v_operation, p_actual_micro_usd, p_evidence);
END $$;

-- ---------------------------------------------------------------- privileges
--
-- Remove everything inherited from default privileges, then expose exactly two
-- read-side functions to the Backend runtime. No table, sequence or accounting
-- function is reachable by any role other than the owner.
DO $$
DECLARE
  item RECORD;
BEGIN
  FOR item IN
    SELECT p.oid::regprocedure::text AS name FROM pg_catalog.pg_proc p
     WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'free\_tier\_%'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', item.name);
  END LOOP;
  FOR item IN
    SELECT p.oid::regprocedure::text AS name, r.rolname FROM pg_catalog.pg_proc p
     CROSS JOIN LATERAL pg_catalog.aclexplode(p.proacl) a
     JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
     WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'free\_tier\_%' AND a.grantee <> p.proowner
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', item.name, item.rolname);
  END LOOP;
  FOR item IN
    SELECT c.oid::regclass::text AS name, c.relkind, a.grantee, r.rolname FROM pg_catalog.pg_class c
     CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) a
     LEFT JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'S') AND c.relname LIKE 'free\_tier\_%'
       AND a.grantee <> c.relowner
  LOOP
    EXECUTE format('REVOKE ALL ON %s %s FROM %s', CASE item.relkind WHEN 'S' THEN 'SEQUENCE' ELSE 'TABLE' END, item.name,
      CASE WHEN item.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(item.rolname) END);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'edufusion_backend_runtime') THEN
    GRANT EXECUTE ON FUNCTION public.free_tier_classify(BIGINT), public.free_tier_usage(BIGINT) TO edufusion_backend_runtime;
  END IF;
END $$;
