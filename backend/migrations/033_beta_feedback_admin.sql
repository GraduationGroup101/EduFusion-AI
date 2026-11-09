-- Review-only additive capabilities. Existing participant functions/grants are unchanged.
CREATE TABLE beta_feedback_admin_authority(id BOOLEAN PRIMARY KEY DEFAULT true CHECK(id),authority UUID NOT NULL DEFAULT gen_random_uuid());
INSERT INTO beta_feedback_admin_authority(id) VALUES(true);
CREATE TABLE beta_feedback_admin_grants(
 actor_id BIGINT PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
 analytics BOOLEAN NOT NULL DEFAULT false,triage BOOLEAN NOT NULL DEFAULT false,text_review BOOLEAN NOT NULL DEFAULT false,
 expires_at TIMESTAMPTZ NOT NULL,evidence_ref TEXT NOT NULL CHECK(evidence_ref ~ '^[A-Za-z0-9][A-Za-z0-9:_./-]{3,99}$'),
 CHECK(NOT text_review OR triage)
);
CREATE TABLE beta_feedback_admin_release(
 id BOOLEAN PRIMARY KEY DEFAULT true CHECK(id),published_at TIMESTAMPTZ NOT NULL,
 population JSONB NOT NULL,receipts JSONB NOT NULL,answers JSONB NOT NULL,expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE beta_feedback_triage(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),feedback_id UUID NOT NULL UNIQUE REFERENCES beta_feedback_submissions(id) ON DELETE CASCADE,
 state TEXT NOT NULL DEFAULT 'new' CHECK(state IN ('new','reviewing','planned','resolved','dismissed','content_unavailable')),
 category TEXT NOT NULL DEFAULT 'uncategorized' CHECK(category IN ('uncategorized','usability','availability','performance','content_quality','quota_information','budget_information','recovery','localization','accessibility','other')),
 note TEXT CHECK(length(note)<=500),version INTEGER NOT NULL DEFAULT 0 CHECK(version>=0)
);
CREATE TABLE beta_feedback_triage_commands(
 actor_id BIGINT NOT NULL,request_id UUID NOT NULL,request_hash TEXT NOT NULL CHECK(request_hash ~ '^[a-f0-9]{64}$'),
 response JSONB NOT NULL,expires_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()+interval '180 days',PRIMARY KEY(actor_id,request_id)
);
CREATE TABLE beta_feedback_admin_audit(
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor_id BIGINT,case_id UUID,event TEXT NOT NULL,
 evidence JSONB NOT NULL,previous_hash TEXT NOT NULL,digest TEXT NOT NULL UNIQUE,
 expires_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()+interval '180 days'
);
CREATE TABLE beta_feedback_redactions(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),case_id UUID NOT NULL,version INTEGER NOT NULL,
 reason TEXT NOT NULL CHECK(reason IN ('withdrawn','expired')),
 expires_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()+interval '180 days'
);
CREATE UNIQUE INDEX beta_feedback_redaction_once ON beta_feedback_admin_audit((evidence->'meta'->>'redaction_id')) WHERE event='content_removed';
CREATE INDEX beta_feedback_admin_audit_expiry ON beta_feedback_admin_audit(expires_at);
CREATE INDEX beta_feedback_commands_expiry ON beta_feedback_triage_commands(expires_at);
DO $$ DECLARE t TEXT; BEGIN
 FOREACH t IN ARRAY ARRAY['beta_feedback_admin_grants','beta_feedback_admin_release','beta_feedback_triage','beta_feedback_triage_commands','beta_feedback_admin_audit','beta_feedback_redactions'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);
 END LOOP;
END $$;
REVOKE ALL ON beta_feedback_admin_authority FROM PUBLIC;

CREATE FUNCTION beta_feedback_admin_immutable() RETURNS TRIGGER LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$ BEGIN
 IF TG_OP='DELETE' AND OLD.expires_at<=clock_timestamp() THEN RETURN OLD; END IF;
 RAISE EXCEPTION 'beta_feedback_admin_immutable' USING ERRCODE='42501';
END $$;
CREATE TRIGGER immutable_feedback_admin_audit BEFORE UPDATE OR DELETE ON beta_feedback_admin_audit FOR EACH ROW EXECUTE FUNCTION beta_feedback_admin_immutable();
CREATE TRIGGER immutable_feedback_admin_command BEFORE UPDATE OR DELETE ON beta_feedback_triage_commands FOR EACH ROW EXECUTE FUNCTION beta_feedback_admin_immutable();
CREATE TRIGGER immutable_feedback_redaction BEFORE UPDATE OR DELETE ON beta_feedback_redactions FOR EACH ROW EXECUTE FUNCTION beta_feedback_admin_immutable();

