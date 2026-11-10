-- A retained tombstone prevents late/restarted Beta producers from publishing.
CREATE TABLE beta_operator_learning_authority(id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK(id),authority UUID NOT NULL DEFAULT gen_random_uuid());
INSERT INTO beta_operator_learning_authority(id) VALUES(TRUE);
CREATE TABLE beta_operator_study_fences(
  work_id UUID PRIMARY KEY, case_id UUID NOT NULL, manifest_digest TEXT NOT NULL CHECK(manifest_digest ~ '^[a-f0-9]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE FUNCTION beta_operator_study_fence(work UUID,cid UUID,expected TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actual TEXT; prior public.beta_operator_study_fences; BEGIN
  SELECT manifest_digest INTO actual FROM public.beta_study_jobs WHERE id=work FOR UPDATE;
  IF actual IS NOT NULL AND actual<>expected THEN RAISE EXCEPTION 'beta_operator_learning_conflict'; END IF;
  INSERT INTO public.beta_operator_study_fences(work_id,case_id,manifest_digest) VALUES(work,cid,expected) ON CONFLICT DO NOTHING;
  SELECT * INTO prior FROM public.beta_operator_study_fences WHERE work_id=work;
  IF prior.case_id<>cid OR prior.manifest_digest<>expected THEN RAISE EXCEPTION 'beta_operator_learning_conflict'; END IF;
  UPDATE public.beta_study_jobs SET lease_until=clock_timestamp()-interval '1 second' WHERE id=work;
END $$;
CREATE FUNCTION beta_operator_study_read(work UUID) RETURNS JSONB
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT jsonb_build_object('authority',(SELECT authority FROM public.beta_operator_learning_authority),'job',(SELECT to_jsonb(j) FROM public.beta_study_jobs j WHERE id=work),
    'publication',(SELECT to_jsonb(p) FROM public.beta_study_publications p WHERE id=work),
    'fence',(SELECT to_jsonb(f) FROM public.beta_operator_study_fences f WHERE work_id=work))
$$;
CREATE FUNCTION beta_operator_study_ack(work UUID,cid UUID,expected_token UUID,expected_digest TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ BEGIN
  PERFORM 1 FROM public.beta_study_jobs WHERE id=work FOR UPDATE;
  IF NOT EXISTS(SELECT 1 FROM public.beta_operator_study_fences WHERE work_id=work AND case_id=cid) THEN RAISE EXCEPTION 'beta_operator_learning_fence_required'; END IF;
  UPDATE public.beta_study_publications SET acknowledged_at=COALESCE(acknowledged_at,clock_timestamp()) WHERE id=work AND token=expected_token AND digest=expected_digest;
  IF NOT FOUND THEN RAISE EXCEPTION 'beta_operator_learning_conflict'; END IF;
  UPDATE public.beta_study_jobs SET state='published' WHERE id=work AND token=expected_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'beta_operator_learning_conflict'; END IF;
END $$;
REVOKE ALL ON beta_operator_study_fences FROM PUBLIC;
REVOKE ALL ON beta_operator_learning_authority FROM PUBLIC;
REVOKE ALL ON FUNCTION beta_operator_study_fence(UUID,UUID,TEXT),beta_operator_study_read(UUID),beta_operator_study_ack(UUID,UUID,UUID,TEXT) FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_operator') THEN
    GRANT EXECUTE ON FUNCTION beta_operator_study_fence(UUID,UUID,TEXT),beta_operator_study_read(UUID),beta_operator_study_ack(UUID,UUID,UUID,TEXT) TO edufusion_beta_operator;
  END IF;
END $$;
