-- Additive participant-only intake. No launch approval or existing grant changes.
CREATE TABLE beta_feedback_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id UUID NOT NULL REFERENCES beta_participants(id) ON DELETE CASCADE,
  survey_version INTEGER NOT NULL CHECK(survey_version=1),
  request_key UUID NOT NULL,
  request_hash TEXT NOT NULL CHECK(request_hash ~ '^[a-f0-9]{64}$'),
  consent_version TEXT NOT NULL CHECK(consent_version='beta-feedback-v1'),
  answers JSONB,
  operation_id UUID,
  state TEXT NOT NULL DEFAULT 'submitted' CHECK(state IN ('submitted','withdrawn','expired')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  answers_expires_at TIMESTAMPTZ NOT NULL,
  receipt_expires_at TIMESTAMPTZ NOT NULL,
  withdrawn_at TIMESTAMPTZ,
  UNIQUE(participant_id,survey_version), UNIQUE(participant_id,request_key),
  FOREIGN KEY(participant_id,operation_id) REFERENCES beta_operations(participant_id,id) ON DELETE SET NULL(operation_id),
  CHECK(answers_expires_at=submitted_at+interval '90 days'),
  CHECK(receipt_expires_at=submitted_at+interval '180 days'),
  CHECK((state='submitted')=(answers IS NOT NULL)),
  CHECK(state='submitted' OR operation_id IS NULL),
  CHECK((state='withdrawn')=(withdrawn_at IS NOT NULL))
);
CREATE INDEX beta_feedback_answer_expiry ON beta_feedback_submissions(answers_expires_at) WHERE state='submitted';
CREATE INDEX beta_feedback_receipt_expiry ON beta_feedback_submissions(receipt_expires_at);
ALTER TABLE beta_feedback_submissions ENABLE ROW LEVEL SECURITY;
CREATE TABLE beta_feedback_retention (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK(id), last_completed_at TIMESTAMPTZ
);
INSERT INTO beta_feedback_retention(id) VALUES(true);
REVOKE ALL ON beta_feedback_submissions,beta_feedback_retention FROM PUBLIC;

CREATE FUNCTION beta_feedback_valid_answers(value JSONB) RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
DECLARE name TEXT; item JSONB; seen TEXT[]:='{}'; allowed TEXT[]:=ARRAY[
  'question_generator','general_chat','document_upload','document_chat','lecture_scribe','visual_notes','lecture_chat','lecture_quiz','lecture_study','oral_exam'];