CREATE FUNCTION beta_feedback_admin_event(actor BIGINT,case_ref UUID,event_name TEXT,meta JSONB) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE previous TEXT; value JSONB; tail public.beta_feedback_admin_audit; BEGIN
 PERFORM pg_advisory_xact_lock(7947033);
 SELECT * INTO tail FROM public.beta_feedback_admin_audit ORDER BY id DESC LIMIT 1;
 IF tail.id IS NOT NULL AND tail.digest<>encode(sha256(convert_to(tail.previous_hash||tail.evidence::text,'UTF8')),'hex') THEN RAISE EXCEPTION 'beta_feedback_admin_audit_invalid'; END IF;
 previous:=tail.digest;
 previous:=COALESCE(previous,repeat('0',64));
 value:=jsonb_build_object('actor_id',actor,'case_id',case_ref,'event',event_name,'meta',meta,'at',clock_timestamp());
 INSERT INTO public.beta_feedback_admin_audit(actor_id,case_id,event,evidence,previous_hash,digest)
 VALUES(actor,case_ref,event_name,value,previous,encode(sha256(convert_to(previous||value::text,'UTF8')),'hex'));
END $$;
CREATE FUNCTION beta_feedback_grant_audit() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ BEGIN
 PERFORM public.beta_feedback_admin_event(NULL,NULL,'grant_changed',jsonb_build_object('target_admin_id',COALESCE(NEW.actor_id,OLD.actor_id),'action',TG_OP));
 RETURN COALESCE(NEW,OLD);
END $$;
CREATE TRIGGER feedback_grant_audit AFTER INSERT OR UPDATE OR DELETE ON beta_feedback_admin_grants FOR EACH ROW EXECUTE FUNCTION beta_feedback_grant_audit();

-- Row locks match participant withdrawal: feedback first, then its triage case.
CREATE FUNCTION beta_feedback_triage_redact() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE c public.beta_feedback_triage; receipt public.beta_feedback_redactions; BEGIN
 IF NEW.state<>'submitted' OR NEW.answers IS NULL OR NEW.answers_expires_at<=clock_timestamp() THEN
  UPDATE public.beta_feedback_triage SET note=NULL,category='uncategorized',state='content_unavailable',version=version+1
   WHERE feedback_id=NEW.id AND (state<>'content_unavailable' OR note IS NOT NULL OR category<>'uncategorized') RETURNING * INTO c;
  IF c.id IS NOT NULL THEN
   INSERT INTO public.beta_feedback_redactions(case_id,version,reason) VALUES(c.id,c.version,CASE WHEN NEW.state='withdrawn' THEN 'withdrawn' ELSE 'expired' END) RETURNING * INTO receipt;
   -- Deletion must survive an unavailable Admin audit sink. The immutable,
   -- content-free receipt is drained by restricted retention maintenance.
   BEGIN PERFORM public.beta_feedback_admin_event(NULL,c.id,'content_removed',jsonb_build_object('redaction_id',receipt.id)); EXCEPTION WHEN OTHERS THEN NULL; END;
  END IF;
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER feedback_triage_redact AFTER UPDATE OF state,answers,answers_expires_at ON beta_feedback_submissions FOR EACH ROW EXECUTE FUNCTION beta_feedback_triage_redact();

CREATE FUNCTION beta_feedback_admin_actor(auth_hash TEXT) RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT; BEGIN
 SELECT u.id INTO actor FROM public.auth_sessions s JOIN public.app_users u ON u.id=s.app_user_id
 WHERE s.token_hash=auth_hash AND s.revoked_at IS NULL AND s.idle_expires_at>clock_timestamp() AND s.absolute_expires_at>clock_timestamp()
 AND u.is_active AND u.role='admin' FOR SHARE OF s,u;
 IF actor IS NULL THEN RAISE EXCEPTION 'beta_feedback_admin_forbidden' USING ERRCODE='42501'; END IF;
 RETURN actor;
