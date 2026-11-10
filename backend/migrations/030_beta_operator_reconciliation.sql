-- Review-only. Operator and monitor login memberships must be provisioned
-- independently; this migration never promotes the ordinary backend runtime.
CREATE TABLE beta_operator_authority(id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK(id), authority UUID NOT NULL DEFAULT gen_random_uuid());
INSERT INTO beta_operator_authority(id) VALUES (TRUE);
CREATE TABLE beta_operator_cases(
  id UUID PRIMARY KEY, target_kind TEXT NOT NULL CHECK(target_kind IN ('operation','study_prepare','oral_action')),
  target_id UUID NOT NULL, participant_id UUID NOT NULL REFERENCES beta_participants(id),
  state TEXT NOT NULL DEFAULT 'held' CHECK(state IN ('held','resolved','permanent_uncertain')),
  outcome TEXT, opened_by BIGINT NOT NULL REFERENCES app_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(), resolved_at TIMESTAMPTZ,
  UNIQUE(target_kind,target_id)
);
CREATE INDEX beta_operator_holds ON beta_operator_cases(participant_id) WHERE state<>'resolved';
CREATE TABLE beta_operator_probes(
  id UUID PRIMARY KEY, case_id UUID NOT NULL REFERENCES beta_operator_cases(id),
  actor_id BIGINT NOT NULL REFERENCES app_users(id), target_version TEXT NOT NULL CHECK(target_version ~ '^[a-f0-9]{64}$'),
  classification TEXT NOT NULL CHECK(classification IN ('recoverable','unavailable','unsupported','unrecoverable','inconsistent')),
  candidate JSONB, candidate_digest TEXT CHECK(candidate_digest ~ '^[a-f0-9]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  CHECK((classification='recoverable')=(candidate IS NOT NULL AND candidate_digest IS NOT NULL))
);
CREATE TABLE beta_operator_plans(
  id UUID PRIMARY KEY, case_id UUID NOT NULL REFERENCES beta_operator_cases(id), actor_id BIGINT NOT NULL REFERENCES app_users(id),
  probe_id UUID REFERENCES beta_operator_probes(id), target_version TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('recover','release_no_work','terminal_paid_failure','retain_unknown')),
  evidence JSONB NOT NULL, evidence_digest TEXT NOT NULL CHECK(evidence_digest ~ '^[a-f0-9]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(), expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE beta_operator_commands(
  actor_id BIGINT NOT NULL REFERENCES app_users(id), request_id UUID NOT NULL,
  request_hash TEXT NOT NULL, response JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  client_request_hash TEXT NOT NULL CHECK(client_request_hash ~ '^[a-f0-9]{64}$'),
  PRIMARY KEY(actor_id,request_id)
);
CREATE TABLE beta_operator_audit(
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, case_id UUID REFERENCES beta_operator_cases(id),
  actor_id BIGINT REFERENCES app_users(id), event TEXT NOT NULL, data JSONB NOT NULL,
  previous_hash TEXT NOT NULL, digest TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX beta_operator_audit_case ON beta_operator_audit(case_id,id);
CREATE TABLE beta_operator_compensations(
  operation_id UUID PRIMARY KEY REFERENCES beta_operations(id), case_id UUID NOT NULL REFERENCES beta_operator_cases(id),
  actor_id BIGINT NOT NULL REFERENCES app_users(id), authorization_ref TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE beta_operator_learning_outbox(
  work_id UUID PRIMARY KEY REFERENCES beta_study_work(id), case_id UUID NOT NULL REFERENCES beta_operator_cases(id),
  token UUID NOT NULL, result_digest TEXT NOT NULL, acknowledged_at TIMESTAMPTZ
);
CREATE TABLE beta_operator_recovered_artifacts(
  action_id UUID PRIMARY KEY REFERENCES beta_oral_actions(id), participant_id UUID NOT NULL REFERENCES beta_participants(id),
  case_id UUID NOT NULL REFERENCES beta_operator_cases(id), body JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE beta_operator_incidents(
  target_kind TEXT NOT NULL CHECK(target_kind IN ('operation','study_prepare','oral_action')), target_id UUID NOT NULL,
  code TEXT NOT NULL CHECK(code IN ('provider_failure','artifact_unavailable','source_unavailable','journal_inconsistent')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(target_kind,target_id,code)
);
CREATE TABLE beta_operator_alerts(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), target_kind TEXT NOT NULL, target_id UUID NOT NULL,
  code TEXT NOT NULL, severity TEXT NOT NULL CHECK(severity IN ('warning','critical')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(), UNIQUE(target_kind,target_id,code)
);
CREATE TABLE beta_operator_alert_acks(
  alert_id UUID PRIMARY KEY REFERENCES beta_operator_alerts(id), actor_id BIGINT NOT NULL REFERENCES app_users(id),
  reason TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE beta_operator_scans(id UUID PRIMARY KEY DEFAULT gen_random_uuid(), summary JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp());

CREATE FUNCTION beta_operator_immutable() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN
  RAISE EXCEPTION 'beta_operator_immutable' USING ERRCODE='42501';
END $$;
DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['beta_operator_authority','beta_operator_probes','beta_operator_plans','beta_operator_commands',
    'beta_operator_audit','beta_operator_compensations','beta_operator_recovered_artifacts','beta_operator_incidents','beta_operator_alerts','beta_operator_alert_acks','beta_operator_scans'] LOOP
    EXECUTE format('CREATE TRIGGER immutable_operator_record BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.beta_operator_immutable()',t);
  END LOOP;
END $$;

-- Fixed search path and qualified relations; no SQL is supplied by the caller.
CREATE FUNCTION beta_operator_actor(auth_hash TEXT) RETURNS BIGINT
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT; BEGIN
  SELECT u.id INTO actor FROM public.auth_sessions s JOIN public.app_users u ON u.id=s.app_user_id
    WHERE s.token_hash=auth_hash AND s.revoked_at IS NULL AND s.idle_expires_at>clock_timestamp()
    AND s.absolute_expires_at>clock_timestamp() AND u.is_active AND u.role='admin' FOR SHARE OF s,u;
  IF actor IS NULL THEN RAISE EXCEPTION 'beta_operator_forbidden' USING ERRCODE='42501'; END IF;
  RETURN actor;
END $$;

CREATE FUNCTION beta_operator_snapshot(kind TEXT,target UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE op public.beta_operations; work public.beta_study_work; act public.beta_oral_actions;
  oral public.beta_oral_sessions; pid UUID; value JSONB;
BEGIN
  IF kind='operation' THEN
    SELECT * INTO op FROM public.beta_operations WHERE id=target; pid:=op.participant_id;
    SELECT * INTO work FROM public.beta_study_work WHERE operation_id=target;
    SELECT * INTO oral FROM public.beta_oral_sessions WHERE operation_id=target;
  ELSIF kind='study_prepare' THEN
    SELECT * INTO work FROM public.beta_study_work WHERE id=target AND operation_id IS NULL;
    pid:=work.participant_id;
  ELSIF kind='oral_action' THEN
    SELECT * INTO act FROM public.beta_oral_actions WHERE id=target;
    SELECT * INTO oral FROM public.beta_oral_sessions WHERE session_id=act.session_id; pid:=oral.participant_id;
  END IF;
  IF pid IS NULL THEN RAISE EXCEPTION 'beta_operator_not_found'; END IF;
  IF oral.session_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.edufusion_oral_exam_sessions s JOIN public.beta_participants p ON p.id=pid
    WHERE s.id=oral.session_id AND s.user_id=p.app_user_id AND s.owner_key='user:'||p.app_user_id::text
  ) THEN RAISE EXCEPTION 'beta_operator_ownership_conflict'; END IF;
  value:=jsonb_build_object('kind',kind,'id',target,'participant_id',pid,
    'operation',CASE WHEN op.id IS NOT NULL THEN to_jsonb(op) ELSE NULL END,
    'work',CASE WHEN work.id IS NOT NULL THEN to_jsonb(work) ELSE NULL END,
    'action',CASE WHEN act.id IS NOT NULL THEN to_jsonb(act) ELSE NULL END,
    'oral',CASE WHEN oral.session_id IS NOT NULL THEN to_jsonb(oral) ELSE NULL END,
    'participant',(SELECT to_jsonb(p) FROM public.beta_participants p WHERE id=pid),
    'receipt',(SELECT to_jsonb(r) FROM public.beta_operation_results r WHERE operation_id=op.id),
    'allowance',(SELECT to_jsonb(b) FROM public.beta_allowances b WHERE participant_id=pid AND feature=op.feature),
    'keys',(SELECT jsonb_agg(jsonb_build_object('key_digest',encode(sha256(convert_to(k.request_key,'UTF8')),'hex'),'request_hash',k.request_hash) ORDER BY k.request_key)
      FROM public.beta_operation_keys k WHERE operation_id=op.id),
    'calls',(SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.beta_oral_calls c WHERE action_id=act.id));
  RETURN jsonb_build_object('data',value,'version',encode(sha256(convert_to(value::text,'UTF8')),'hex'));
END $$;

CREATE FUNCTION beta_operator_event(cid UUID,actor BIGINT,event_name TEXT,payload JSONB) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE previous TEXT; value JSONB; BEGIN
  -- Serialize the global chain, including independent cases and monitor events.
  PERFORM pg_advisory_xact_lock(7947001);
  SELECT digest INTO previous FROM public.beta_operator_audit ORDER BY id DESC LIMIT 1;
  previous:=COALESCE(previous,repeat('0',64));
  value:=jsonb_build_object('case_id',cid,'actor_id',actor,'event',event_name,'data',payload,'at',clock_timestamp());
  INSERT INTO public.beta_operator_audit(case_id,actor_id,event,data,previous_hash,digest)
    VALUES(cid,actor,event_name,value,previous,encode(sha256(convert_to(previous||value::text,'UTF8')),'hex'));
END $$;

CREATE FUNCTION beta_operator_command(auth_hash TEXT,request UUID,command JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT; saved public.beta_operator_commands; c public.beta_operator_cases;
  plan public.beta_operator_plans; probe public.beta_operator_probes; snap JSONB; data JSONB;
  op public.beta_operations; work public.beta_study_work; candidate JSONB; settlement_receipt JSONB;
  result JSONB; hash TEXT; action_name TEXT; expected_evidence JSONB;
BEGIN
  actor:=public.beta_operator_actor(auth_hash);
  hash:=encode(sha256(convert_to(command::text,'UTF8')),'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||request::text,7947));
  SELECT * INTO saved FROM public.beta_operator_commands WHERE actor_id=actor AND request_id=request;
  IF saved.request_id IS NOT NULL THEN
    IF saved.request_hash<>hash THEN RAISE EXCEPTION 'beta_operator_idempotency_conflict'; END IF;
    RETURN saved.response;
  END IF;
  IF octet_length(command::text)>12000000 OR COALESCE(length(btrim(command->>'reason')),0) NOT BETWEEN 10 AND 500
    OR COALESCE(command->>'client_request_hash','') !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'beta_operator_invalid_input';
  END IF;
  action_name:=command->>'command';
  IF action_name='open' THEN
    snap:=public.beta_operator_snapshot(command->>'target_kind',(command->>'target_id')::uuid);
    PERFORM 1 FROM public.beta_participants WHERE id=(snap->'data'->>'participant_id')::uuid FOR UPDATE;
    PERFORM 1 FROM public.beta_campaigns bc JOIN public.beta_participants p ON p.campaign_id=bc.id WHERE p.id=(snap->'data'->>'participant_id')::uuid FOR SHARE OF bc;
    IF EXISTS(SELECT 1 FROM public.beta_campaigns bc JOIN public.beta_participants p ON p.campaign_id=bc.id
      WHERE p.id=(snap->'data'->>'participant_id')::uuid AND bc.work_enabled FOR SHARE OF bc) THEN RAISE EXCEPTION 'beta_operator_campaign_live'; END IF;
    SELECT * INTO c FROM public.beta_operator_cases WHERE target_kind=command->>'target_kind' AND target_id=(command->>'target_id')::uuid FOR UPDATE;
    IF c.id IS NOT NULL AND c.state='resolved' THEN RAISE EXCEPTION 'beta_operator_already_resolved'; END IF;
    IF c.id IS NULL THEN
      INSERT INTO public.beta_operator_cases(id,target_kind,target_id,participant_id,opened_by)
        VALUES((command->>'id')::uuid,command->>'target_kind',(command->>'target_id')::uuid,(snap->'data'->>'participant_id')::uuid,actor) RETURNING * INTO c;
      -- Fence native writers; never reset elapsed time, input or inference counters.
      UPDATE public.beta_study_work SET lease_until=clock_timestamp()-interval '1 second' WHERE id=c.target_id;
      UPDATE public.edufusion_oral_exam_sessions SET lease_token=NULL,lease_until=NULL
        WHERE id=(snap->'data'->'oral'->>'session_id')::uuid;
    END IF;
    result:=jsonb_build_object('case_id',c.id,'state',c.state);
  ELSE
    SELECT * INTO c FROM public.beta_operator_cases WHERE id=(command->>'case_id')::uuid;
    IF c.id IS NULL THEN RAISE EXCEPTION 'beta_operator_not_found'; END IF;
    PERFORM 1 FROM public.beta_participants WHERE id=c.participant_id FOR UPDATE;
    SELECT * INTO c FROM public.beta_operator_cases WHERE id=c.id FOR UPDATE;
    PERFORM 1 FROM public.beta_campaigns bc JOIN public.beta_participants p ON p.campaign_id=bc.id WHERE p.id=c.participant_id FOR SHARE OF bc;
    IF action_name NOT IN ('outbox_ack','ack_alert') AND c.state='resolved' AND action_name<>'compensate' THEN RAISE EXCEPTION 'beta_operator_already_resolved'; END IF;
    IF EXISTS(SELECT 1 FROM public.beta_campaigns bc JOIN public.beta_participants p ON p.campaign_id=bc.id
      WHERE p.id=c.participant_id AND bc.work_enabled FOR SHARE OF bc) THEN RAISE EXCEPTION 'beta_operator_campaign_live'; END IF;
    snap:=public.beta_operator_snapshot(c.target_kind,c.target_id); data:=snap->'data';
    IF (data->>'participant_id')::uuid IS DISTINCT FROM c.participant_id THEN RAISE EXCEPTION 'beta_operator_ownership_conflict'; END IF;
    IF (action_name='compensate' OR action_name='apply' AND (SELECT action FROM public.beta_operator_plans WHERE id=(command->>'plan_id')::uuid)<>'retain_unknown')
      AND EXISTS(SELECT 1 FROM public.beta_allowances b WHERE b.participant_id=c.participant_id AND
      (b.reserved_units<>(SELECT count(*) FROM public.beta_operations o WHERE o.participant_id=b.participant_id AND o.feature=b.feature AND o.status IN ('reserved','dispatched','reconciling'))
      OR b.committed_units<>(SELECT count(*) FROM public.beta_operations o WHERE o.participant_id=b.participant_id AND o.feature=b.feature AND o.status='committed'))) THEN
      RAISE EXCEPTION 'beta_operator_ledger_inconsistent';
    END IF;
    IF action_name IN ('probe','plan','apply') AND snap->>'version'<>command->>'target_version' THEN RAISE EXCEPTION 'beta_operator_stale'; END IF;
    IF action_name='probe' THEN
      SELECT * INTO probe FROM public.beta_operator_probes WHERE case_id=c.id AND actor_id=actor AND target_version=snap->>'version'
        AND classification=command->>'classification' AND candidate_digest IS NOT DISTINCT FROM command->>'candidate_digest' ORDER BY created_at LIMIT 1;
      IF probe.id IS NULL THEN
        INSERT INTO public.beta_operator_probes(id,case_id,actor_id,target_version,classification,candidate,candidate_digest)
          VALUES((command->>'id')::uuid,c.id,actor,snap->>'version',command->>'classification',command->'candidate',command->>'candidate_digest') RETURNING * INTO probe;
      END IF;
      result:=jsonb_build_object('probe_id',probe.id,'target_version',snap->>'version',
        'classification',command->>'classification','candidate_digest',command->>'candidate_digest','challenge',command->'challenge');
    ELSIF action_name='plan' THEN
      IF command->>'action'='recover' THEN
        SELECT * INTO probe FROM public.beta_operator_probes WHERE id=(command->>'probe_id')::uuid AND case_id=c.id;
        IF probe.id IS NULL OR probe.actor_id<>actor OR probe.target_version<>snap->>'version' OR probe.classification<>'recoverable' THEN RAISE EXCEPTION 'beta_operator_no_recovery_proof'; END IF;
      END IF;
      INSERT INTO public.beta_operator_plans(id,case_id,actor_id,probe_id,target_version,action,evidence,evidence_digest,expires_at)
        VALUES((command->>'id')::uuid,c.id,actor,probe.id,snap->>'version',command->>'action',command->'evidence',command->>'evidence_digest',
          LEAST(clock_timestamp()+interval '5 minutes',(command->'evidence'->'claim'->>'expires_at')::timestamptz));
      result:=jsonb_build_object('plan_id',command->>'id','target_version',snap->>'version');
    ELSIF action_name='apply' THEN
      SELECT * INTO plan FROM public.beta_operator_plans WHERE id=(command->>'plan_id')::uuid AND case_id=c.id;
      IF plan.id IS NULL OR plan.actor_id<>actor OR plan.expires_at<=clock_timestamp() OR plan.target_version<>snap->>'version'
        OR plan.evidence_digest<>command->>'evidence_digest' THEN RAISE EXCEPTION 'beta_operator_stale'; END IF;
      expected_evidence:=plan.evidence->'claim';
      IF expected_evidence->>'case_id' IS DISTINCT FROM c.id::text OR expected_evidence->>'target_id' IS DISTINCT FROM c.target_id::text
        OR expected_evidence->>'target_kind' IS DISTINCT FROM c.target_kind OR expected_evidence->>'target_version' IS DISTINCT FROM plan.target_version
        OR expected_evidence->>'action' IS DISTINCT FROM plan.action OR expected_evidence->>'expires_at' IS NULL
        OR (expected_evidence->>'expires_at')::timestamptz<=clock_timestamp()
        OR expected_evidence->>'authority' IS DISTINCT FROM (SELECT authority::text FROM public.beta_operator_authority) THEN RAISE EXCEPTION 'beta_operator_evidence_mismatch'; END IF;
      IF plan.action<>'retain_unknown' AND (expected_evidence->>'producer_fenced')::boolean IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'beta_operator_fence_required'; END IF;
      IF plan.action='retain_unknown' THEN
        UPDATE public.beta_operator_cases SET state='permanent_uncertain',outcome='unknown' WHERE id=c.id;
      ELSE
        IF plan.action='recover' THEN
          SELECT * INTO probe FROM public.beta_operator_probes WHERE id=plan.probe_id;
          IF probe.candidate_digest<>expected_evidence->>'candidate_digest' THEN RAISE EXCEPTION 'beta_operator_evidence_mismatch'; END IF;
          candidate:=probe.candidate; settlement_receipt:=candidate->'receipt';
          IF candidate->>'mode' IS NULL OR candidate->>'mode' NOT IN ('retained','video','study','oral_archive') THEN RAISE EXCEPTION 'beta_operator_no_recovery_proof'; END IF;
        ELSE
          settlement_receipt:=jsonb_build_object('status',CASE WHEN plan.action='release_no_work' THEN 503 ELSE 502 END,
            'body',jsonb_build_object('code',CASE WHEN plan.action='release_no_work' THEN 'beta_operation_released' ELSE 'beta_result_unavailable' END,
              'operation_id',c.target_id,'retryable',FALSE),'context',jsonb_build_object('operator_case_id',c.id));
        END IF;
        IF c.target_kind='oral_action' THEN
          IF plan.action='recover' THEN
            IF data->'action'->>'state'<>'done' OR candidate->>'mode'<>'oral_archive' THEN RAISE EXCEPTION 'beta_operator_no_recovery_proof'; END IF;
            INSERT INTO public.beta_operator_recovered_artifacts(action_id,participant_id,case_id,body)
              VALUES(c.target_id,c.participant_id,c.id,candidate->'body');
          ELSE
            UPDATE public.beta_oral_actions SET state='terminal',error_code=CASE WHEN plan.action='release_no_work' THEN 'provider_uncertain' ELSE 'invalid_output' END,
              operator_evidence='operator-case:'||c.id::text WHERE id=c.target_id AND state IN ('dispatched','uncertain');
            IF NOT FOUND THEN RAISE EXCEPTION 'beta_operator_conflict'; END IF;
          END IF;
        ELSE
          SELECT * INTO op FROM public.beta_operations WHERE id=c.target_id AND participant_id=c.participant_id AND c.target_kind='operation';
          SELECT * INTO work FROM public.beta_study_work WHERE id=c.target_id AND participant_id=c.participant_id
            AND ((c.target_kind='study_prepare' AND operation_id IS NULL) OR (c.target_kind='operation' AND operation_id=c.target_id));
          IF plan.action='recover' AND ((candidate->>'mode'='study' AND (work.id IS NULL OR work.started_at IS NULL))
            OR candidate->>'mode'='oral_archive') THEN RAISE EXCEPTION 'beta_operator_no_recovery_proof'; END IF;
          -- Current remote providers have no verified operation-specific
          -- no-work journal contract. A signature alone cannot prove absence.
          IF plan.action='release_no_work' AND (COALESCE(op.status<>'reserved',FALSE)
            OR work.started_at IS NOT NULL OR COALESCE(work.inference_count,0)>0) THEN RAISE EXCEPTION 'beta_operator_no_work_unproven'; END IF;
          IF plan.action='recover' AND candidate->>'mode'='retained' THEN
            IF NOT(COALESCE(op.status='committed' AND data->'receipt'<>'null'::jsonb,FALSE) OR COALESCE(work.state='published',FALSE)) THEN RAISE EXCEPTION 'beta_operator_no_recovery_proof'; END IF;
            IF work.id IS NOT NULL AND work.settlement_acked_at IS NULL THEN
              INSERT INTO public.beta_operator_learning_outbox(work_id,case_id,token,result_digest) VALUES(work.id,c.id,work.token,work.result_digest) ON CONFLICT DO NOTHING;
            END IF;
          ELSE
            IF op.id IS NOT NULL THEN
              IF op.status NOT IN ('reserved','dispatched','reconciling') OR (plan.action<>'release_no_work' AND op.status='reserved') THEN RAISE EXCEPTION 'beta_operator_conflict'; END IF;
              INSERT INTO public.beta_operation_results(operation_id,participant_id,http_status,body,context)
                VALUES(op.id,op.participant_id,(settlement_receipt->>'status')::int,settlement_receipt->'body',COALESCE(settlement_receipt->'context','{}'::jsonb));
              UPDATE public.beta_allowances SET reserved_units=reserved_units-1,
                committed_units=committed_units+CASE WHEN plan.action='release_no_work' THEN 0 ELSE 1 END
                WHERE participant_id=op.participant_id AND feature=op.feature AND reserved_units>0;
              IF NOT FOUND THEN RAISE EXCEPTION 'beta_ledger_inconsistent'; END IF;
              UPDATE public.beta_operations SET status=CASE WHEN plan.action='release_no_work' THEN 'released' ELSE 'committed' END,updated_at=clock_timestamp() WHERE id=op.id;
              INSERT INTO public.beta_usage_events(operation_id,event) VALUES(op.id,CASE WHEN plan.action='release_no_work' THEN 'released' ELSE 'committed' END);
            END IF;
            IF work.id IS NOT NULL THEN
              IF work.state NOT IN ('queued','running','uncertain') THEN RAISE EXCEPTION 'beta_operator_conflict'; END IF;
              UPDATE public.beta_study_work SET state=CASE WHEN plan.action='recover' THEN 'published' ELSE 'terminal' END,
                receipt=settlement_receipt,result_digest=CASE WHEN plan.action='recover' THEN candidate->>'result_digest' ELSE NULL END,
                lease_until=clock_timestamp()-interval '1 second',updated_at=clock_timestamp() WHERE id=work.id;
              IF plan.action='recover' THEN
                INSERT INTO public.beta_operator_learning_outbox(work_id,case_id,token,result_digest)
                  VALUES(work.id,c.id,work.token,candidate->>'result_digest');
              END IF;
            END IF;
            IF op.feature='oral_session' THEN
              IF plan.action='recover' THEN RAISE EXCEPTION 'beta_operator_no_recovery_proof'; END IF;
              UPDATE public.edufusion_oral_exam_sessions SET status='aborted',ended_at=clock_timestamp(),termination_reason='operator_resolution',lease_token=NULL,lease_until=NULL
                WHERE id=op.id AND user_id=(data->'participant'->>'app_user_id')::bigint AND status='ready';
            END IF;
            IF plan.action='recover' AND candidate->>'mode'='video' THEN
              IF op.feature NOT IN ('lecture_source','visual_source') THEN RAISE EXCEPTION 'beta_operator_no_recovery_proof'; END IF;
              IF op.feature='lecture_source' THEN
                INSERT INTO public.edufusion_lecture_jobs AS existing(owner_key,job_id,job)
                  VALUES('user:'||(data->'participant'->>'app_user_id'),'beta-'||op.id::text,candidate->'job')
                  ON CONFLICT(owner_key,job_id) DO UPDATE SET job=existing.job||EXCLUDED.job
                    WHERE existing.job->>'video_id'=op.video_id;
                IF NOT EXISTS(SELECT 1 FROM public.edufusion_lecture_jobs WHERE owner_key='user:'||(data->'participant'->>'app_user_id')
                  AND job_id='beta-'||op.id::text AND job->>'video_id'=op.video_id AND job->>'status'='completed') THEN RAISE EXCEPTION 'beta_operator_artifact_conflict'; END IF;
                INSERT INTO public.edufusion_lecture_transcripts(job_id,kind,video_id,title,content,language,mode,format_version)
                  SELECT 'beta-'||op.id::text,entry.key,op.video_id,candidate->>'title',entry.value,op.source_options->>'language',candidate->>'mode_name','beta-video-v1'
                  FROM jsonb_each_text(candidate->'transcripts') entry ON CONFLICT(job_id,kind) DO NOTHING;
                IF EXISTS(SELECT 1 FROM jsonb_each_text(candidate->'transcripts') entry JOIN public.edufusion_lecture_transcripts t
                  ON t.job_id='beta-'||op.id::text AND t.kind=entry.key WHERE t.content<>entry.value) THEN RAISE EXCEPTION 'beta_operator_artifact_conflict'; END IF;
              END IF;
            END IF;
          END IF;
        END IF;
        UPDATE public.beta_operator_cases SET state='resolved',outcome=plan.action,resolved_at=clock_timestamp() WHERE id=c.id;
      END IF;
      result:=jsonb_build_object('case_id',c.id,'outcome',plan.action,'paid_retry',FALSE);
    ELSIF action_name='compensate' THEN
      SELECT * INTO op FROM public.beta_operations WHERE id=c.target_id AND participant_id=c.participant_id;
      IF c.target_kind<>'operation' OR op.id IS NULL OR c.state<>'resolved' OR c.outcome<>'terminal_paid_failure' OR op.status<>'committed'
        OR op.feature NOT IN ('general_message','document_message','lecture_message','lecture_quiz','document_generation')
        OR length(command->>'authorization_ref') NOT BETWEEN 8 AND 160 THEN RAISE EXCEPTION 'beta_operator_compensation_forbidden'; END IF;
      INSERT INTO public.beta_operator_compensations(operation_id,case_id,actor_id,authorization_ref)
        VALUES(op.id,c.id,actor,command->>'authorization_ref') ON CONFLICT DO NOTHING;
      IF NOT FOUND THEN RAISE EXCEPTION 'beta_operator_compensation_conflict'; END IF;
      UPDATE public.beta_allowances SET extra_units=extra_units+1 WHERE participant_id=op.participant_id AND feature=op.feature;
      result:=jsonb_build_object('case_id',c.id,'feature',op.feature,'extra_units',1,'paid_retry',FALSE);
    ELSIF action_name='outbox_ack' THEN
      UPDATE public.beta_operator_learning_outbox SET acknowledged_at=COALESCE(acknowledged_at,clock_timestamp()) WHERE work_id=c.target_id AND case_id=c.id;
      UPDATE public.beta_study_work SET settlement_acked_at=COALESCE(settlement_acked_at,clock_timestamp()) WHERE id=c.target_id AND state='published';
      result:=jsonb_build_object('case_id',c.id,'acknowledged',TRUE);
    ELSIF action_name='ack_alert' THEN
      IF NOT EXISTS(SELECT 1 FROM public.beta_operator_alerts WHERE id=(command->>'alert_id')::uuid AND
        ((target_kind=c.target_kind AND target_id=c.target_id) OR (target_kind='participant' AND target_id=c.participant_id))) THEN RAISE EXCEPTION 'beta_operator_alert_conflict'; END IF;
      INSERT INTO public.beta_operator_alert_acks(alert_id,actor_id,reason) VALUES((command->>'alert_id')::uuid,actor,command->>'reason') ON CONFLICT DO NOTHING;
      result:=jsonb_build_object('acknowledged',TRUE);
    ELSE RAISE EXCEPTION 'beta_operator_invalid_command'; END IF;
  END IF;
  PERFORM public.beta_operator_event(c.id,actor,action_name,jsonb_build_object('request_id',request,'reason',command->>'reason',
    'before_version',snap->>'version','after_version',public.beta_operator_snapshot(c.target_kind,c.target_id)->>'version',
    'before_allowance',snap->'data'->'allowance','after_allowance',public.beta_operator_snapshot(c.target_kind,c.target_id)->'data'->'allowance',
    'participant_id',c.participant_id,'feature',snap->'data'->'operation'->>'feature',
    'key_fingerprints',snap->'data'->'keys','evidence_digest',command->>'evidence_digest','authorization_ref',command->>'authorization_ref','result',result));
  INSERT INTO public.beta_operator_commands(actor_id,request_id,request_hash,response,client_request_hash) VALUES(actor,request,hash,result,command->>'client_request_hash');
  RETURN result;
END $$;

CREATE FUNCTION beta_operator_read(auth_hash TEXT,query_kind TEXT,target UUID DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT; value JSONB; c public.beta_operator_cases; BEGIN
  actor:=public.beta_operator_actor(auth_hash);
  IF query_kind='case' THEN
    SELECT * INTO c FROM public.beta_operator_cases WHERE id=target;
    IF c.id IS NULL THEN RAISE EXCEPTION 'beta_operator_not_found'; END IF;
    value:=jsonb_build_object('case',to_jsonb(c),'snapshot',public.beta_operator_snapshot(c.target_kind,c.target_id),
      'probes',(SELECT jsonb_agg(to_jsonb(p) ORDER BY created_at) FROM public.beta_operator_probes p WHERE case_id=c.id),
      'plans',(SELECT jsonb_agg(to_jsonb(p) ORDER BY created_at) FROM public.beta_operator_plans p WHERE case_id=c.id),
      'audit',(SELECT jsonb_agg(to_jsonb(a) ORDER BY id) FROM public.beta_operator_audit a WHERE case_id=c.id),
      'outbox',(SELECT to_jsonb(o) FROM public.beta_operator_learning_outbox o WHERE case_id=c.id));
  ELSIF query_kind='queue' THEN
    SELECT COALESCE(jsonb_agg(to_jsonb(q)),'[]'::jsonb) INTO value FROM (SELECT * FROM (
      SELECT 'operation' AS target_kind,o.id AS target_id,o.participant_id,o.feature,o.status AS state,o.created_at,o.updated_at
        FROM public.beta_operations o WHERE o.status IN ('reserved','dispatched','reconciling')
          OR NOT EXISTS(SELECT 1 FROM public.beta_operation_results r WHERE r.operation_id=o.id) AND o.status='committed'
          OR EXISTS(SELECT 1 FROM public.beta_study_work w WHERE w.operation_id=o.id
            AND (w.state IN ('queued','running','uncertain') OR w.state='published' AND w.settlement_acked_at IS NULL))
      UNION ALL SELECT 'study_prepare',w.id,w.participant_id,'lecture_source',w.state,w.created_at,w.updated_at
        FROM public.beta_study_work w WHERE w.operation_id IS NULL AND w.state IN ('queued','running','uncertain')
      UNION ALL SELECT 'oral_action',a.id,b.participant_id,'oral_session',a.state,a.created_at,a.created_at
        FROM public.beta_oral_actions a JOIN public.beta_oral_sessions b ON b.session_id=a.session_id WHERE a.state IN ('dispatched','uncertain')
          OR a.state='done' AND a.created_at<clock_timestamp()-interval '2 minutes' AND NOT EXISTS(SELECT 1 FROM public.beta_operator_recovered_artifacts r WHERE r.action_id=a.id)
            AND ((a.action_key='opening' AND NOT EXISTS(SELECT 1 FROM public.edufusion_oral_exam_turns t WHERE t.session_id=a.session_id))
              OR (a.result->'assessment'<>'null'::jsonb AND NOT EXISTS(SELECT 1 FROM public.edufusion_oral_exam_turns t WHERE t.session_id=a.session_id AND t.assessment=a.result->'assessment')))
      ) all_targets WHERE target IS NULL OR target_id>target ORDER BY target_id LIMIT 100) q;
  ELSIF query_kind='cases' THEN SELECT COALESCE(jsonb_agg(to_jsonb(q)),'[]'::jsonb) INTO value FROM (SELECT * FROM public.beta_operator_cases WHERE target IS NULL OR id>target ORDER BY id LIMIT 100) q;
  ELSIF query_kind='alerts' THEN SELECT COALESCE(jsonb_agg(to_jsonb(q)),'[]'::jsonb) INTO value FROM (
    SELECT a.*,ack.actor_id AS acknowledged_by,(SELECT summary->'active_ids' ? a.id::text FROM public.beta_operator_scans ORDER BY created_at DESC LIMIT 1) AS active
      FROM public.beta_operator_alerts a LEFT JOIN public.beta_operator_alert_acks ack ON ack.alert_id=a.id
      WHERE target IS NULL OR a.id>target ORDER BY a.id LIMIT 100) q;
  ELSIF query_kind='command' THEN SELECT jsonb_build_object('client_request_hash',client_request_hash,'response',response) INTO value FROM public.beta_operator_commands WHERE actor_id=actor AND request_id=target;
  ELSIF query_kind='authority' THEN SELECT to_jsonb(a) INTO value FROM public.beta_operator_authority a;
  ELSE RAISE EXCEPTION 'beta_operator_invalid_input'; END IF;
  RETURN jsonb_build_object('value',value,'server_now',clock_timestamp());
END $$;

CREATE FUNCTION beta_operator_monitor() RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE item RECORD; summary JSONB; counts JSONB; active UUID[]:='{}'::uuid[]; aid UUID; BEGIN
  FOR item IN
    SELECT 'operation'::text AS kind,o.id AS target,'stuck_operation'::text AS code,'warning'::text AS severity FROM public.beta_operations o
      WHERE o.status IN ('reserved','dispatched','reconciling') AND o.created_at<clock_timestamp()-interval '10 minutes'
    UNION ALL SELECT 'operation',o.id,'missing_receipt','critical' FROM public.beta_operations o WHERE o.status='committed'
      AND NOT EXISTS(SELECT 1 FROM public.beta_operation_results r WHERE r.operation_id=o.id)
    UNION ALL SELECT 'operation',o.id,'missing_request_key','critical' FROM public.beta_operations o
      WHERE NOT EXISTS(SELECT 1 FROM public.beta_operation_keys k WHERE k.operation_id=o.id)
    UNION ALL SELECT 'study_prepare',w.id,'stuck_preparation','warning' FROM public.beta_study_work w
      WHERE w.operation_id IS NULL AND w.state IN ('queued','running','uncertain') AND w.created_at<clock_timestamp()-interval '10 minutes'
    UNION ALL SELECT 'operation',w.id,'unacknowledged_publication','warning' FROM public.beta_study_work w
      WHERE w.operation_id IS NOT NULL AND w.state='published' AND w.settlement_acked_at IS NULL AND w.created_at<clock_timestamp()-interval '10 minutes'
    UNION ALL SELECT 'study_prepare',w.id,'unacknowledged_publication','warning' FROM public.beta_study_work w
      WHERE w.operation_id IS NULL AND w.state='published' AND w.settlement_acked_at IS NULL AND w.created_at<clock_timestamp()-interval '10 minutes'
    UNION ALL SELECT 'oral_action',a.id,'uncertain_provider','critical' FROM public.beta_oral_actions a WHERE a.state='uncertain'
    UNION ALL SELECT 'oral_action',a.id,'unpublished_oral_result','warning' FROM public.beta_oral_actions a WHERE a.state='done'
      AND a.created_at<clock_timestamp()-interval '2 minutes' AND NOT EXISTS(SELECT 1 FROM public.beta_operator_recovered_artifacts r WHERE r.action_id=a.id)
      AND ((a.action_key='opening' AND NOT EXISTS(SELECT 1 FROM public.edufusion_oral_exam_turns t WHERE t.session_id=a.session_id))
        OR (a.result->'assessment'<>'null'::jsonb AND NOT EXISTS(SELECT 1 FROM public.edufusion_oral_exam_turns t WHERE t.session_id=a.session_id AND t.assessment=a.result->'assessment')))
    UNION ALL SELECT 'participant',b.participant_id,'ledger_inconsistent','critical' FROM public.beta_allowances b
      WHERE b.reserved_units<>(SELECT count(*) FROM public.beta_operations o WHERE o.participant_id=b.participant_id AND o.feature=b.feature AND o.status IN ('reserved','dispatched','reconciling'))
      OR b.committed_units<>(SELECT count(*) FROM public.beta_operations o WHERE o.participant_id=b.participant_id AND o.feature=b.feature AND o.status='committed')
    UNION ALL SELECT 'operation',w.id,'journal_inconsistent','critical' FROM public.beta_study_work w JOIN public.beta_operations o ON o.id=w.operation_id
      WHERE (o.status='committed' AND w.state IN ('queued','running','uncertain'))
        OR (o.status IN ('reserved','dispatched','reconciling') AND w.state IN ('published','terminal'))
    UNION ALL SELECT 'operation',b.operation_id,'liability_inconsistent','critical' FROM public.beta_oral_sessions b
      WHERE b.reserved_micro_usd<>(SELECT COALESCE(sum(c.liability_micro_usd),0) FROM public.beta_oral_calls c JOIN public.beta_oral_actions a ON a.id=c.action_id WHERE a.session_id=b.session_id)
    UNION ALL SELECT c.target_kind,c.target_id,'permanently_uncertain','critical' FROM public.beta_operator_cases c WHERE c.state='permanent_uncertain'
    UNION ALL SELECT i.target_kind,i.target_id,i.code,'critical' FROM public.beta_operator_incidents i
      WHERE NOT EXISTS(SELECT 1 FROM public.beta_operator_cases c WHERE c.target_kind=i.target_kind AND c.target_id=i.target_id AND c.state='resolved' AND c.resolved_at>i.created_at)
  LOOP
    INSERT INTO public.beta_operator_alerts(target_kind,target_id,code,severity) VALUES(item.kind,item.target,item.code,item.severity) ON CONFLICT DO NOTHING;
    SELECT id INTO aid FROM public.beta_operator_alerts WHERE target_kind=item.kind AND target_id=item.target AND code=item.code;
    active:=array_append(active,aid);
  END LOOP;
  SELECT jsonb_build_object('held_cases',count(*) FILTER(WHERE state<>'resolved'),'permanently_uncertain',count(*) FILTER(WHERE state='permanent_uncertain')) INTO counts FROM public.beta_operator_cases;
  SELECT jsonb_build_object('codes',COALESCE(jsonb_agg(DISTINCT code),'[]'::jsonb),'active_alerts',count(*),'cases',counts) INTO summary FROM public.beta_operator_alerts WHERE id=ANY(active);
  INSERT INTO public.beta_operator_scans(summary) VALUES(summary||jsonb_build_object('active_ids',to_jsonb(active)));
  RETURN summary;
END $$;
CREATE FUNCTION beta_operator_monitor_authority() RETURNS UUID LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT authority FROM public.beta_operator_authority WHERE id
$$;

REVOKE ALL ON beta_operator_authority,beta_operator_cases,beta_operator_probes,beta_operator_plans,beta_operator_commands,
  beta_operator_audit,beta_operator_compensations,beta_operator_learning_outbox,beta_operator_recovered_artifacts,beta_operator_incidents,beta_operator_alerts,beta_operator_alert_acks,beta_operator_scans FROM PUBLIC;
REVOKE ALL ON FUNCTION beta_operator_actor(TEXT),beta_operator_snapshot(TEXT,UUID),beta_operator_event(UUID,BIGINT,TEXT,JSONB),
  beta_operator_command(TEXT,UUID,JSONB),beta_operator_read(TEXT,TEXT,UUID),beta_operator_monitor(),beta_operator_monitor_authority(),beta_operator_immutable() FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
    GRANT SELECT ON beta_operator_authority,beta_operator_cases,beta_operator_recovered_artifacts TO edufusion_backend_runtime;
    GRANT INSERT(target_kind,target_id,code) ON beta_operator_incidents TO edufusion_backend_runtime;
  END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_operator') THEN
    GRANT EXECUTE ON FUNCTION beta_operator_command(TEXT,UUID,JSONB),beta_operator_read(TEXT,TEXT,UUID) TO edufusion_beta_operator;
  END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_monitor') THEN
    GRANT EXECUTE ON FUNCTION beta_operator_monitor(),beta_operator_monitor_authority() TO edufusion_beta_monitor;
  END IF;
END $$;
