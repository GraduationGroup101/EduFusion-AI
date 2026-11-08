-- Additive, review-only. No login, membership, rollout or launch approval.
CREATE TABLE beta_spend_fund(
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK(id), epoch UUID NOT NULL DEFAULT gen_random_uuid(),
  paused BOOLEAN NOT NULL DEFAULT TRUE, ceiling BIGINT NOT NULL DEFAULT 50000000 CHECK(ceiling BETWEEN 1 AND 50000000),
  participant_ceiling BIGINT NOT NULL DEFAULT 5000000 CHECK(participant_ceiling BETWEEN 1 AND 50000000),
  warning_remaining BIGINT NOT NULL DEFAULT 5000000 CHECK(warning_remaining>=0),
  cohort_limit INTEGER NOT NULL DEFAULT 5 CHECK(cohort_limit IN (5,20)),
  witness_sequence BIGINT NOT NULL DEFAULT 0 CHECK(witness_sequence>=0),
  witness_head TEXT NOT NULL DEFAULT repeat('0',64) CHECK(witness_head ~ '^[a-f0-9]{64}$')
);
INSERT INTO beta_spend_fund(id) VALUES(TRUE);
CREATE TABLE beta_spend_profiles(
  id TEXT PRIMARY KEY CHECK(id ~ '^[a-f0-9]{64}$'), boundary TEXT NOT NULL,
  manifest TEXT NOT NULL CHECK(manifest ~ '^[a-f0-9]{64}$'), amount BIGINT NOT NULL CHECK(amount BETWEEN 0 AND 50000000),
  provider TEXT NOT NULL CHECK(provider ~ '^[a-z0-9_-]{1,60}$'), provider_ceiling BIGINT NOT NULL CHECK(provider_ceiling BETWEEN 1 AND 50000000),
  feature_ceiling BIGINT NOT NULL CHECK(feature_ceiling BETWEEN 1 AND 50000000),
  profile JSONB NOT NULL, evidence JSONB NOT NULL, expires_at TIMESTAMPTZ NOT NULL,
  actor_id BIGINT NOT NULL REFERENCES app_users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE beta_spend_reservations(
  id UUID PRIMARY KEY, participant_id UUID NOT NULL REFERENCES beta_participants(id),
  campaign_id UUID NOT NULL REFERENCES beta_campaigns(id), target_kind TEXT NOT NULL CHECK(target_kind IN ('operation','study')),
  target_id UUID NOT NULL, boundary TEXT NOT NULL, profile_id TEXT NOT NULL REFERENCES beta_spend_profiles(id),
  amount BIGINT NOT NULL CHECK(amount>=0), accounted BIGINT NOT NULL CHECK(accounted>=0),
  state TEXT NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','dispatched','uncertain','completed','settled','released')),
  witness JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(target_kind,target_id)
);
CREATE TABLE beta_spend_profile_providers(
  profile_id TEXT NOT NULL REFERENCES beta_spend_profiles(id), provider TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK(amount>=0), ceiling BIGINT NOT NULL CHECK(ceiling BETWEEN 1 AND 50000000),
  PRIMARY KEY(profile_id,provider)
);
CREATE INDEX beta_spend_campaign ON beta_spend_reservations(campaign_id);
CREATE INDEX beta_spend_participant ON beta_spend_reservations(participant_id);
CREATE TABLE beta_spend_reports(
  id UUID PRIMARY KEY, reservation_id UUID NOT NULL REFERENCES beta_spend_reservations(id),
  provider_reference TEXT NOT NULL CHECK(length(provider_reference) BETWEEN 1 AND 200),
  actual_micro_usd BIGINT NOT NULL CHECK(actual_micro_usd>=0), evidence JSONB NOT NULL,
  final BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(reservation_id,provider_reference,final)
);
CREATE TABLE beta_spend_audit(
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id BIGINT REFERENCES app_users(id),
  event TEXT NOT NULL, data JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE beta_spend_commands(
  actor_id BIGINT NOT NULL REFERENCES app_users(id), request_id UUID NOT NULL,
  request_hash TEXT NOT NULL, response JSONB NOT NULL, PRIMARY KEY(actor_id,request_id)
);
CREATE TABLE beta_spend_meters(
  id UUID PRIMARY KEY, reservation_id UUID NOT NULL REFERENCES beta_spend_reservations(id),
  kind TEXT NOT NULL CHECK(kind IN ('model','tts','stt')), amount BIGINT NOT NULL CHECK(amount>=0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE beta_spend_provider_observations(
  call_id UUID PRIMARY KEY REFERENCES beta_spend_meters(id), provider_reference TEXT NOT NULL,
  actual_micro_usd BIGINT NOT NULL CHECK(actual_micro_usd>=0), created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE beta_spend_dispatches(
  id UUID PRIMARY KEY, reservation_id UUID NOT NULL REFERENCES beta_spend_reservations(id),
  call_key TEXT NOT NULL CHECK(length(call_key) BETWEEN 1 AND 100),
  kind TEXT NOT NULL CHECK(kind IN ('dispatch','inference','model','tts','stt')),
  amount BIGINT NOT NULL CHECK(amount>=0), witness JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(), UNIQUE(reservation_id,call_key)
);
CREATE UNIQUE INDEX beta_spend_one_http_dispatch ON beta_spend_dispatches(reservation_id) WHERE kind='dispatch';
DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['beta_spend_profiles','beta_spend_profile_providers','beta_spend_reports','beta_spend_audit','beta_spend_commands','beta_spend_meters','beta_spend_provider_observations','beta_spend_dispatches'] LOOP
    EXECUTE format('CREATE TRIGGER immutable_spend_record BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.beta_operator_immutable()',t);
  END LOOP;
END $$;

CREATE FUNCTION beta_spend_reserve(pid UUID,kind TEXT,target UUID,boundary_name TEXT,profile_hash TEXT,reservation UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE fund public.beta_spend_fund; profile public.beta_spend_profiles; saved public.beta_spend_reservations;
  participant public.beta_participants; total BIGINT; feature TEXT;
BEGIN
  -- The fund lock serializes every campaign/provider/participant in this pilot.
  SELECT * INTO fund FROM public.beta_spend_fund WHERE id FOR UPDATE;
  SELECT * INTO participant FROM public.beta_participants WHERE id=pid;
  SELECT * INTO saved FROM public.beta_spend_reservations WHERE target_kind=kind AND target_id=target;
  IF saved.id IS NOT NULL THEN
    IF saved.participant_id<>pid OR saved.boundary<>boundary_name OR saved.profile_id<>profile_hash THEN RAISE EXCEPTION 'beta_spend_conflict'; END IF;
    RETURN to_jsonb(saved);
  END IF;
  IF fund.paused OR participant.id IS NULL OR participant.revoked_at IS NOT NULL OR participant.expires_at<=clock_timestamp()
    OR NOT EXISTS(SELECT 1 FROM public.beta_campaigns WHERE id=participant.campaign_id AND work_enabled)
    OR EXISTS(SELECT 1 FROM public.beta_operator_cases WHERE participant_id=pid AND state<>'resolved') THEN RAISE EXCEPTION 'beta_spend_paused'; END IF;
  IF (SELECT count(*) FROM public.beta_participants WHERE application_id IS NOT NULL)>fund.cohort_limit THEN RAISE EXCEPTION 'beta_spend_cohort'; END IF;
  IF kind='operation' THEN
    SELECT o.feature INTO feature FROM public.beta_operations o WHERE o.id=target AND o.participant_id=pid AND o.status='reserved';
    IF feature IS NULL THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
    IF boundary_name<>(CASE feature
      WHEN 'document_generation' THEN 'question_generator' WHEN 'general_message' THEN 'general_chat'
      WHEN 'document_message' THEN 'document_chat' WHEN 'document_ingest' THEN 'document_ingest'
      WHEN 'lecture_source' THEN 'scribe_video' WHEN 'visual_source' THEN 'visual_video'
      WHEN 'oral_session' THEN 'oral_session'
      WHEN 'lecture_message' THEN CASE WHEN EXISTS(SELECT 1 FROM public.beta_study_work w WHERE w.operation_id=target AND w.kind='chat') THEN 'study_chat' ELSE 'lecture_chat' END
      WHEN 'lecture_quiz' THEN CASE WHEN EXISTS(SELECT 1 FROM public.beta_study_work w WHERE w.operation_id=target AND w.kind='quiz') THEN 'study_quiz' ELSE 'lecture_quiz' END END) THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
  ELSIF kind='study' THEN
    IF boundary_name<>'study_prepare' OR NOT EXISTS(SELECT 1 FROM public.beta_study_work w WHERE w.id=target AND w.kind='prepare' AND w.participant_id=pid AND w.state IN ('queued','running') AND w.started_at IS NULL) THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
  ELSE RAISE EXCEPTION 'beta_spend_binding'; END IF;
  SELECT * INTO profile FROM public.beta_spend_profiles WHERE id=profile_hash AND boundary=boundary_name AND expires_at>clock_timestamp();
  IF profile.id IS NULL THEN RAISE EXCEPTION 'beta_spend_pricing'; END IF;
  SELECT COALESCE(sum(accounted),0) INTO total FROM public.beta_spend_reservations;
  IF total+profile.amount>fund.ceiling THEN RAISE EXCEPTION 'beta_spend_exhausted'; END IF;
  IF (SELECT COALESCE(sum(accounted),0) FROM public.beta_spend_reservations WHERE participant_id=pid)+profile.amount>fund.participant_ceiling THEN RAISE EXCEPTION 'beta_spend_participant_limit'; END IF;
  IF (SELECT COALESCE(sum(r.accounted),0) FROM public.beta_spend_reservations r JOIN public.beta_spend_profiles p ON p.id=r.profile_id WHERE p.provider=profile.provider)+profile.amount>(SELECT min(provider_ceiling) FROM public.beta_spend_profiles WHERE provider=profile.provider) THEN RAISE EXCEPTION 'beta_spend_provider_limit'; END IF;
  IF EXISTS(SELECT 1 FROM public.beta_spend_profile_providers a WHERE a.profile_id=profile.id AND a.amount+
    (SELECT COALESCE(sum(old.amount),0) FROM public.beta_spend_profile_providers old JOIN public.beta_spend_reservations r ON r.profile_id=old.profile_id WHERE old.provider=a.provider AND r.accounted>0)>
    (SELECT min(ceiling) FROM public.beta_spend_profile_providers limits WHERE limits.provider=a.provider)) THEN RAISE EXCEPTION 'beta_spend_provider_limit'; END IF;
  IF (SELECT COALESCE(sum(accounted),0) FROM public.beta_spend_reservations WHERE boundary=boundary_name)+profile.amount>profile.feature_ceiling THEN RAISE EXCEPTION 'beta_spend_feature_limit'; END IF;
  INSERT INTO public.beta_spend_reservations(id,participant_id,campaign_id,target_kind,target_id,boundary,profile_id,amount,accounted)
    VALUES(reservation,pid,participant.campaign_id,kind,target,boundary_name,profile_hash,profile.amount,profile.amount) RETURNING * INTO saved;
  INSERT INTO public.beta_spend_audit(event,data) VALUES('reserve',jsonb_build_object('reservation',reservation,'amount',profile.amount,'target',target));
  RETURN to_jsonb(saved);
END $$;

CREATE FUNCTION beta_spend_dispatch(reservation UUID,expected_sequence BIGINT,expected_head TEXT,receipt JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE fund public.beta_spend_fund; r public.beta_spend_reservations;
BEGIN
  SELECT * INTO fund FROM public.beta_spend_fund WHERE id FOR UPDATE;
  SELECT * INTO r FROM public.beta_spend_reservations WHERE id=reservation FOR UPDATE;
  IF r.state<>'reserved' THEN RETURN FALSE; END IF;
  IF receipt IS NULL OR NOT (receipt ?& ARRAY['epoch','sequence','previous_head','reservation_id','amount','head','created','expires_at'])
    OR fund.paused OR fund.witness_sequence<>expected_sequence OR fund.witness_head<>expected_head
    OR (receipt->>'sequence')::bigint<>expected_sequence+1 OR receipt->>'previous_head'<>expected_head
    OR receipt->>'reservation_id'<>reservation::text OR receipt->>'epoch'<>fund.epoch::text
    OR (receipt->>'amount')::bigint<>r.amount OR COALESCE(receipt->>'head','') !~ '^[a-f0-9]{64}$'
    OR (receipt->>'expires_at')::timestamptz<=clock_timestamp() OR COALESCE((receipt->>'created')::boolean,FALSE)<>TRUE
    OR NOT EXISTS(SELECT 1 FROM public.beta_spend_profiles WHERE id=r.profile_id AND expires_at>clock_timestamp()) THEN RAISE EXCEPTION 'beta_spend_witness_mismatch'; END IF;
  UPDATE public.beta_spend_fund SET witness_sequence=expected_sequence+1,witness_head=receipt->>'head' WHERE id;
  UPDATE public.beta_spend_reservations SET state='dispatched',witness=receipt WHERE id=reservation;
  INSERT INTO public.beta_spend_audit(event,data) VALUES('dispatch',jsonb_build_object('reservation',reservation,'receipt',receipt));
  RETURN TRUE;
END $$;

CREATE FUNCTION beta_spend_runtime_fund() RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result JSONB; BEGIN
  SELECT to_jsonb(f) INTO result FROM public.beta_spend_fund f WHERE id FOR UPDATE;
  RETURN result;
END $$;

-- Even an old/alternate adapter cannot dispatch without financial admission.
CREATE FUNCTION beta_spend_operation_guard() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF NEW.status='dispatched' AND OLD.status='reserved' AND NOT EXISTS(
    SELECT 1 FROM public.beta_spend_reservations WHERE target_id=NEW.id AND target_kind='operation' AND participant_id=NEW.participant_id AND state='dispatched'
  ) THEN RAISE EXCEPTION 'beta_spend_required'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER beta_spend_operation_guard BEFORE UPDATE OF status ON beta_operations FOR EACH ROW EXECUTE FUNCTION beta_spend_operation_guard();

CREATE FUNCTION beta_spend_read(auth_hash TEXT) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT; result JSONB; BEGIN
  actor:=public.beta_operator_actor(auth_hash);
  SELECT jsonb_build_object('fund',to_jsonb(f),'accounted_micro_usd',(SELECT COALESCE(sum(accounted),0) FROM public.beta_spend_reservations),
    'reported_micro_usd',(SELECT COALESCE(sum(GREATEST(
      COALESCE((SELECT max(actual_micro_usd) FROM public.beta_spend_reports WHERE reservation_id=r.id),0),
      COALESCE((SELECT sum(o.actual_micro_usd) FROM public.beta_spend_provider_observations o JOIN public.beta_spend_meters m ON m.id=o.call_id WHERE m.reservation_id=r.id),0))),0) FROM public.beta_spend_reservations r),
    'participants',(SELECT count(*) FROM public.beta_participants),
    'uncertain',(SELECT count(*) FROM public.beta_spend_reservations WHERE state IN ('reserved','dispatched','uncertain')),
    'profiles',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'boundary',boundary,'expires_at',expires_at,'manifest',manifest,'amount',amount,'created_at',created_at)), '[]') FROM public.beta_spend_profiles),
    'by_boundary',(SELECT COALESCE(jsonb_object_agg(boundary,total),'{}') FROM (SELECT boundary,sum(accounted) AS total FROM public.beta_spend_reservations GROUP BY boundary) b),
    'by_provider',(SELECT COALESCE(jsonb_object_agg(provider,total),'{}') FROM (SELECT p.provider,sum(r.accounted) AS total FROM public.beta_spend_reservations r JOIN public.beta_spend_profiles p ON p.id=r.profile_id GROUP BY p.provider) p))
    INTO result FROM public.beta_spend_fund f WHERE id;
  RETURN result;
END $$;

CREATE FUNCTION beta_spend_observe(target UUID,new_state TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF new_state NOT IN ('uncertain','completed') THEN RAISE EXCEPTION 'beta_spend_invalid'; END IF;
  -- Success and quota release do not release money. No timeout-based refunds.
  UPDATE public.beta_spend_reservations SET state=new_state WHERE target_id=target AND state IN ('dispatched','uncertain');
END $$;
CREATE FUNCTION beta_spend_meter(target UUID,call_id UUID,call_kind TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE r public.beta_spend_reservations; p public.beta_spend_profiles; meter_amount BIGINT; BEGIN
  PERFORM 1 FROM public.beta_spend_fund WHERE id AND NOT paused FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'beta_spend_paused'; END IF;
  SELECT * INTO r FROM public.beta_spend_reservations WHERE target_id=target AND boundary='oral_session' AND state='dispatched' FOR UPDATE;
  SELECT * INTO p FROM public.beta_spend_profiles WHERE id=r.profile_id AND expires_at>clock_timestamp();
  meter_amount:=(p.profile->'meters'->>call_kind)::bigint;
  IF meter_amount IS NULL OR meter_amount<0 OR call_kind NOT IN ('model','tts','stt') THEN RAISE EXCEPTION 'beta_spend_pricing'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.beta_spend_dispatches d WHERE d.id=call_id AND d.reservation_id=r.id AND d.kind=call_kind AND d.amount=meter_amount) THEN RAISE EXCEPTION 'beta_spend_required'; END IF;
  IF EXISTS(SELECT 1 FROM public.beta_spend_meters WHERE id=call_id) THEN RAISE EXCEPTION 'beta_spend_already_admitted'; END IF;
  IF (SELECT COALESCE(sum(m.amount),0) FROM public.beta_spend_meters m WHERE reservation_id=r.id)+meter_amount>r.amount THEN RAISE EXCEPTION 'beta_spend_session_limit'; END IF;
  INSERT INTO public.beta_spend_meters(id,reservation_id,kind,amount) VALUES(call_id,r.id,call_kind,meter_amount);
END $$;

CREATE FUNCTION beta_spend_child(reservation UUID,call_id UUID,key TEXT,call_kind TEXT,liability BIGINT,receipt JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE fund public.beta_spend_fund; r public.beta_spend_reservations; BEGIN
  SELECT * INTO fund FROM public.beta_spend_fund WHERE id FOR UPDATE;
  SELECT * INTO r FROM public.beta_spend_reservations WHERE id=reservation;
  IF call_kind IN ('model','tts','stt') AND r.boundary<>'oral_session'
    OR call_kind='inference' AND r.boundary NOT IN ('study_prepare','study_chat','study_quiz')
    OR call_kind='dispatch' AND (key<>'dispatch' OR r.boundary IN ('oral_session','study_prepare','study_chat','study_quiz')) THEN RAISE EXCEPTION 'beta_spend_binding'; END IF;
  IF receipt IS NULL OR NOT (receipt ?& ARRAY['epoch','sequence','previous_head','reservation_id','call_id','call_key','amount','head','created','expires_at'])
    OR fund.paused OR r.state<>'dispatched' OR COALESCE(receipt->>'epoch','')<>fund.epoch::text
    OR (receipt->>'sequence')::bigint<>fund.witness_sequence+1 OR receipt->>'previous_head'<>fund.witness_head
    OR receipt->>'reservation_id'<>r.id::text OR receipt->>'call_id'<>call_id::text
    OR receipt->>'call_key'<>key OR (receipt->>'amount')::bigint<>liability
    OR COALESCE(receipt->>'head','') !~ '^[a-f0-9]{64}$' OR COALESCE((receipt->>'created')::boolean,FALSE)<>TRUE
    OR (receipt->>'expires_at')::timestamptz<=clock_timestamp() THEN RAISE EXCEPTION 'beta_spend_witness_mismatch'; END IF;
  IF call_kind IN ('model','tts','stt') AND liability+(SELECT COALESCE(sum(amount),0) FROM public.beta_spend_dispatches WHERE reservation_id=r.id AND kind IN ('model','tts','stt'))>r.amount THEN RAISE EXCEPTION 'beta_spend_session_limit'; END IF;
  INSERT INTO public.beta_spend_dispatches(id,reservation_id,call_key,kind,amount,witness) VALUES(call_id,r.id,key,call_kind,liability,receipt);
  UPDATE public.beta_spend_fund SET witness_sequence=witness_sequence+1,witness_head=receipt->>'head' WHERE id;
  INSERT INTO public.beta_spend_audit(event,data) VALUES('paid_boundary',jsonb_build_object('reservation',r.id,'call_id',call_id,'kind',call_kind,'receipt',receipt));
END $$;

CREATE FUNCTION beta_spend_admin(auth_hash TEXT,request UUID,command JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT; cached public.beta_spend_commands; fund public.beta_spend_fund; r public.beta_spend_reservations;
  result JSONB; digest TEXT; name TEXT; resolved_amount BIGINT; report_id UUID;
BEGIN
  actor:=public.beta_operator_actor(auth_hash);
  PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||request::text,7958));
  digest:=encode(sha256(convert_to(command::text,'UTF8')),'hex');
  SELECT * INTO cached FROM public.beta_spend_commands WHERE actor_id=actor AND request_id=request;
  IF cached.request_id IS NOT NULL THEN
    IF cached.request_hash<>digest THEN RAISE EXCEPTION 'beta_spend_conflict'; END IF; RETURN cached.response;
  END IF;
  IF COALESCE(length(command->>'reason'),0) NOT BETWEEN 10 AND 500 OR octet_length(command::text)>64000 THEN RAISE EXCEPTION 'beta_spend_invalid'; END IF;
  SELECT * INTO fund FROM public.beta_spend_fund WHERE id FOR UPDATE;
  name:=command->>'command';
  IF name='pause' THEN
    UPDATE public.beta_spend_fund SET paused=TRUE WHERE id;
  ELSE
    IF NOT fund.paused OR EXISTS(SELECT 1 FROM public.beta_campaigns WHERE work_enabled) THEN RAISE EXCEPTION 'beta_spend_launch_live'; END IF;
    IF command->>'epoch'<>fund.epoch::text OR command->'evidence' IS NULL THEN RAISE EXCEPTION 'beta_spend_evidence'; END IF;
    IF name='profile' THEN
      INSERT INTO public.beta_spend_profiles(id,boundary,manifest,amount,provider,provider_ceiling,feature_ceiling,profile,evidence,expires_at,actor_id)
        VALUES(command->>'id',command->>'boundary',command->>'manifest',(command->>'amount')::bigint,command->>'provider',
          (command->>'provider_ceiling')::bigint,(command->>'feature_ceiling')::bigint,command->'profile',command->'evidence',(command->>'expires_at')::timestamptz,actor);
      INSERT INTO public.beta_spend_profile_providers(profile_id,provider,amount,ceiling)
        SELECT command->>'id',a->>'provider',(a->>'amount')::bigint,(a->>'ceiling')::bigint FROM jsonb_array_elements(command->'allocations') a;
    ELSIF name='limits' THEN
      IF (command->>'ceiling')::bigint>fund.ceiling OR (command->>'ceiling')::bigint<(SELECT COALESCE(sum(accounted),0) FROM public.beta_spend_reservations) THEN RAISE EXCEPTION 'beta_spend_invalid'; END IF;
      UPDATE public.beta_spend_fund SET ceiling=(command->>'ceiling')::bigint,participant_ceiling=(command->>'participant_ceiling')::bigint,
        warning_remaining=(command->>'warning_remaining')::bigint WHERE id;
    ELSIF name='expand' THEN
      IF fund.cohort_limit<>5 OR (SELECT count(*) FROM public.beta_participants WHERE application_id IS NOT NULL)<>5
        OR EXISTS(SELECT 1 FROM public.beta_spend_reservations WHERE state NOT IN ('settled','released'))
        OR EXISTS(SELECT 1 FROM public.beta_operator_cases WHERE state<>'resolved') THEN RAISE EXCEPTION 'beta_spend_checkpoint_incomplete'; END IF;
      UPDATE public.beta_spend_fund SET cohort_limit=20 WHERE id;
    ELSIF name='report' THEN
      SELECT * INTO r FROM public.beta_spend_reservations WHERE id=(command->>'reservation_id')::uuid FOR UPDATE;
      resolved_amount:=(command->>'actual_micro_usd')::bigint; report_id:=(command->>'report_id')::uuid;
      IF r.id IS NULL OR resolved_amount<0 THEN RAISE EXCEPTION 'beta_spend_invalid'; END IF;
      INSERT INTO public.beta_spend_reports(id,reservation_id,provider_reference,actual_micro_usd,evidence,final)
        VALUES(report_id,r.id,command->>'provider_reference',resolved_amount,command->'evidence',FALSE);
      -- Reports are observations, never proof that billing is final. Even a
      -- lower actual cost cannot free headroom while producers can still run.
      IF resolved_amount>r.accounted THEN
        UPDATE public.beta_spend_reservations SET accounted=resolved_amount,state='uncertain' WHERE id=r.id;
        UPDATE public.beta_spend_fund SET paused=TRUE WHERE id;
      END IF;
    ELSIF name='settle' THEN
      PERFORM public.beta_spend_final_target(auth_hash,(command->>'reservation_id')::uuid);
      SELECT * INTO r FROM public.beta_spend_reservations WHERE id=(command->>'reservation_id')::uuid FOR UPDATE;
      IF r.target_kind='operation' AND NOT EXISTS(SELECT 1 FROM public.beta_operations WHERE id=r.target_id AND status IN ('committed','released'))
        OR r.target_kind='study' AND NOT EXISTS(SELECT 1 FROM public.beta_study_work WHERE id=r.target_id AND state IN ('published','terminal'))
        OR EXISTS(SELECT 1 FROM public.beta_operator_cases WHERE participant_id=r.participant_id AND state<>'resolved')
        OR r.boundary='oral_session' AND (EXISTS(SELECT 1 FROM public.edufusion_oral_exam_sessions WHERE id=r.target_id AND ended_at IS NULL)
          OR EXISTS(SELECT 1 FROM public.beta_oral_actions WHERE session_id=r.target_id AND state NOT IN ('done','terminal')))
        THEN RAISE EXCEPTION 'beta_spend_outcome_unresolved'; END IF;
      resolved_amount:=(command->>'actual_micro_usd')::bigint;
      IF r.id IS NULL OR r.state IN ('settled','released') OR resolved_amount<0
        OR resolved_amount<GREATEST((SELECT COALESCE(max(actual_micro_usd),0) FROM public.beta_spend_reports WHERE reservation_id=r.id),
          (SELECT COALESCE(sum(o.actual_micro_usd),0) FROM public.beta_spend_provider_observations o JOIN public.beta_spend_meters m ON m.id=o.call_id WHERE m.reservation_id=r.id))
        OR COALESCE((command->'evidence'->'claim'->>'producer_fenced')::boolean,FALSE)<>TRUE
        OR COALESCE(command->'evidence'->'claim'->>'fence_sha256','') !~ '^[a-f0-9]{64}$'
        OR command->'evidence'->'claim'->>'verdict'<>'final_billing'
        OR command->'witness' IS NULL OR (command->'witness'->>'sequence')::bigint<>fund.witness_sequence+1
        OR command->'witness'->>'previous_head'<>fund.witness_head
        OR command->'witness'->>'reservation_id'<>r.id::text OR (command->'witness'->>'amount')::bigint<>resolved_amount THEN RAISE EXCEPTION 'beta_spend_evidence'; END IF;
      INSERT INTO public.beta_spend_reports(id,reservation_id,provider_reference,actual_micro_usd,evidence,final)
        VALUES((command->>'report_id')::uuid,r.id,command->>'provider_reference',resolved_amount,command->'evidence',TRUE);
      UPDATE public.beta_spend_reservations SET accounted=resolved_amount,state=CASE WHEN resolved_amount=0 THEN 'released' ELSE 'settled' END WHERE id=r.id;
      UPDATE public.beta_spend_fund SET witness_sequence=witness_sequence+1,witness_head=command->'witness'->>'head' WHERE id;
    ELSE RAISE EXCEPTION 'beta_spend_invalid'; END IF;
  END IF;
  result:=jsonb_build_object('command',name,'request_id',request,'client_request_hash',command->>'client_request_hash');
  INSERT INTO public.beta_spend_audit(actor_id,event,data) VALUES(actor,name,command);
  INSERT INTO public.beta_spend_commands(actor_id,request_id,request_hash,response) VALUES(actor,request,digest,result);
  RETURN result;
END $$;

CREATE FUNCTION beta_spend_cached(auth_hash TEXT,request UUID,client_hash TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT; saved public.beta_spend_commands; BEGIN
  actor:=public.beta_operator_actor(auth_hash);
  SELECT * INTO saved FROM public.beta_spend_commands WHERE actor_id=actor AND request_id=request;
  IF saved.request_id IS NULL THEN RETURN NULL; END IF;
  IF saved.response->>'client_request_hash'<>client_hash THEN RAISE EXCEPTION 'beta_spend_conflict'; END IF;
  RETURN saved.response;
END $$;
CREATE FUNCTION beta_spend_lock(auth_hash TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  PERFORM public.beta_operator_actor(auth_hash);
  PERFORM 1 FROM public.beta_spend_fund WHERE id FOR UPDATE;
  RETURN public.beta_spend_read(auth_hash);
END $$;
CREATE FUNCTION beta_spend_final_target(auth_hash TEXT,reservation UUID) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE r public.beta_spend_reservations; BEGIN
  PERFORM public.beta_operator_actor(auth_hash);
  PERFORM 1 FROM public.beta_spend_fund WHERE id AND paused FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'beta_spend_launch_live'; END IF;
  SELECT * INTO r FROM public.beta_spend_reservations WHERE id=reservation FOR UPDATE;
  IF r.id IS NULL OR r.state IN ('settled','released') THEN RAISE EXCEPTION 'beta_spend_conflict'; END IF;
  IF r.target_kind='operation' AND NOT EXISTS(SELECT 1 FROM public.beta_operations WHERE id=r.target_id AND status IN ('committed','released'))
    OR r.target_kind='study' AND NOT EXISTS(SELECT 1 FROM public.beta_study_work WHERE id=r.target_id AND state IN ('published','terminal'))
    OR EXISTS(SELECT 1 FROM public.beta_operator_cases WHERE participant_id=r.participant_id AND state<>'resolved')
    OR r.boundary='oral_session' AND (EXISTS(SELECT 1 FROM public.edufusion_oral_exam_sessions WHERE id=r.target_id AND ended_at IS NULL)
      OR EXISTS(SELECT 1 FROM public.beta_oral_actions WHERE session_id=r.target_id AND state NOT IN ('done','terminal')))
    THEN RAISE EXCEPTION 'beta_spend_outcome_unresolved'; END IF;
END $$;
CREATE FUNCTION beta_spend_command_lock(auth_hash TEXT,request UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT; BEGIN
  actor:=public.beta_operator_actor(auth_hash);
  PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||request::text,7958));
  RETURN public.beta_spend_lock(auth_hash);
END $$;
CREATE FUNCTION beta_spend_queue(auth_hash TEXT,cursor UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result JSONB; BEGIN
  PERFORM public.beta_operator_actor(auth_hash);
  SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY id),'[]') INTO result FROM (
    SELECT id,participant_id,campaign_id,target_kind,target_id,boundary,profile_id,amount,accounted,state,created_at
      FROM public.beta_spend_reservations WHERE cursor IS NULL OR id>cursor ORDER BY id LIMIT 100) r;
  RETURN result;
END $$;

CREATE FUNCTION beta_spend_cohort_guard() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE maximum INTEGER; BEGIN
  -- Test/legacy manually provisioned rows still count toward the limit. This
  -- trigger only governs canonical invitation activation, not historical reads.
  IF NEW.application_id IS NOT NULL THEN
    SELECT cohort_limit INTO maximum FROM public.beta_spend_fund WHERE id FOR UPDATE;
    IF (SELECT count(*) FROM public.beta_participants WHERE application_id IS NOT NULL)>=maximum THEN RAISE EXCEPTION 'beta_spend_checkpoint_required'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER beta_spend_cohort_guard BEFORE INSERT ON beta_participants FOR EACH ROW EXECUTE FUNCTION beta_spend_cohort_guard();

CREATE FUNCTION beta_spend_study_guard() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF NEW.inference_count>OLD.inference_count AND NOT EXISTS(SELECT 1 FROM public.beta_spend_reservations
    WHERE target_id=NEW.id AND participant_id=NEW.participant_id AND state='dispatched'
    AND boundary=CASE NEW.kind WHEN 'prepare' THEN 'study_prepare' WHEN 'chat' THEN 'study_chat' ELSE 'study_quiz' END) THEN RAISE EXCEPTION 'beta_spend_required'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER beta_spend_study_guard BEFORE UPDATE OF inference_count ON beta_study_work FOR EACH ROW EXECUTE FUNCTION beta_spend_study_guard();
CREATE FUNCTION beta_spend_oral_guard() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.beta_spend_meters m JOIN public.beta_spend_reservations r ON r.id=m.reservation_id
    JOIN public.beta_oral_actions a ON a.session_id=r.target_id WHERE m.id=NEW.id AND a.id=NEW.action_id AND m.kind=NEW.kind)
    THEN RAISE EXCEPTION 'beta_spend_required'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER beta_spend_oral_guard BEFORE INSERT ON beta_oral_calls FOR EACH ROW EXECUTE FUNCTION beta_spend_oral_guard();

CREATE FUNCTION beta_spend_capacity_guard() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF NEW.capacity>(SELECT cohort_limit FROM public.beta_spend_fund WHERE id) THEN RAISE EXCEPTION 'beta_spend_checkpoint_required'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER beta_spend_capacity_guard BEFORE INSERT OR UPDATE OF capacity ON beta_campaigns FOR EACH ROW EXECUTE FUNCTION beta_spend_capacity_guard();

CREATE FUNCTION beta_spend_monitor() RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE fund public.beta_spend_fund; total BIGINT; code TEXT; active TEXT[]:=ARRAY[]::TEXT[]; BEGIN
  SELECT * INTO fund FROM public.beta_spend_fund WHERE id;
  SELECT COALESCE(sum(accounted),0) INTO total FROM public.beta_spend_reservations;
  IF total>=fund.ceiling THEN active:=array_append(active,'budget_exhausted');
  ELSIF fund.ceiling-total<=fund.warning_remaining THEN active:=array_append(active,'budget_low'); END IF;
  IF EXISTS(SELECT 1 FROM public.beta_spend_reservations WHERE state IN ('reserved','dispatched','uncertain') AND created_at<clock_timestamp()-interval '15 minutes') THEN active:=array_append(active,'financial_outcome_pending'); END IF;
  IF EXISTS(SELECT 1 FROM public.beta_spend_profiles p JOIN public.beta_spend_reservations r ON r.profile_id=p.id WHERE p.expires_at<=clock_timestamp() AND r.state IN ('reserved','dispatched','uncertain')) THEN active:=array_append(active,'pricing_expired'); END IF;
  IF NOT EXISTS(SELECT 1 FROM public.beta_spend_profiles WHERE expires_at>clock_timestamp()) THEN active:=array_append(active,'pricing_unverified'); END IF;
  IF EXISTS(SELECT 1 FROM public.beta_spend_reservations WHERE accounted>amount) THEN active:=array_append(active,'reported_overrun'); END IF;
  IF EXISTS(SELECT 1 FROM public.beta_operations o WHERE o.status IN ('dispatched','reconciling') AND NOT EXISTS(SELECT 1 FROM public.beta_spend_reservations r WHERE r.target_id=o.id))
    OR EXISTS(SELECT 1 FROM public.beta_study_work w WHERE w.started_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.beta_spend_reservations r WHERE r.target_id=w.id)) THEN active:=array_append(active,'unpriced_historical_work'); END IF;
  IF EXISTS(SELECT 1 FROM public.beta_spend_reservations r WHERE (SELECT COALESCE(sum(m.amount),0) FROM public.beta_spend_meters m WHERE m.reservation_id=r.id)>r.amount) THEN active:=array_append(active,'meter_inconsistent'); END IF;
  FOREACH code IN ARRAY active LOOP
    INSERT INTO public.beta_operator_alerts(target_kind,target_id,code,severity) VALUES('budget',fund.epoch,code,CASE WHEN code='budget_low' THEN 'warning' ELSE 'critical' END) ON CONFLICT DO NOTHING;
  END LOOP;
  INSERT INTO public.beta_spend_audit(event,data) VALUES('monitor',jsonb_build_object('active',active,'accounted_micro_usd',total));
  RETURN jsonb_build_object('active',active,'accounted_micro_usd',total,'remaining_micro_usd',fund.ceiling-total,'paused',fund.paused);
END $$;

CREATE FUNCTION beta_spend_provider_cost(call_id UUID,reference TEXT,actual BIGINT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE r public.beta_spend_reservations; m public.beta_spend_meters; total BIGINT; BEGIN
  PERFORM 1 FROM public.beta_spend_fund WHERE id FOR UPDATE;
  SELECT * INTO m FROM public.beta_spend_meters WHERE id=call_id;
  SELECT * INTO r FROM public.beta_spend_reservations WHERE id=m.reservation_id;
  IF r.id IS NULL OR actual<0 OR length(reference) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'beta_spend_invalid'; END IF;
  IF EXISTS(SELECT 1 FROM public.beta_spend_provider_observations o WHERE o.call_id=beta_spend_provider_cost.call_id AND (actual_micro_usd<>actual OR provider_reference<>reference)) THEN RAISE EXCEPTION 'beta_spend_conflict'; END IF;
  INSERT INTO public.beta_spend_provider_observations(call_id,provider_reference,actual_micro_usd) VALUES(call_id,reference,actual) ON CONFLICT DO NOTHING;
  SELECT COALESCE(sum(o.actual_micro_usd),0) INTO total FROM public.beta_spend_provider_observations o JOIN public.beta_spend_meters meter ON meter.id=o.call_id WHERE meter.reservation_id=r.id;
  IF actual>m.amount OR total>r.amount THEN
    UPDATE public.beta_spend_fund SET paused=TRUE WHERE id;
    UPDATE public.beta_spend_reservations SET accounted=GREATEST(accounted,total),state='uncertain' WHERE id=r.id;
    INSERT INTO public.beta_operator_alerts(target_kind,target_id,code,severity) VALUES('budget',r.id,'provider_price_overrun','critical') ON CONFLICT DO NOTHING;
  END IF;
END $$;

REVOKE ALL ON beta_spend_fund,beta_spend_profiles,beta_spend_profile_providers,beta_spend_reservations,beta_spend_reports,beta_spend_audit,beta_spend_commands,beta_spend_meters,beta_spend_provider_observations,beta_spend_dispatches FROM PUBLIC;
REVOKE ALL ON FUNCTION beta_spend_reserve(UUID,TEXT,UUID,TEXT,TEXT,UUID),beta_spend_dispatch(UUID,BIGINT,TEXT,JSONB),beta_spend_operation_guard(),beta_spend_read(TEXT),
  beta_spend_observe(UUID,TEXT),beta_spend_meter(UUID,UUID,TEXT),beta_spend_admin(TEXT,UUID,JSONB),beta_spend_cached(TEXT,UUID,TEXT),beta_spend_lock(TEXT),beta_spend_command_lock(TEXT,UUID),beta_spend_final_target(TEXT,UUID),beta_spend_queue(TEXT,UUID),beta_spend_runtime_fund(),beta_spend_cohort_guard(),beta_spend_study_guard(),beta_spend_oral_guard(),beta_spend_capacity_guard(),beta_spend_monitor(),beta_spend_provider_cost(UUID,TEXT,BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION beta_spend_child(UUID,UUID,TEXT,TEXT,BIGINT,JSONB) FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
    GRANT SELECT ON beta_spend_fund,beta_spend_profiles,beta_spend_reservations,beta_spend_meters,beta_spend_dispatches TO edufusion_backend_runtime;
    GRANT EXECUTE ON FUNCTION beta_spend_child(UUID,UUID,TEXT,TEXT,BIGINT,JSONB) TO edufusion_backend_runtime;
    GRANT EXECUTE ON FUNCTION beta_spend_reserve(UUID,TEXT,UUID,TEXT,TEXT,UUID),beta_spend_dispatch(UUID,BIGINT,TEXT,JSONB),beta_spend_runtime_fund(),beta_spend_observe(UUID,TEXT),beta_spend_meter(UUID,UUID,TEXT),beta_spend_provider_cost(UUID,TEXT,BIGINT) TO edufusion_backend_runtime;
  END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_operator') THEN
    GRANT EXECUTE ON FUNCTION beta_spend_read(TEXT),beta_spend_admin(TEXT,UUID,JSONB),beta_spend_cached(TEXT,UUID,TEXT),beta_spend_lock(TEXT),beta_spend_command_lock(TEXT,UUID),beta_spend_final_target(TEXT,UUID),beta_spend_queue(TEXT,UUID) TO edufusion_beta_operator;
  END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_monitor') THEN
    GRANT EXECUTE ON FUNCTION beta_spend_monitor() TO edufusion_beta_monitor;
  END IF;
END $$;
