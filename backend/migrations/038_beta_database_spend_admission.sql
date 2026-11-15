-- Database admission is opt-in for one account-trial campaign and fund epoch.
-- The migration creates no binding or provider headroom records.
CREATE TABLE public.beta_database_spend_campaign (
  fund_id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (fund_id),
  campaign_id UUID NOT NULL UNIQUE REFERENCES public.beta_campaigns(id),
  epoch UUID NOT NULL,
  bound_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (fund_id) REFERENCES public.beta_spend_fund(id)
);

CREATE INDEX beta_spend_audit_latest_monitor ON public.beta_spend_audit(id DESC)
  WHERE event = 'monitor';

CREATE TABLE public.beta_database_spend_tickets (
  call_id UUID PRIMARY KEY REFERENCES public.beta_spend_dispatches(id),
  token_hash TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  subject_digest TEXT NOT NULL CHECK (subject_digest ~ '^[a-f0-9]{64}$'),
  payload_digest TEXT NOT NULL CHECK (payload_digest ~ '^[a-f0-9]{64}$'),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ
);

CREATE TABLE public.beta_database_spend_headroom (
  epoch UUID NOT NULL,
  provider TEXT NOT NULL CHECK (provider ~ '^[a-z0-9_-]{1,60}$'),
  remaining_micro_usd BIGINT NOT NULL CHECK (remaining_micro_usd>=0),
  ordinary_pending_micro_usd BIGINT NOT NULL CHECK (ordinary_pending_micro_usd>=0),
  observed_at TIMESTAMPTZ NOT NULL,
  evidence_reference TEXT NOT NULL CHECK (length(evidence_reference) BETWEEN 10 AND 500),
  PRIMARY KEY(epoch,provider,observed_at)
);

CREATE TRIGGER beta_database_spend_headroom_immutable BEFORE UPDATE OR DELETE
ON public.beta_database_spend_headroom FOR EACH ROW EXECUTE FUNCTION public.beta_operator_immutable();

