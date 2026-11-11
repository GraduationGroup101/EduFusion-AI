-- Read-only financial snapshot with a lock; no approval, grants to a login,
-- campaign changes, or activation. Installation requires controller approval.
CREATE FUNCTION beta_pilot_activation_snapshot() RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE fund public.beta_spend_fund;
BEGIN
 SELECT * INTO fund FROM public.beta_spend_fund WHERE id FOR UPDATE;
 RETURN to_jsonb(fund);
END $$;
REVOKE ALL ON FUNCTION beta_pilot_activation_snapshot() FROM PUBLIC;
DO $$ DECLARE role_ TEXT; BEGIN
 FOR role_ IN SELECT rolname FROM pg_roles WHERE rolname<>current_user LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION public.beta_pilot_activation_snapshot() FROM %I',role_);
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
  GRANT EXECUTE ON FUNCTION beta_pilot_activation_snapshot() TO edufusion_backend_runtime;
 END IF;
END $$;
