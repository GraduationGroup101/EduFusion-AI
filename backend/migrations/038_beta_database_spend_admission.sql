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

-- The consumed dispatch is an operation capability, not reusable authority for
-- billable HTTP. Each producer must obtain a distinct, target-bound child first.
ALTER TABLE public.beta_database_spend_tickets
  ADD COLUMN completed_at TIMESTAMPTZ,
  ADD COLUMN outcome TEXT CHECK(outcome IN ('completed','uncertain'));

CREATE TABLE public.beta_database_spend_calls (
  id UUID PRIMARY KEY,
  dispatch_id UUID NOT NULL REFERENCES public.beta_database_spend_tickets(call_id),
  call_key TEXT NOT NULL CHECK(call_key ~ '^[a-zA-Z0-9:_.-]{1,100}$'),
  kind TEXT NOT NULL CHECK(kind IN ('generation','embedding','transcription','formatting','vision')),
  request_digest TEXT NOT NULL CHECK(request_digest ~ '^[a-f0-9]{64}$'),
  target JSONB NOT NULL,
  amount BIGINT NOT NULL CHECK(amount>=0),
  state TEXT NOT NULL DEFAULT 'admitted' CHECK(state IN ('admitted','confirmed','uncertain')),
  report JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(dispatch_id,call_key)
);

CREATE FUNCTION public.beta_database_spend_target(expected_epoch UUID,ticket_hash TEXT,binding JSONB,live BOOLEAN)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE parent UUID; participant UUID;
BEGIN
  SELECT t.call_id,r.participant_id INTO parent,participant
    FROM public.beta_database_spend_tickets t
    JOIN public.beta_spend_dispatches d ON d.id=t.call_id
    JOIN public.beta_spend_reservations r ON r.id=d.reservation_id
    JOIN public.beta_spend_profiles p ON p.id=r.profile_id
    WHERE t.token_hash=ticket_hash AND t.subject_digest=binding->>'subject'
      AND t.payload_digest=binding->>'payload_digest' AND t.consumed_at IS NOT NULL
      AND r.boundary=binding->>'boundary' AND r.profile_id=binding->>'profile_id'
      AND p.profile->>'producer_revision'=binding->>'producer_revision'
      AND r.witness IS NULL
      AND EXISTS(SELECT 1 FROM public.beta_spend_audit a WHERE a.event='database_dispatch'
        AND a.data->>'reservation'=r.id::TEXT AND a.data->>'epoch'=expected_epoch::TEXT);
  IF parent IS NULL THEN RAISE EXCEPTION 'beta_spend_required'; END IF;
  IF live THEN
    PERFORM public.beta_database_spend_check(participant,expected_epoch);
    PERFORM public.beta_database_spend_check_headroom(binding->>'profile_id',expected_epoch);
  ELSE
    PERFORM 1 FROM public.beta_spend_fund WHERE id AND epoch=expected_epoch FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'beta_spend_restore_hold'; END IF;
  END IF;
  -- Re-read after lock waits: a completed producer can never acquire a child.
  PERFORM 1 FROM public.beta_database_spend_tickets t
    JOIN public.beta_spend_dispatches d ON d.id=t.call_id
    JOIN public.beta_spend_reservations r ON r.id=d.reservation_id
    JOIN public.beta_spend_profiles p ON p.id=r.profile_id
    WHERE t.call_id=parent AND (NOT live OR
      (t.completed_at IS NULL AND p.expires_at>clock_timestamp() AND r.state='dispatched'))
    FOR UPDATE OF t,r;
  IF NOT FOUND THEN RAISE EXCEPTION 'beta_spend_required'; END IF;
  RETURN parent;
END $$;

