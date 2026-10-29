-- Public learners sign up with Google to try the learning tools. They are
-- application accounts (app_users, role 'learner') with their own profile:
-- never a students row, an enrollment or access to academic records. Existing
-- accounts, roles and credentials are not changed by this migration.
ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
ALTER TABLE app_users ADD CONSTRAINT app_users_role_check
  CHECK (role IN ('admin', 'advisor', 'student', 'learner'));

CREATE TABLE IF NOT EXISTS learner_profiles (
  app_user_id BIGINT PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 200),
  email TEXT NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  education_level TEXT NOT NULL
    CHECK (education_level IN ('school', 'secondary', 'university', 'postgraduate', 'self_learner')),
  age_band TEXT CHECK (age_band IN ('under_18', '18_24', '25_34', '35_44', '45_plus')),
  gender TEXT CHECK (gender IN ('male', 'female')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The runtime role cannot insert into app_users. This function creates one
-- learner and nothing else: the role is fixed, and the password hash is a
-- value no password can match, so the account signs in with Google only.
-- Identity linking and flow consumption stay in the caller's transaction.
CREATE FUNCTION public.edufusion_register_learner(
  p_name TEXT, p_email TEXT, p_education TEXT, p_age TEXT, p_gender TEXT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_id BIGINT;
BEGIN
  IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 200
     OR p_email IS NULL OR length(p_email) NOT BETWEEN 3 AND 254
     OR p_education IS NULL OR p_education NOT IN ('school', 'secondary', 'university', 'postgraduate', 'self_learner')
     OR (p_age IS NOT NULL AND p_age NOT IN ('under_18', '18_24', '25_34', '35_44', '45_plus'))
     OR (p_gender IS NOT NULL AND p_gender NOT IN ('male', 'female')) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid learner details';
  END IF;

  INSERT INTO public.app_users (username, password_hash, role, is_active)
    VALUES ('learner-pending-' || md5(random()::text || clock_timestamp()::text), '!', 'learner', true)
    RETURNING id INTO v_id;
  UPDATE public.app_users SET username = 'learner-' || v_id WHERE id = v_id;
  INSERT INTO public.learner_profiles (app_user_id, display_name, email, education_level, age_band, gender)
    VALUES (v_id, btrim(p_name), p_email, p_education, p_age, p_gender);
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.edufusion_register_learner(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'edufusion_backend_runtime') THEN
    GRANT EXECUTE ON FUNCTION public.edufusion_register_learner(TEXT, TEXT, TEXT, TEXT, TEXT) TO edufusion_backend_runtime;
    GRANT SELECT ON learner_profiles TO edufusion_backend_runtime;
  END IF;
END $$;