END $$;
CREATE FUNCTION beta_feedback_admin_delta(a JSONB,b JSONB) RETURNS INTEGER LANGUAGE SQL IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
 SELECT count(*)::integer FROM jsonb_each_text(a) x FULL JOIN jsonb_each_text(b) y USING(key) WHERE x.value IS DISTINCT FROM y.value;
$$;
CREATE FUNCTION beta_feedback_admin_metric(values_ INTEGER[],denominator INTEGER,population_ INTEGER) RETURNS JSONB LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
DECLARE n INTEGER:=COALESCE(cardinality(values_),0); value NUMERIC; BEGIN
 IF n=0 THEN RETURN jsonb_build_object('status','unavailable','n',0,'mean',NULL); END IF;
 IF n<10 OR denominator-n BETWEEN 1 AND 4 OR population_-n BETWEEN 1 AND 4 THEN RETURN jsonb_build_object('status','suppressed','n',NULL,'mean',NULL); END IF;
 SELECT round(avg(v),1) INTO value FROM unnest(values_) v;
 RETURN jsonb_build_object('status','available','n',n,'mean',value);
END $$;

CREATE FUNCTION beta_feedback_analytics_api(auth_hash TEXT,command TEXT,arg JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT:=public.beta_feedback_admin_actor(auth_hash); g public.beta_feedback_admin_grants;
 population JSONB; receipts JSONB; answer_members JSONB; live_data JSONB; baseline public.beta_feedback_admin_release;
 total INTEGER; live INTEGER; submitted INTEGER; withdrawn INTEGER; expired INTEGER; counts_safe BOOLEAN;
 release_reason TEXT; result JSONB; metrics JSONB:='{}'; feature_data JSONB:='{}'; issues JSONB:='{}';
 name TEXT; vals INTEGER[]; issue_n INTEGER; until_ TIMESTAMPTZ; periods JSONB; trend JSONB;
BEGIN
 SELECT * INTO g FROM public.beta_feedback_admin_grants WHERE actor_id=actor AND expires_at>clock_timestamp() FOR SHARE;
 IF command='status' THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'status_read','{}');
  RETURN jsonb_build_object('authority',(SELECT authority FROM public.beta_feedback_admin_authority WHERE id),'analytics',COALESCE(g.analytics,false),'triage',COALESCE(g.triage,false),'text_review',COALESCE(g.text_review,false));
 END IF;
 IF NOT COALESCE(g.analytics,false) THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'read_denied',jsonb_build_object('surface','analytics'));
  RETURN jsonb_build_object('error','beta_feedback_admin_forbidden');
 END IF;
 IF command<>'report' OR arg IS NULL OR arg<>'{"purpose":"pilot_monitoring"}'::jsonb THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 -- One global survey, no caller-selected cohort, date, language or feature slices.
 -- All measures use this one MVCC snapshot; concurrent withdrawal cannot mix
 -- denominators from one version with ratings from a later version. live_data
 -- exists only in function memory and is never stored or returned.
 WITH eligible AS (SELECT p.id FROM public.beta_participants p JOIN public.app_users u ON u.id=p.app_user_id
  WHERE u.is_active AND u.role='learner' AND p.activated_at<=clock_timestamp()), retained AS (
  SELECT f.*,CASE WHEN f.state='withdrawn' THEN 'withdrawn' WHEN f.state='submitted' AND f.answers_expires_at>clock_timestamp() THEN 'live' ELSE 'expired' END AS visibility
  FROM public.beta_feedback_submissions f JOIN eligible p ON p.id=f.participant_id WHERE f.survey_version=1 AND f.receipt_expires_at>clock_timestamp())
 SELECT (SELECT COALESCE(jsonb_object_agg(id::text,'eligible'),'{}') FROM eligible),
  COALESCE(jsonb_object_agg(participant_id::text,id::text||':'||visibility),'{}'),
  COALESCE(jsonb_object_agg(participant_id::text,encode(sha256(convert_to((answers-'problem_details'-'suggestions'-'language')::text,'UTF8')),'hex')) FILTER(WHERE visibility='live'),'{}'),
  COALESCE(jsonb_agg(jsonb_build_object('answers',answers,'submitted_at',submitted_at)) FILTER(WHERE visibility='live'),'[]'),
  count(*) FILTER(WHERE visibility='live'),count(*),count(*) FILTER(WHERE visibility='withdrawn'),count(*) FILTER(WHERE visibility='expired'),min(receipt_expires_at)
 INTO population,receipts,answer_members,live_data,live,submitted,withdrawn,expired,until_ FROM retained;
 SELECT count(*) INTO total FROM jsonb_object_keys(population);
 PERFORM pg_advisory_xact_lock(7947034);
 SELECT * INTO baseline FROM public.beta_feedback_admin_release WHERE id FOR UPDATE;
 IF total<10 OR live BETWEEN 1 AND 9 THEN release_reason:='small_cohort';
 ELSIF baseline.id IS NOT NULL AND baseline.expires_at>clock_timestamp() AND (
   public.beta_feedback_admin_delta(baseline.population,population) BETWEEN 1 AND 4 OR
   public.beta_feedback_admin_delta(baseline.receipts,receipts) BETWEEN 1 AND 4 OR
   public.beta_feedback_admin_delta(baseline.answers,answer_members) BETWEEN 1 AND 4) THEN release_reason:='release_batch';
 END IF;
 IF release_reason IS NOT NULL THEN
  result:=jsonb_build_object('status','suppressed','reason',release_reason,'population',NULL,'receipts',NULL,'response_rate',NULL,'live_answers',NULL,'withdrawn',NULL,'expired',NULL,'metrics',NULL,'features',NULL,'issues',NULL,'trend',NULL,'as_of',NULL);
 ELSE
  IF baseline.id IS NULL OR baseline.expires_at<=clock_timestamp() OR baseline.population<>population OR baseline.receipts<>receipts OR baseline.answers<>answer_members THEN
   INSERT INTO public.beta_feedback_admin_release(id,published_at,population,receipts,answers,expires_at)
   VALUES(true,clock_timestamp(),population,receipts,answer_members,COALESCE(until_,clock_timestamp()+interval '180 days'))
   ON CONFLICT(id) DO UPDATE SET published_at=EXCLUDED.published_at,population=EXCLUDED.population,receipts=EXCLUDED.receipts,answers=EXCLUDED.answers,expires_at=EXCLUDED.expires_at RETURNING * INTO baseline;
  END IF;
  counts_safe:=(live=0 OR live>=5) AND (withdrawn=0 OR withdrawn>=5) AND (expired=0 OR expired>=5) AND (total-submitted=0 OR total-submitted>=5);
  FOREACH name IN ARRAY ARRAY['overall','usefulness','ease'] LOOP
   SELECT array_agg((f.answers->>name)::int) FILTER(WHERE jsonb_typeof(f.answers->name)='number') INTO vals FROM jsonb_to_recordset(live_data) AS f(answers JSONB,submitted_at TIMESTAMPTZ);
   metrics:=metrics||jsonb_build_object(name,public.beta_feedback_admin_metric(vals,live,total));
  END LOOP;
  FOREACH name IN ARRAY ARRAY['question_generator','general_chat','document_upload','document_chat','lecture_scribe','visual_notes','lecture_chat','lecture_quiz','lecture_study','oral_exam'] LOOP
   SELECT array_agg((r->>'rating')::int) INTO vals FROM jsonb_to_recordset(live_data) AS f(answers JSONB,submitted_at TIMESTAMPTZ) CROSS JOIN LATERAL jsonb_array_elements(f.answers->'feature_ratings') r
    WHERE r->>'feature'=name;
   feature_data:=feature_data||jsonb_build_object(name,public.beta_feedback_admin_metric(vals,live,total));
  END LOOP;
  FOREACH name IN ARRAY ARRAY['usability','unavailable','slow','quality','quota','budget','recovery','language','accessibility','other'] LOOP
   SELECT count(*) INTO issue_n FROM jsonb_to_recordset(live_data) AS f(answers JSONB,submitted_at TIMESTAMPTZ) WHERE f.answers->'problems' ? name;
   issues:=issues||jsonb_build_object(name,jsonb_build_object('status',CASE WHEN live=0 THEN 'unavailable' WHEN issue_n BETWEEN 1 AND 4 OR live-issue_n BETWEEN 1 AND 4 OR total-issue_n BETWEEN 1 AND 4 THEN 'suppressed' ELSE 'available' END,'n',CASE WHEN live=0 OR issue_n BETWEEN 1 AND 4 OR live-issue_n BETWEEN 1 AND 4 OR total-issue_n BETWEEN 1 AND 4 THEN NULL ELSE issue_n END));
  END LOOP;
  -- No trend is drawn from the 20-person pilot. Three disjoint completed UTC
  -- weeks each need 20 independent live answers before descriptive means exist.
  WITH bins AS (SELECT date_trunc('week',f.submitted_at AT TIME ZONE 'UTC') AS week,count(*) AS n,round(avg((f.answers->>'overall')::numeric),1) AS mean
   FROM jsonb_to_recordset(live_data) AS f(answers JSONB,submitted_at TIMESTAMPTZ) WHERE f.submitted_at<date_trunc('week',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
   GROUP BY 1 ORDER BY 1 LIMIT 3)
  SELECT CASE WHEN count(*)=3 AND min(n)>=20 THEN jsonb_agg(jsonb_build_object('week',week,'n',n,'mean',mean) ORDER BY week) ELSE NULL END INTO periods FROM bins;
  trend:=jsonb_build_object('status',CASE WHEN periods IS NULL THEN 'unavailable' ELSE 'available' END,'reason',CASE WHEN periods IS NULL THEN 'insufficient_independent_periods' ELSE NULL END,'periods',periods);
  result:=jsonb_build_object('status','available','reason',NULL,'population',total,'receipts',CASE WHEN counts_safe THEN submitted END,'response_rate',CASE WHEN counts_safe THEN round(100.0*submitted/total,1) END,
   'live_answers',CASE WHEN counts_safe THEN live END,'withdrawn',CASE WHEN counts_safe THEN withdrawn END,'expired',CASE WHEN counts_safe THEN expired END,'metrics',metrics,'features',feature_data,'issues',issues,'trend',trend,'as_of',baseline.published_at);
 END IF;
 PERFORM public.beta_feedback_admin_event(actor,NULL,'report_read',jsonb_build_object('purpose','pilot_monitoring','result',result->>'status'));
 RETURN result||jsonb_build_object('minimum_responses',10,'minimum_cell',5,'minimum_release_batch',5,'representative',false,'denominator','current_active_beta_learners','numerator','retained_v1_receipts');
END $$;

CREATE FUNCTION beta_feedback_triage_api(auth_hash TEXT,command TEXT,arg JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT:=public.beta_feedback_admin_actor(auth_hash); g public.beta_feedback_admin_grants;
 c public.beta_feedback_triage; entry public.beta_feedback_submissions; saved public.beta_feedback_triage_commands;
 purpose TEXT:=arg->>'purpose'; key UUID; hash TEXT; result JSONB; items JSONB; target UUID; cursor UUID; before_ BIGINT;
 text_ BOOLEAN; allowed BOOLEAN; unavailable BOOLEAN; p RECORD; previous TEXT; bad BOOLEAN:=false;
BEGIN
 SELECT * INTO g FROM public.beta_feedback_admin_grants WHERE actor_id=actor AND expires_at>clock_timestamp() FOR SHARE;
 IF NOT COALESCE(g.triage,false) THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'read_denied',jsonb_build_object('surface','triage'));
  RETURN jsonb_build_object('error','beta_feedback_admin_forbidden');
 END IF;
 IF arg IS NULL OR jsonb_typeof(arg)<>'object' OR purpose NOT IN ('investigate_reported_issue','accessibility_review','quality_review') OR purpose IS NULL THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(arg) k WHERE k<>ALL(CASE command
  WHEN 'authority' THEN ARRAY['purpose'] WHEN 'queue' THEN ARRAY['purpose','cursor'] WHEN 'audit' THEN ARRAY['purpose','before']
  WHEN 'command' THEN ARRAY['purpose','key'] WHEN 'inspect' THEN ARRAY['purpose','id','text']
  WHEN 'update' THEN ARRAY['purpose','id','version','state','category','note','key'] ELSE ARRAY[]::text[] END)) THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 IF command='authority' THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'status_read','{}');
  RETURN jsonb_build_object('authority',(SELECT authority FROM public.beta_feedback_admin_authority WHERE id));
 ELSIF command='queue' THEN
  cursor:=(arg->>'cursor')::uuid;
  INSERT INTO public.beta_feedback_triage(feedback_id) SELECT id FROM public.beta_feedback_submissions
   WHERE state='submitted' AND answers_expires_at>clock_timestamp() AND receipt_expires_at>clock_timestamp() ON CONFLICT(feedback_id) DO NOTHING;
  SELECT COALESCE(jsonb_agg(to_jsonb(q) ORDER BY q.id),'[]') INTO items FROM (
   SELECT t.id,t.version,CASE WHEN src.state<>'submitted' OR src.answers_expires_at<=clock_timestamp() THEN 'content_unavailable' ELSE t.state END AS state,
    CASE WHEN src.state='withdrawn' THEN 'withdrawn' WHEN src.state<>'submitted' OR src.answers_expires_at<=clock_timestamp() THEN 'expired' ELSE 'available' END AS content_status
   FROM public.beta_feedback_triage t JOIN public.beta_feedback_submissions src ON src.id=t.feedback_id
   WHERE src.receipt_expires_at>clock_timestamp() AND (cursor IS NULL OR t.id>cursor) ORDER BY t.id LIMIT 10) q;
  PERFORM public.beta_feedback_admin_event(actor,NULL,'queue_read',jsonb_build_object('purpose',purpose,'case_ids',(SELECT jsonb_agg(x->'id') FROM jsonb_array_elements(items) x)));
  RETURN jsonb_build_object('items',items,'next_cursor',CASE WHEN jsonb_array_length(items)=10 THEN items->9->>'id' ELSE NULL END);
 ELSIF command='audit' THEN
  before_:=(arg->>'before')::bigint;
  FOR p IN SELECT * FROM public.beta_feedback_admin_audit ORDER BY id LOOP
   IF p.digest<>encode(sha256(convert_to(p.previous_hash||p.evidence::text,'UTF8')),'hex') OR (previous IS NOT NULL AND p.previous_hash<>previous) THEN bad:=true; END IF;previous:=p.digest;
  END LOOP;
  SELECT COALESCE(jsonb_agg(to_jsonb(q) ORDER BY q.id DESC),'[]') INTO items FROM (
   SELECT id,actor_id,case_id,event,evidence,previous_hash,digest FROM public.beta_feedback_admin_audit WHERE before_ IS NULL OR id<before_ ORDER BY id DESC LIMIT 20) q;
  PERFORM public.beta_feedback_admin_event(actor,NULL,'audit_read',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('items',items,'integrity',NOT bad,'next_cursor',CASE WHEN jsonb_array_length(items)=20 THEN items->19->>'id' ELSE NULL END);
 ELSIF command='command' THEN
  SELECT * INTO saved FROM public.beta_feedback_triage_commands WHERE actor_id=actor AND request_id=(arg->>'key')::uuid AND expires_at>clock_timestamp();
  PERFORM public.beta_feedback_admin_event(actor,(saved.response->>'id')::uuid,'command_read',jsonb_build_object('purpose',purpose,'version',saved.response->'version'));
  RETURN jsonb_build_object('response',saved.response);
 END IF;
 IF command NOT IN ('inspect','update') THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 target:=(arg->>'id')::uuid;
 SELECT * INTO c FROM public.beta_feedback_triage WHERE id=target;
 SELECT * INTO entry FROM public.beta_feedback_submissions WHERE id=c.feedback_id AND receipt_expires_at>clock_timestamp() FOR SHARE;
 IF entry.id IS NULL THEN
  PERFORM public.beta_feedback_admin_event(actor,target,'case_not_found',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('error','beta_feedback_admin_not_found');
 END IF;
 SELECT * INTO c FROM public.beta_feedback_triage WHERE id=target FOR UPDATE;
 unavailable:=entry.state<>'submitted' OR entry.answers_expires_at<=clock_timestamp();
 IF unavailable THEN
  PERFORM public.beta_feedback_admin_event(actor,target,'content_unavailable',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('error','beta_feedback_admin_content_unavailable');
 END IF;
 text_:=COALESCE((arg->>'text')::boolean,false) OR (command='update' AND arg ? 'note');
 IF text_ AND NOT COALESCE(g.text_review,false) THEN
  PERFORM public.beta_feedback_admin_event(actor,target,'text_denied',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('error','beta_feedback_admin_forbidden');
 END IF;
 IF command='inspect' THEN
  PERFORM public.beta_feedback_admin_event(actor,target,CASE WHEN text_ THEN 'text_read' ELSE 'structured_read' END,jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('id',c.id,'version',c.version,'state',c.state,'category',c.category,
   'ratings',entry.answers-'problem_details'-'suggestions'-'language','server_now',clock_timestamp(),'view_until',least(entry.answers_expires_at,clock_timestamp()+interval '60 seconds'),
   'text',CASE WHEN text_ THEN jsonb_build_object('problem_details',entry.answers->'problem_details','suggestions',entry.answers->'suggestions','note',c.note) ELSE NULL END);
 END IF;
 IF (arg->>'version') IS NULL OR arg->>'state' NOT IN ('new','reviewing','planned','resolved','dismissed') OR arg->>'state' IS NULL
  OR arg->>'category' NOT IN ('uncategorized','usability','availability','performance','content_quality','quota_information','budget_information','recovery','localization','accessibility','other') OR arg->>'category' IS NULL
  OR arg->>'note' IS NOT NULL AND (jsonb_typeof(arg->'note')<>'string' OR length(arg->>'note')>500) THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 key:=(arg->>'key')::uuid;
 IF key IS NULL THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 hash:=encode(sha256(convert_to((arg-'key')::text,'UTF8')),'hex');
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||key::text,7947035));
 SELECT * INTO saved FROM public.beta_feedback_triage_commands WHERE actor_id=actor AND request_id=key;
 IF saved.request_id IS NOT NULL THEN
  IF saved.request_hash<>hash THEN RAISE EXCEPTION 'beta_feedback_admin_idempotency_conflict'; END IF;
  PERFORM public.beta_feedback_admin_event(actor,target,'command_replayed',jsonb_build_object('purpose',purpose));
  RETURN saved.response;
 END IF;
 IF c.version<>(arg->>'version')::integer THEN
  PERFORM public.beta_feedback_admin_event(actor,target,'version_conflict',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('error','beta_feedback_admin_version_conflict');
 END IF;
 UPDATE public.beta_feedback_triage SET state=arg->>'state',category=arg->>'category',note=CASE WHEN arg ? 'note' THEN nullif(btrim(arg->>'note'),'') ELSE note END,version=version+1 WHERE id=c.id RETURNING * INTO c;
 result:=jsonb_build_object('id',c.id,'version',c.version,'state',c.state);
 INSERT INTO public.beta_feedback_triage_commands(actor_id,request_id,request_hash,response) VALUES(actor,key,hash,result);
 PERFORM public.beta_feedback_admin_event(actor,c.id,'triage_updated',jsonb_build_object('purpose',purpose,'version',c.version,'state',c.state,'note_changed',arg ? 'note'));
 RETURN result;
END $$;

CREATE FUNCTION beta_feedback_admin_retain(dry_run BOOLEAN DEFAULT true) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE notes BIGINT; audits BIGINT; commands BIGINT; pending BIGINT; redaction_ RECORD; healthy BOOLEAN:=true; BEGIN
 PERFORM pg_advisory_xact_lock(7947032);
 SELECT count(*) INTO notes FROM public.beta_feedback_triage t JOIN public.beta_feedback_submissions f ON f.id=t.feedback_id
 WHERE (f.state<>'submitted' OR f.answers_expires_at<=clock_timestamp()) AND (t.note IS NOT NULL OR t.category<>'uncategorized' OR t.state<>'content_unavailable');
 SELECT count(*) INTO audits FROM public.beta_feedback_admin_audit WHERE expires_at<=clock_timestamp();
 SELECT count(*) INTO commands FROM public.beta_feedback_triage_commands WHERE expires_at<=clock_timestamp();
 SELECT count(*) INTO pending FROM public.beta_feedback_redactions r WHERE r.expires_at>clock_timestamp() AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_admin_audit a WHERE a.event='content_removed' AND a.evidence->'meta'->>'redaction_id'=r.id::text);
 IF dry_run IS FALSE THEN
  DELETE FROM public.beta_feedback_admin_release WHERE id IN (SELECT id FROM public.beta_feedback_admin_release WHERE expires_at<=clock_timestamp() FOR UPDATE SKIP LOCKED);
  UPDATE public.beta_feedback_triage t SET note=NULL,category='uncategorized',state='content_unavailable',version=version+1 FROM public.beta_feedback_submissions f
   WHERE f.id=t.feedback_id AND (f.state<>'submitted' OR f.answers_expires_at<=clock_timestamp()) AND (t.note IS NOT NULL OR t.category<>'uncategorized' OR t.state<>'content_unavailable');
  DELETE FROM public.beta_feedback_triage_commands WHERE expires_at<=clock_timestamp();
  PERFORM pg_advisory_xact_lock(7947033);
  FOR redaction_ IN SELECT r.* FROM public.beta_feedback_redactions r WHERE r.expires_at>clock_timestamp() AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_admin_audit a WHERE a.event='content_removed' AND a.evidence->'meta'->>'redaction_id'=r.id::text) LOOP
   BEGIN PERFORM public.beta_feedback_admin_event(NULL,redaction_.case_id,'content_removed',jsonb_build_object('redaction_id',redaction_.id)); EXCEPTION WHEN OTHERS THEN healthy:=false; END;
  END LOOP;
  DELETE FROM public.beta_feedback_redactions WHERE expires_at<=clock_timestamp();
  DELETE FROM public.beta_feedback_admin_audit WHERE expires_at<=clock_timestamp();
  BEGIN PERFORM public.beta_feedback_admin_event(NULL,NULL,'retention_applied',jsonb_build_object('redacted_cases',notes,'expired_audits',audits,'expired_commands',commands)); EXCEPTION WHEN OTHERS THEN healthy:=false; END;
  IF NOT healthy THEN UPDATE public.beta_feedback_retention SET last_completed_at=NULL WHERE id; END IF;
 END IF;
 SELECT count(*) INTO pending FROM public.beta_feedback_redactions r WHERE r.expires_at>clock_timestamp() AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_admin_audit a WHERE a.event='content_removed' AND a.evidence->'meta'->>'redaction_id'=r.id::text);
 RETURN jsonb_build_object('dry_run',dry_run IS NOT FALSE,'redacted_cases',notes,'expired_audits',audits,'expired_commands',commands,'pending_redaction_audits',pending,'audit_healthy',healthy AND pending=0);
END $$;

-- Explicit revocation also defeats broad owner DEFAULT PRIVILEGES. Roles are
-- provisioned separately; no membership or production approval is created here.
DO $$ DECLARE role_ TEXT; fn RECORD; t TEXT; BEGIN
 FOREACH role_ IN ARRAY ARRAY['PUBLIC','edufusion_backend_runtime','edufusion_beta_feedback_maintenance','edufusion_beta_feedback_analyst','edufusion_beta_feedback_reviewer','edufusion_beta_operator','edufusion_beta_monitor'] LOOP
  IF role_='PUBLIC' OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_) THEN
   FOREACH t IN ARRAY ARRAY['beta_feedback_admin_authority','beta_feedback_admin_grants','beta_feedback_admin_release','beta_feedback_triage','beta_feedback_triage_commands','beta_feedback_admin_audit','beta_feedback_redactions'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM %s',t,CASE WHEN role_='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_) END);
   END LOOP;
   FOR fn IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
    AND p.proname IN ('beta_feedback_admin_immutable','beta_feedback_admin_event','beta_feedback_grant_audit','beta_feedback_triage_redact','beta_feedback_admin_actor','beta_feedback_admin_delta','beta_feedback_admin_metric','beta_feedback_analytics_api','beta_feedback_triage_api','beta_feedback_admin_retain') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %s',fn.signature,CASE WHEN role_='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_) END);
   END LOOP;
  END IF;
 END LOOP;
 -- These two new roles are dedicated exclusively to feedback. Remove inherited
 -- owner defaults on existing objects too, including participant/paid capabilities.
 FOREACH role_ IN ARRAY ARRAY['edufusion_beta_feedback_analyst','edufusion_beta_feedback_reviewer'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_) THEN
   EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I',role_);
   EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I',role_);
   EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I',role_);
   EXECUTE format('ALTER DEFAULT PRIVILEGES REVOKE ALL ON TABLES FROM %I',role_);
   EXECUTE format('ALTER DEFAULT PRIVILEGES REVOKE ALL ON SEQUENCES FROM %I',role_);
   EXECUTE format('ALTER DEFAULT PRIVILEGES REVOKE ALL ON FUNCTIONS FROM %I',role_);
  END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN GRANT SELECT(id,authority) ON beta_feedback_admin_authority TO edufusion_backend_runtime; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_feedback_analyst') THEN GRANT EXECUTE ON FUNCTION beta_feedback_analytics_api(TEXT,TEXT,JSONB) TO edufusion_beta_feedback_analyst; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_feedback_reviewer') THEN GRANT EXECUTE ON FUNCTION beta_feedback_triage_api(TEXT,TEXT,JSONB) TO edufusion_beta_feedback_reviewer; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_feedback_maintenance') THEN GRANT EXECUTE ON FUNCTION beta_feedback_admin_retain(BOOLEAN) TO edufusion_beta_feedback_maintenance; END IF;
END $$;