CREATE FUNCTION public.beta_database_spend_call(expected_epoch UUID,ticket_hash TEXT,binding JSONB,
  child UUID,call_key TEXT,kind TEXT,request_digest TEXT,target JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE parent UUID; r public.beta_spend_reservations; limits JSONB; child_amount BIGINT; maximum INTEGER;
BEGIN
  parent:=public.beta_database_spend_target(expected_epoch,ticket_hash,binding,TRUE);
  SELECT s.* INTO r FROM public.beta_spend_reservations s
    JOIN public.beta_spend_dispatches d ON d.reservation_id=s.id WHERE d.id=parent;
  SELECT p.profile->'calls'->kind INTO limits FROM public.beta_spend_profiles p WHERE p.id=r.profile_id;
  child_amount:=(limits->>'maximum_micro_usd')::BIGINT; maximum:=(limits->>'maximum_calls')::INTEGER;
  IF limits IS NULL OR child_amount IS NULL OR child_amount<0 OR maximum IS NULL OR maximum<1 OR maximum>1000
    OR request_digest !~ '^[a-f0-9]{64}$' OR call_key !~ '^[a-zA-Z0-9:_.-]{1,100}$'
    OR target IS DISTINCT FROM limits-'maximum_calls'-'maximum_micro_usd'-'credential_sha256'
    OR NOT EXISTS(SELECT 1 FROM public.beta_spend_profile_providers a
      WHERE a.profile_id=r.profile_id AND a.provider=target->>'provider' AND a.amount>=child_amount+
        (SELECT COALESCE(sum(c.amount),0) FROM public.beta_database_spend_calls c
          WHERE c.dispatch_id=parent AND c.target->>'provider'=a.provider))
    OR EXISTS(SELECT 1 FROM public.beta_database_spend_calls c WHERE c.dispatch_id=parent
      AND (c.call_key=beta_database_spend_call.call_key OR c.state='uncertain'))
    OR (SELECT count(*) FROM public.beta_database_spend_calls c WHERE c.dispatch_id=parent AND c.kind=beta_database_spend_call.kind)>=maximum
    OR child_amount+(SELECT COALESCE(sum(c.amount),0) FROM public.beta_database_spend_calls c WHERE c.dispatch_id=parent)>r.amount
  THEN RAISE EXCEPTION 'beta_spend_call_binding'; END IF;
  INSERT INTO public.beta_database_spend_calls(id,dispatch_id,call_key,kind,request_digest,target,amount)
    VALUES(child,parent,call_key,kind,request_digest,target,child_amount);
  INSERT INTO public.beta_spend_audit(event,data) VALUES('database_provider_call',
    jsonb_build_object('reservation',r.id,'call_id',child,'dispatch_id',parent,'kind',kind,'amount',child_amount,'request_digest',request_digest,'target',target));
END $$;

CREATE FUNCTION public.beta_database_spend_report(expected_epoch UUID,ticket_hash TEXT,binding JSONB,
  child UUID,request_digest TEXT,receipt JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE parent UUID; c public.beta_database_spend_calls; r public.beta_spend_reservations;
  actual BIGINT; total BIGINT; result TEXT;
BEGIN
  parent:=public.beta_database_spend_target(expected_epoch,ticket_hash,binding,FALSE);
  SELECT * INTO c FROM public.beta_database_spend_calls
    WHERE id=child AND dispatch_id=parent AND beta_database_spend_calls.request_digest=beta_database_spend_report.request_digest FOR UPDATE;
  IF c.id IS NULL THEN RAISE EXCEPTION 'beta_spend_call_binding'; END IF;
  IF c.report=receipt THEN RETURN; END IF;
  IF c.report IS NOT NULL AND c.state<>'uncertain' THEN RAISE EXCEPTION 'beta_spend_conflict'; END IF;
  result:=receipt->>'outcome';
  IF result NOT IN ('confirmed','uncertain') THEN RAISE EXCEPTION 'beta_spend_invalid'; END IF;
  IF result='confirmed' THEN
    actual:=(receipt->>'actual_micro_usd')::BIGINT;
    IF actual IS NULL OR actual<0 OR COALESCE(length(receipt->>'provider_reference'),0) NOT BETWEEN 1 AND 200
      OR EXISTS(SELECT 1 FROM public.beta_database_spend_calls other
        WHERE other.id<>child AND other.target->>'provider'=c.target->>'provider'
          AND other.report->>'provider_reference'=receipt->>'provider_reference')
    THEN RAISE EXCEPTION 'beta_spend_call_binding'; END IF;
  END IF;
  UPDATE public.beta_database_spend_calls SET state=result,report=receipt WHERE id=child;
  SELECT s.* INTO r FROM public.beta_spend_reservations s
    JOIN public.beta_spend_dispatches d ON d.reservation_id=s.id WHERE d.id=parent FOR UPDATE OF s;
  IF result='uncertain' THEN
    UPDATE public.beta_spend_reservations SET state='uncertain' WHERE id=r.id AND state NOT IN ('settled','released');
  ELSE
    SELECT COALESCE(sum((report->>'actual_micro_usd')::BIGINT),0) INTO total
      FROM public.beta_database_spend_calls WHERE dispatch_id=parent AND state='confirmed';
    INSERT INTO public.beta_spend_reports(id,reservation_id,provider_reference,actual_micro_usd,evidence,final)
      VALUES(gen_random_uuid(),r.id,receipt->>'provider_reference',total,
        jsonb_build_object('authority','producer','call_id',child,'request_digest',request_digest,'usage',receipt->'usage'),FALSE);
    IF actual>c.amount OR total>r.amount THEN
      UPDATE public.beta_spend_fund SET paused=TRUE WHERE id;
      UPDATE public.beta_spend_reservations SET accounted=GREATEST(accounted,total),state='uncertain' WHERE id=r.id;
    END IF;
  END IF;
  INSERT INTO public.beta_spend_audit(event,data) VALUES('database_provider_report',
    jsonb_build_object('reservation',r.id,'call_id',child,'outcome',result,'receipt',receipt));
END $$;

CREATE FUNCTION public.beta_database_spend_complete(expected_epoch UUID,ticket_hash TEXT,binding JSONB,outcome TEXT)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE parent UUID; existing TEXT; unresolved BOOLEAN; reservation UUID;
BEGIN
  parent:=public.beta_database_spend_target(expected_epoch,ticket_hash,binding,FALSE);
  SELECT t.outcome INTO existing FROM public.beta_database_spend_tickets t WHERE t.call_id=parent;
  IF existing IS NOT NULL THEN
    IF existing IS DISTINCT FROM outcome THEN RAISE EXCEPTION 'beta_spend_conflict'; END IF;
    RETURN parent;
  END IF;
  IF outcome NOT IN ('completed','uncertain') THEN RAISE EXCEPTION 'beta_spend_invalid'; END IF;
  SELECT EXISTS(SELECT 1 FROM public.beta_database_spend_calls WHERE dispatch_id=parent AND state<>'confirmed') INTO unresolved;
  UPDATE public.beta_database_spend_tickets SET completed_at=clock_timestamp(),outcome=beta_database_spend_complete.outcome WHERE call_id=parent;
  SELECT reservation_id INTO reservation FROM public.beta_spend_dispatches WHERE id=parent;
  IF unresolved OR outcome='uncertain' THEN
    UPDATE public.beta_spend_reservations SET state='uncertain' WHERE id=reservation AND state NOT IN ('settled','released');
  END IF;
  INSERT INTO public.beta_spend_audit(event,data) VALUES('database_producer_complete',
    jsonb_build_object('reservation',reservation,'dispatch_id',parent,'outcome',outcome,'unresolved',unresolved));
  RETURN parent;
END $$;

DO $$ DECLARE grantee TEXT; BEGIN
  REVOKE ALL ON public.beta_database_spend_calls FROM PUBLIC;
  REVOKE ALL ON FUNCTION public.beta_database_spend_target(UUID,TEXT,JSONB,BOOLEAN),
    public.beta_database_spend_call(UUID,TEXT,JSONB,UUID,TEXT,TEXT,TEXT,JSONB),
    public.beta_database_spend_report(UUID,TEXT,JSONB,UUID,TEXT,JSONB),
    public.beta_database_spend_complete(UUID,TEXT,JSONB,TEXT) FROM PUBLIC;
  FOR grantee IN SELECT rolname FROM pg_roles WHERE rolname<>current_user AND rolname NOT LIKE 'pg_%' LOOP
    EXECUTE format('REVOKE ALL ON public.beta_database_spend_calls FROM %I',grantee);
    EXECUTE format('REVOKE ALL ON FUNCTION public.beta_database_spend_target(UUID,TEXT,JSONB,BOOLEAN),
      public.beta_database_spend_call(UUID,TEXT,JSONB,UUID,TEXT,TEXT,TEXT,JSONB),
      public.beta_database_spend_report(UUID,TEXT,JSONB,UUID,TEXT,JSONB),
      public.beta_database_spend_complete(UUID,TEXT,JSONB,TEXT) FROM %I',grantee);
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
    GRANT EXECUTE ON FUNCTION public.beta_database_spend_call(UUID,TEXT,JSONB,UUID,TEXT,TEXT,TEXT,JSONB),
      public.beta_database_spend_report(UUID,TEXT,JSONB,UUID,TEXT,JSONB),
      public.beta_database_spend_complete(UUID,TEXT,JSONB,TEXT) TO edufusion_backend_runtime;
  END IF;
END $$;

-- A usable student result does not prove a provider's uncertain bill is free.
CREATE OR REPLACE FUNCTION public.beta_spend_observe(target UUID,new_state TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF new_state NOT IN ('uncertain','completed') THEN RAISE EXCEPTION 'beta_spend_invalid'; END IF;
  UPDATE public.beta_spend_reservations r SET state=CASE
    WHEN new_state='completed' AND r.witness IS NULL AND (r.accounted>r.amount OR EXISTS(
      SELECT 1 FROM public.beta_spend_dispatches d
      JOIN public.beta_database_spend_tickets t ON t.call_id=d.id
      WHERE d.reservation_id=r.id AND (t.completed_at IS NULL OR t.outcome='uncertain' OR EXISTS(
        SELECT 1 FROM public.beta_database_spend_calls c WHERE c.dispatch_id=t.call_id AND c.state<>'confirmed'))
    )) THEN 'uncertain' ELSE new_state END
    WHERE r.target_id=target AND r.state IN ('dispatched','uncertain');
END $$;

-- Final reconciliation uses the existing operator identity and immutable
-- command/report/audit ledger. No independent signature or Witness adjustment.
CREATE OR REPLACE FUNCTION public.beta_database_spend_operator_command(auth_hash TEXT,request UUID,command JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE fund public.beta_spend_fund; r public.beta_spend_reservations;
  actor BIGINT; cached public.beta_spend_commands; digest TEXT; result JSONB; actual BIGINT; observed BIGINT; name TEXT;
BEGIN
  actor:=public.beta_operator_actor(auth_hash);
  PERFORM public.beta_spend_command_lock(auth_hash,request);
  digest:=encode(sha256(convert_to(command::TEXT,'UTF8')),'hex');
  SELECT * INTO cached FROM public.beta_spend_commands WHERE actor_id=actor AND request_id=request;
  IF cached.request_id IS NOT NULL THEN
    IF cached.request_hash IS DISTINCT FROM digest THEN RAISE EXCEPTION 'beta_spend_conflict'; END IF;
    RETURN cached.response;
  END IF;
  SELECT * INTO fund FROM public.beta_spend_fund WHERE id;
  name:=command->>'command';
  IF NOT fund.paused OR name NOT IN ('profile','report','settle')
    OR command->>'epoch' IS DISTINCT FROM fund.epoch::TEXT
    OR NOT EXISTS(SELECT 1 FROM public.beta_database_spend_campaign WHERE epoch=fund.epoch)
    OR COALESCE(length(command->>'reason'),0) NOT BETWEEN 10 AND 500 OR octet_length(command::TEXT)>64000
    OR COALESCE(length(command->'evidence'->>'reference'),0) NOT BETWEEN 10 AND 500
    OR COALESCE(command->'evidence'->>'sha256','') !~ '^[a-f0-9]{64}$'
    OR command->'evidence'->>'authority' IS DISTINCT FROM 'operator'
  THEN RAISE EXCEPTION 'beta_spend_evidence'; END IF;
  IF name='profile' THEN
    IF command->>'boundary' IN ('general_chat','document_ingest','document_chat','lecture_chat',
      'question_generator','lecture_quiz','scribe_video','visual_video') AND (
      jsonb_typeof(command->'profile'->'calls') IS DISTINCT FROM 'object'
      OR NOT EXISTS(SELECT 1 FROM jsonb_each(command->'profile'->'calls'))
      OR (SELECT COALESCE(sum((v->>'maximum_calls')::NUMERIC*(v->>'maximum_micro_usd')::NUMERIC),0)
        FROM jsonb_each(command->'profile'->'calls') e(k,v))>(command->>'amount')::NUMERIC
    ) THEN RAISE EXCEPTION 'beta_spend_pricing'; END IF;
    RETURN public.beta_spend_admin(auth_hash,request,command);
  END IF;
  SELECT * INTO r FROM public.beta_spend_reservations WHERE id=(command->>'reservation_id')::UUID FOR UPDATE;
  IF r.id IS NULL OR r.witness IS NOT NULL OR r.state IN ('settled','released')
    OR NOT EXISTS(SELECT 1 FROM public.beta_database_spend_campaign b
      WHERE b.campaign_id=r.campaign_id AND b.epoch=fund.epoch)
    OR NOT EXISTS(SELECT 1 FROM public.beta_spend_audit a WHERE a.event='database_dispatch'
      AND a.data->>'reservation'=r.id::TEXT AND a.data->>'epoch'=fund.epoch::TEXT)
  THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
  IF name='report' THEN RETURN public.beta_spend_admin(auth_hash,request,command); END IF;
  PERFORM public.beta_spend_final_target(auth_hash,r.id);
  IF command->'evidence'->>'producer_fenced' IS DISTINCT FROM 'true'
    OR command->'evidence'->>'final_billing' IS DISTINCT FROM 'true'
    OR EXISTS(SELECT 1 FROM public.beta_spend_dispatches d
      LEFT JOIN public.beta_database_spend_tickets t ON t.call_id=d.id
      WHERE d.reservation_id=r.id AND d.kind='dispatch'
        AND (t.consumed_at IS NULL OR t.completed_at IS NULL OR EXISTS(
          SELECT 1 FROM public.beta_database_spend_calls c WHERE c.dispatch_id=d.id AND c.state<>'confirmed')))
  THEN RAISE EXCEPTION 'beta_spend_outcome_unresolved'; END IF;
  actual:=(command->>'actual_micro_usd')::BIGINT;
  SELECT GREATEST(
    (SELECT COALESCE(max(actual_micro_usd),0) FROM public.beta_spend_reports WHERE reservation_id=r.id),
    (SELECT COALESCE(sum(o.actual_micro_usd),0) FROM public.beta_spend_provider_observations o
      JOIN public.beta_spend_meters m ON m.id=o.call_id WHERE m.reservation_id=r.id)
  ) INTO observed;
  IF actual IS NULL OR actual<observed OR actual<0 OR COALESCE(length(command->>'provider_reference'),0) NOT BETWEEN 1 AND 200
  THEN RAISE EXCEPTION 'beta_spend_evidence'; END IF;
  INSERT INTO public.beta_spend_reports(id,reservation_id,provider_reference,actual_micro_usd,evidence,final)
    VALUES((command->>'report_id')::UUID,r.id,command->>'provider_reference',actual,command->'evidence',TRUE);
  UPDATE public.beta_spend_reservations SET accounted=actual,state=CASE WHEN actual=0 THEN 'released' ELSE 'settled' END WHERE id=r.id;
  result:=jsonb_build_object('command',name,'request_id',request,'client_request_hash',command->>'client_request_hash');
  INSERT INTO public.beta_spend_audit(actor_id,event,data) VALUES(actor,'database_settle',command);
  INSERT INTO public.beta_spend_commands(actor_id,request_id,request_hash,response) VALUES(actor,request,digest,result);
  RETURN result;
END $$;