BEGIN
  IF value IS NULL OR jsonb_typeof(value)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(value))<>8
    OR EXISTS(SELECT 1 FROM jsonb_object_keys(value) k WHERE k<>ALL(ARRAY['overall','usefulness','ease','feature_ratings','problems','problem_details','suggestions','language'])) THEN RETURN false; END IF;
  IF value->>'language' NOT IN ('ar','en') OR jsonb_typeof(value->'language')<>'string' THEN RETURN false; END IF;
  FOREACH name IN ARRAY ARRAY['overall','usefulness','ease'] LOOP
    IF name<>'overall' AND value->name='null'::jsonb THEN CONTINUE; END IF;
    IF jsonb_typeof(value->name)<>'number' OR (value->>name)!~'^[1-5]$' THEN RETURN false; END IF;
  END LOOP;
  FOREACH name IN ARRAY ARRAY['problem_details','suggestions'] LOOP
    IF value->name='null'::jsonb THEN CONTINUE; END IF;
    IF jsonb_typeof(value->name)<>'string' OR length(value->>name)>(CASE WHEN name='problem_details' THEN 500 ELSE 1000 END) THEN RETURN false; END IF;
  END LOOP;
  IF jsonb_typeof(value->'feature_ratings')<>'array' OR jsonb_array_length(value->'feature_ratings')>10 THEN RETURN false; END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(value->'feature_ratings') LOOP
    IF jsonb_typeof(item)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(item))<>2
      OR NOT(item ? 'feature' AND item ? 'rating') OR jsonb_typeof(item->'feature')<>'string'
      OR (item->>'feature')<>ALL(allowed) OR item->>'feature'=ANY(seen)
      OR jsonb_typeof(item->'rating')<>'number' OR (item->>'rating')!~'^[1-5]$' THEN RETURN false; END IF;
    seen:=array_append(seen,item->>'feature');
  END LOOP;
  seen:='{}';
  IF jsonb_typeof(value->'problems')<>'array' OR jsonb_array_length(value->'problems')>10 THEN RETURN false; END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(value->'problems') LOOP
    IF jsonb_typeof(item)<>'string' OR (item#>>'{}')<>ALL(ARRAY['usability','unavailable','slow','quality','quota','budget','recovery','language','accessibility','other'])
      OR (item#>>'{}')=ANY(seen) THEN RETURN false; END IF;
    seen:=array_append(seen,item#>>'{}');
  END LOOP;
  RETURN octet_length(value::text)<=12000;
END $$;
ALTER TABLE beta_feedback_submissions ADD CHECK(answers IS NULL OR beta_feedback_valid_answers(answers));

CREATE FUNCTION beta_feedback_actor(auth_hash TEXT) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE pid UUID; BEGIN
  SELECT p.id INTO pid FROM public.auth_sessions s JOIN public.app_users u ON u.id=s.app_user_id
    JOIN public.beta_participants p ON p.app_user_id=u.id
    WHERE s.token_hash=auth_hash AND s.revoked_at IS NULL AND s.idle_expires_at>clock_timestamp()
    AND s.absolute_expires_at>clock_timestamp() AND u.is_active AND u.role='learner' FOR SHARE OF s,u;
  IF pid IS NULL THEN RAISE EXCEPTION 'beta_feedback_forbidden' USING ERRCODE='42501'; END IF;
  RETURN pid;
END $$;

CREATE FUNCTION beta_feedback_view(entry public.beta_feedback_submissions) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE visible BOOLEAN:=entry.state='submitted' AND entry.answers_expires_at>clock_timestamp(); BEGIN
  IF entry.id IS NULL OR entry.receipt_expires_at<=clock_timestamp() THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('id',entry.id,'survey_version',entry.survey_version,'consent_version',entry.consent_version,
    'submitted_at',entry.submitted_at,'answers_expires_at',entry.answers_expires_at,'receipt_expires_at',entry.receipt_expires_at,
    'state',CASE WHEN entry.state='withdrawn' THEN 'withdrawn' WHEN visible THEN 'submitted' ELSE 'expired' END,
    'withdrawn_at',entry.withdrawn_at,'answers',CASE WHEN visible THEN entry.answers ELSE NULL END,
    'operation',CASE WHEN visible AND entry.operation_id IS NOT NULL THEN
      (SELECT jsonb_build_object('id',o.id,'feature',o.feature) FROM public.beta_operations o WHERE o.id=entry.operation_id AND o.participant_id=entry.participant_id) ELSE NULL END);
END $$;

CREATE FUNCTION beta_feedback_api(auth_hash TEXT,command TEXT,arg JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE pid UUID:=public.beta_feedback_actor(auth_hash); entry public.beta_feedback_submissions;
  key UUID; target UUID; cursor UUID; request_digest TEXT; body JSONB; ready BOOLEAN; at TIMESTAMPTZ; items JSONB;
BEGIN
  IF arg IS NULL OR jsonb_typeof(arg)<>'object' THEN RAISE EXCEPTION 'beta_feedback_invalid_input'; END IF;
  IF command='status' THEN
    SELECT * INTO entry FROM public.beta_feedback_submissions WHERE participant_id=pid AND survey_version=1;
    SELECT COALESCE(last_completed_at>clock_timestamp()-interval '24 hours' AND last_completed_at<=clock_timestamp(),false) INTO ready FROM public.beta_feedback_retention WHERE id;
    RETURN jsonb_build_object('retention_ready',COALESCE(ready,false),'has_submission',entry.id IS NOT NULL,'receipt',public.beta_feedback_view(entry));
  ELSIF command IN ('read','request') THEN
    IF command='read' THEN
      target:=(arg->>'id')::uuid;
      SELECT * INTO entry FROM public.beta_feedback_submissions WHERE participant_id=pid AND id=target;
    ELSE
      key:=(arg->>'key')::uuid;
      SELECT * INTO entry FROM public.beta_feedback_submissions WHERE participant_id=pid AND request_key=key;
    END IF;
    items:=public.beta_feedback_view(entry);
    IF items IS NULL THEN RAISE EXCEPTION 'beta_feedback_not_found'; END IF;
    RETURN items;
  ELSIF command='operations' THEN
    cursor:=(arg->>'cursor')::uuid;
    SELECT COALESCE(jsonb_agg(to_jsonb(o) ORDER BY o.id),'[]'::jsonb) INTO items FROM
      (SELECT id,feature,status,created_at FROM public.beta_operations WHERE participant_id=pid AND (cursor IS NULL OR id>cursor) ORDER BY id LIMIT 50) o;
    RETURN jsonb_build_object('operations',items,'next_cursor',CASE WHEN jsonb_array_length(items)=50 THEN items->49->>'id' ELSE NULL END);
  ELSIF command='submit' THEN
    body:=arg->'body'; key:=(arg->>'key')::uuid;
    IF key IS NULL OR jsonb_typeof(body)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(body))<>5
      OR NOT(body ?& ARRAY['survey_version','consent_version','consent','operation_id','answers'])
      OR body->'survey_version'<>'1'::jsonb OR body->>'consent_version'<>'beta-feedback-v1' OR body->'consent'<>'true'::jsonb
      OR NOT public.beta_feedback_valid_answers(body->'answers') THEN RAISE EXCEPTION 'beta_feedback_invalid_input'; END IF;
    target:=(body->>'operation_id')::uuid;
    request_digest:=encode(sha256(convert_to(body::text,'UTF8')),'hex');
    PERFORM pg_advisory_xact_lock(hashtext('beta-feedback:'||pid::text));
    SELECT * INTO entry FROM public.beta_feedback_submissions WHERE participant_id=pid AND survey_version=1 FOR UPDATE;
    IF entry.id IS NOT NULL THEN
      IF entry.request_key<>key THEN RAISE EXCEPTION 'beta_feedback_already_submitted'; END IF;
      IF entry.request_hash<>request_digest THEN RAISE EXCEPTION 'beta_feedback_idempotency_conflict'; END IF;
      items:=public.beta_feedback_view(entry);
      IF items IS NULL THEN RAISE EXCEPTION 'beta_feedback_not_found'; END IF;
      RETURN jsonb_build_object('created',false,'feedback',items);
    END IF;
    SELECT COALESCE(last_completed_at>clock_timestamp()-interval '24 hours' AND last_completed_at<=clock_timestamp(),false) INTO ready FROM public.beta_feedback_retention WHERE id;
    IF NOT COALESCE(ready,false) THEN RAISE EXCEPTION 'beta_feedback_retention_unavailable'; END IF;
    IF target IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.beta_operations WHERE id=target AND participant_id=pid) THEN RAISE EXCEPTION 'beta_feedback_not_found'; END IF;
    at:=clock_timestamp();
    INSERT INTO public.beta_feedback_submissions(participant_id,survey_version,request_key,request_hash,consent_version,answers,operation_id,submitted_at,answers_expires_at,receipt_expires_at)
      VALUES(pid,1,key,request_digest,'beta-feedback-v1',body->'answers',target,at,at+interval '90 days',at+interval '180 days') RETURNING * INTO entry;
    RETURN jsonb_build_object('created',true,'feedback',public.beta_feedback_view(entry));
  ELSIF command='withdraw' THEN
    target:=(arg->>'id')::uuid;
    PERFORM pg_advisory_xact_lock(hashtext('beta-feedback:'||pid::text));
    SELECT * INTO entry FROM public.beta_feedback_submissions WHERE participant_id=pid AND id=target FOR UPDATE;
    IF entry.id IS NULL OR entry.receipt_expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'beta_feedback_not_found'; END IF;
    IF entry.state='submitted' THEN
      UPDATE public.beta_feedback_submissions SET answers=NULL,operation_id=NULL,state='withdrawn',withdrawn_at=clock_timestamp() WHERE id=entry.id RETURNING * INTO entry;
    END IF;
    RETURN public.beta_feedback_view(entry);
  END IF;
  RAISE EXCEPTION 'beta_feedback_invalid_input';
END $$;

CREATE FUNCTION beta_feedback_retain(dry_run BOOLEAN DEFAULT true) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE expired BIGINT; purged BIGINT; counters BIGINT; at TIMESTAMPTZ:=clock_timestamp(); BEGIN
  PERFORM pg_advisory_xact_lock(7947032);
  SELECT count(*) INTO expired FROM public.beta_feedback_submissions WHERE state='submitted' AND answers_expires_at<=at;
  SELECT count(*) INTO purged FROM public.beta_feedback_submissions WHERE receipt_expires_at<=at;
  SELECT count(*) INTO counters FROM public.auth_rate_limits WHERE key LIKE 'beta-feedback-%' AND reset_at<=at;
  IF dry_run IS FALSE THEN
    UPDATE public.beta_feedback_submissions SET answers=NULL,operation_id=NULL,state='expired' WHERE state='submitted' AND answers_expires_at<=at;
    DELETE FROM public.beta_feedback_submissions WHERE receipt_expires_at<=at;
    DELETE FROM public.auth_rate_limits WHERE key LIKE 'beta-feedback-%' AND reset_at<=at;
    UPDATE public.beta_feedback_retention SET last_completed_at=at WHERE id;
  END IF;
  RETURN jsonb_build_object('dry_run',dry_run IS NOT FALSE,'expired_answers',expired,'purged_receipts',purged,'expired_counters',counters);
END $$;

REVOKE ALL ON FUNCTION beta_feedback_valid_answers(JSONB),beta_feedback_actor(TEXT),beta_feedback_view(beta_feedback_submissions),beta_feedback_api(TEXT,TEXT,JSONB),beta_feedback_retain(BOOLEAN) FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
    REVOKE ALL ON beta_feedback_submissions,beta_feedback_retention FROM edufusion_backend_runtime;
    REVOKE ALL ON FUNCTION beta_feedback_valid_answers(JSONB),beta_feedback_actor(TEXT),beta_feedback_view(beta_feedback_submissions),beta_feedback_api(TEXT,TEXT,JSONB),beta_feedback_retain(BOOLEAN) FROM edufusion_backend_runtime;
    GRANT EXECUTE ON FUNCTION beta_feedback_api(TEXT,TEXT,JSONB) TO edufusion_backend_runtime;
  END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_feedback_maintenance') THEN
    REVOKE ALL ON beta_feedback_submissions,beta_feedback_retention FROM edufusion_beta_feedback_maintenance;
    REVOKE ALL ON FUNCTION beta_feedback_valid_answers(JSONB),beta_feedback_actor(TEXT),beta_feedback_view(beta_feedback_submissions),beta_feedback_api(TEXT,TEXT,JSONB),beta_feedback_retain(BOOLEAN) FROM edufusion_beta_feedback_maintenance;
    GRANT EXECUTE ON FUNCTION beta_feedback_retain(BOOLEAN) TO edufusion_beta_feedback_maintenance;
  END IF;
END $$;