CREATE FUNCTION public.beta_database_spend_check_headroom(profile_hash TEXT, expected_epoch UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  -- A profile can allocate expenses across different providers. Pending and
  -- completed-but-unreconciled pilot work conservatively retains its original
  -- allocation even if the provider may already include it in reported usage.
  IF NOT EXISTS(SELECT 1 FROM public.beta_spend_profile_providers WHERE profile_id=profile_hash)
    OR EXISTS(
      SELECT 1 FROM public.beta_spend_profile_providers allocation
      LEFT JOIN LATERAL (
        SELECT remaining_micro_usd,ordinary_pending_micro_usd,observed_at
        FROM public.beta_database_spend_headroom h
        WHERE h.epoch=expected_epoch AND h.provider=allocation.provider
        ORDER BY h.observed_at DESC LIMIT 1
      ) latest ON TRUE
      WHERE allocation.profile_id=profile_hash AND (
        latest.observed_at IS NULL OR latest.observed_at>clock_timestamp()
        OR latest.observed_at<clock_timestamp()-interval '10 minutes'
        OR latest.remaining_micro_usd::NUMERIC<latest.ordinary_pending_micro_usd::NUMERIC+(
          SELECT COALESCE(sum(old.amount),0) FROM public.beta_spend_profile_providers old
          JOIN public.beta_spend_reservations r ON r.profile_id=old.profile_id
          WHERE old.provider=allocation.provider AND r.state IN ('reserved','dispatched','uncertain','completed')
        )
      )
    )
  THEN RAISE EXCEPTION 'beta_spend_provider_headroom'; END IF;
END $$;

CREATE FUNCTION public.beta_database_spend_operator_command(auth_hash TEXT, request UUID, command JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE fund public.beta_spend_fund;
BEGIN
  PERFORM public.beta_spend_command_lock(auth_hash,request);
  SELECT * INTO fund FROM public.beta_spend_fund WHERE id;
  IF NOT fund.paused OR COALESCE(command->>'command','') NOT IN ('profile','report')
    OR command->>'epoch' IS DISTINCT FROM fund.epoch::TEXT
    OR NOT EXISTS(SELECT 1 FROM public.beta_database_spend_campaign WHERE epoch=fund.epoch)
    OR COALESCE(length(command->'evidence'->>'reference'),0) NOT BETWEEN 10 AND 500
    OR COALESCE(command->'evidence'->>'sha256','') !~ '^[a-f0-9]{64}$'
    OR command->'evidence'->>'authority' IS DISTINCT FROM 'operator'
  THEN RAISE EXCEPTION 'beta_spend_evidence'; END IF;
  IF command->>'command'='report' AND NOT EXISTS(
    SELECT 1 FROM public.beta_spend_reservations r
    JOIN public.beta_database_spend_campaign b ON b.campaign_id=r.campaign_id AND b.epoch=fund.epoch
    WHERE r.id=(command->>'reservation_id')::UUID AND r.witness IS NULL AND r.state NOT IN ('settled','released')
      AND EXISTS(SELECT 1 FROM public.beta_spend_audit a WHERE a.event='database_dispatch'
        AND a.data->>'reservation'=r.id::TEXT AND a.data->>'epoch'=fund.epoch::TEXT)
  ) THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
  -- Reported cost can only raise accounted liability. It cannot settle or
  -- release a reservation, including when the provider outcome remains unknown.
  RETURN public.beta_spend_admin(auth_hash,request,command);
END $$;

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
    OR EXISTS(SELECT 1 FROM public.beta_oral_calls WHERE state='uncertain')
  THEN RAISE EXCEPTION 'beta_spend_monitor_hold'; END IF;
END $$;

CREATE FUNCTION public.beta_database_spend_take(pid UUID, target UUID, expected_epoch UUID,
  profile_manifest TEXT, call_id UUID, key TEXT, call_kind TEXT, liability BIGINT,
  token_hash TEXT, subject_digest TEXT, payload_digest TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE r public.beta_spend_reservations; p public.beta_spend_profiles;
  amount BIGINT; sequence_limit INTEGER; remote_call BOOLEAN;
BEGIN
  PERFORM public.beta_database_spend_check(pid,expected_epoch);
  SELECT * INTO r FROM public.beta_spend_reservations s
    WHERE s.target_id=target AND s.participant_id=pid AND s.state='dispatched' AND s.witness IS NULL
      AND EXISTS(SELECT 1 FROM public.beta_spend_audit a WHERE a.event='database_dispatch'
        AND a.data->>'reservation'=s.id::text AND a.data->>'epoch'=expected_epoch::text)
    FOR UPDATE;
  SELECT * INTO p FROM public.beta_spend_profiles WHERE id=r.profile_id
    AND manifest=profile_manifest AND expires_at>clock_timestamp();
  IF p.id IS NULL THEN RAISE EXCEPTION 'beta_spend_pricing'; END IF;
  PERFORM public.beta_database_spend_check_headroom(p.id,expected_epoch);
  IF liability IS NULL OR liability<0 THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
  IF EXISTS(SELECT 1 FROM public.beta_spend_dispatches d WHERE d.reservation_id=r.id AND d.call_key=key)
  THEN RAISE EXCEPTION 'beta_spend_already_admitted'; END IF;

  remote_call := call_kind='dispatch';
  CASE call_kind
    WHEN 'dispatch' THEN
      IF key<>'dispatch' OR r.boundary NOT IN ('general_chat','document_ingest','document_chat','lecture_chat',
        'question_generator','lecture_quiz','scribe_video','visual_video')
        OR token_hash IS NULL OR subject_digest IS NULL OR payload_digest IS NULL
      THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
      amount:=r.amount;
    WHEN 'inference' THEN
      sequence_limit:=CASE r.boundary WHEN 'study_prepare' THEN 90 WHEN 'study_chat' THEN 3 WHEN 'study_quiz' THEN 10 END;
      IF sequence_limit IS NULL OR key !~ '^inference:[1-9][0-9]{0,2}$'
        OR split_part(key,':',2)::INTEGER>sequence_limit
      THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
      -- Both durable Study counters fence inference. Bound the pinned cloud
      -- route at its full 131072 input tokens and 4096 output tokens, rounding
      -- each component upward at the configured OpenRouter/Groq price maxima.
      amount:=22119;
      IF amount+(SELECT COALESCE(sum(d.amount),0) FROM public.beta_spend_dispatches d
        WHERE d.reservation_id=r.id AND d.kind='inference')>r.amount
      THEN RAISE EXCEPTION 'beta_spend_session_limit'; END IF;
    WHEN 'model','tts','stt' THEN
      IF r.boundary<>'oral_session' THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
      amount:=(p.profile->'meters'->>call_kind)::BIGINT;
      IF amount IS NULL OR amount<=0 OR amount+(
        SELECT COALESCE(sum(d.amount),0) FROM public.beta_spend_dispatches d
        WHERE d.reservation_id=r.id AND d.kind IN ('model','tts','stt'))>r.amount
      THEN RAISE EXCEPTION 'beta_spend_session_limit'; END IF;
    ELSE RAISE EXCEPTION 'beta_spend_binding';
  END CASE;
  IF amount<liability OR (NOT remote_call AND (token_hash IS NOT NULL OR subject_digest IS NOT NULL OR payload_digest IS NOT NULL))
  THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
  INSERT INTO public.beta_spend_dispatches(id,reservation_id,call_key,kind,amount,witness)
    VALUES(call_id,r.id,key,call_kind,amount,'{"authority":"postgresql"}');
  IF remote_call THEN
    INSERT INTO public.beta_database_spend_tickets(call_id,token_hash,subject_digest,payload_digest,expires_at)
      VALUES(call_id,token_hash,subject_digest,payload_digest,LEAST(p.expires_at,clock_timestamp()+interval '60 seconds'));
  END IF;
  INSERT INTO public.beta_spend_audit(event,data) VALUES('database_paid_boundary',
    jsonb_build_object('reservation',r.id,'call_id',call_id,'kind',call_kind,'amount',amount));
END $$;

CREATE FUNCTION public.beta_database_spend_consume(expected_epoch UUID, ticket_hash TEXT,
  boundary_name TEXT, profile_hash TEXT, revision TEXT, subject TEXT, payload TEXT)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE target RECORD; redeemed UUID;
BEGIN
  SELECT r.participant_id,r.id AS reservation_id,t.call_id INTO target FROM public.beta_database_spend_tickets t
    JOIN public.beta_spend_dispatches d ON d.id=t.call_id
    JOIN public.beta_spend_reservations r ON r.id=d.reservation_id
    WHERE t.token_hash=ticket_hash AND t.subject_digest=subject AND t.payload_digest=payload
      AND t.consumed_at IS NULL AND t.expires_at>clock_timestamp()
      AND r.boundary=boundary_name AND r.profile_id=profile_hash;
  IF NOT FOUND THEN RAISE EXCEPTION 'beta_spend_required'; END IF;
  PERFORM public.beta_database_spend_check(target.participant_id,expected_epoch);
  PERFORM public.beta_database_spend_check_headroom(profile_hash,expected_epoch);
  UPDATE public.beta_database_spend_tickets t SET consumed_at=clock_timestamp()
    FROM public.beta_spend_reservations r JOIN public.beta_spend_profiles p ON p.id=r.profile_id
    WHERE t.call_id=target.call_id AND t.consumed_at IS NULL AND t.expires_at>clock_timestamp()
      AND r.id=target.reservation_id AND r.state='dispatched' AND p.expires_at>clock_timestamp()
      AND p.profile->>'producer_revision'=revision
    RETURNING t.call_id INTO redeemed;
  IF redeemed IS NULL THEN RAISE EXCEPTION 'beta_spend_required'; END IF;
  INSERT INTO public.beta_spend_audit(event,data) VALUES('database_producer_consumed',
    jsonb_build_object('reservation',target.reservation_id,'call_id',redeemed,'boundary',boundary_name));
  RETURN redeemed;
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
  PERFORM public.beta_database_spend_check_headroom(profile_hash,expected_epoch);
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
  REVOKE ALL ON public.beta_database_spend_campaign,public.beta_database_spend_tickets,
    public.beta_database_spend_headroom FROM PUBLIC;
  REVOKE ALL ON FUNCTION public.beta_database_spend_check(UUID,UUID),
    public.beta_database_spend_admit(UUID,TEXT,UUID,TEXT,TEXT,UUID,UUID),
    public.beta_database_spend_take(UUID,UUID,UUID,TEXT,UUID,TEXT,TEXT,BIGINT,TEXT,TEXT,TEXT),
    public.beta_database_spend_consume(UUID,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT),
    public.beta_database_spend_check_headroom(TEXT,UUID),
    public.beta_database_spend_operator_command(TEXT,UUID,JSONB) FROM PUBLIC;
  FOR grantee IN SELECT rolname FROM pg_roles WHERE rolname<>current_user AND rolname NOT LIKE 'pg_%' LOOP
    EXECUTE format('REVOKE ALL ON public.beta_database_spend_campaign,public.beta_database_spend_tickets,
      public.beta_database_spend_headroom FROM %I',grantee);
    EXECUTE format('REVOKE ALL ON FUNCTION public.beta_database_spend_check(UUID,UUID),
      public.beta_database_spend_admit(UUID,TEXT,UUID,TEXT,TEXT,UUID,UUID),
      public.beta_database_spend_take(UUID,UUID,UUID,TEXT,UUID,TEXT,TEXT,BIGINT,TEXT,TEXT,TEXT),
      public.beta_database_spend_consume(UUID,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT),
      public.beta_database_spend_check_headroom(TEXT,UUID),
      public.beta_database_spend_operator_command(TEXT,UUID,JSONB) FROM %I',grantee);
  END LOOP;
END $$;

CREATE FUNCTION public.beta_database_spend_activation(campaign UUID, expected_epoch UUID, profiles TEXT[])
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE binding public.beta_database_spend_campaign; fund public.beta_spend_fund;
  monitor public.beta_spend_audit; profile_hash TEXT;
BEGIN
  SELECT * INTO fund FROM public.beta_spend_fund WHERE id FOR UPDATE;
  SELECT * INTO binding FROM public.beta_database_spend_campaign
    WHERE fund_id AND campaign_id=campaign AND epoch=expected_epoch FOR SHARE;
  IF binding.campaign_id IS NULL OR fund.epoch IS DISTINCT FROM expected_epoch
    OR fund.paused IS DISTINCT FROM FALSE OR fund.cohort_limit<>5
    OR fund.ceiling>50000000 OR fund.participant_ceiling>5000000
    OR COALESCE(cardinality(profiles),0)=0
    OR EXISTS(SELECT 1 FROM public.beta_spend_reservations WHERE state='uncertain' OR accounted>amount)
  THEN RAISE EXCEPTION 'beta_spend_paused'; END IF;
  SELECT * INTO monitor FROM public.beta_spend_audit WHERE event='monitor' ORDER BY id DESC LIMIT 1;
  IF monitor.id IS NULL OR monitor.created_at<binding.bound_at
    OR monitor.created_at<clock_timestamp()-interval '10 minutes'
    OR jsonb_typeof(monitor.data->'active') IS DISTINCT FROM 'array'
    OR (monitor.data->'active') - 'budget_low'::text <> '[]'::jsonb
  THEN RAISE EXCEPTION 'beta_spend_monitor_hold'; END IF;
  FOREACH profile_hash IN ARRAY profiles LOOP
    PERFORM public.beta_database_spend_check_headroom(profile_hash,expected_epoch);
  END LOOP;
END $$;

DO $$ DECLARE grantee TEXT; BEGIN
  REVOKE ALL ON FUNCTION public.beta_database_spend_activation(UUID,UUID,TEXT[]) FROM PUBLIC;
  FOR grantee IN SELECT rolname FROM pg_roles WHERE rolname<>current_user AND rolname NOT LIKE 'pg_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.beta_database_spend_activation(UUID,UUID,TEXT[]) FROM %I',grantee);
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
    GRANT EXECUTE ON FUNCTION public.beta_database_spend_activation(UUID,UUID,TEXT[]),
      public.beta_database_spend_admit(UUID,TEXT,UUID,TEXT,TEXT,UUID,UUID),
      public.beta_database_spend_take(UUID,UUID,UUID,TEXT,UUID,TEXT,TEXT,BIGINT,TEXT,TEXT,TEXT),
      public.beta_database_spend_consume(UUID,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT) TO edufusion_backend_runtime;
  END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_operator') THEN
    GRANT EXECUTE ON FUNCTION public.beta_database_spend_operator_command(TEXT,UUID,JSONB) TO edufusion_beta_operator;
  END IF;
END $$;
