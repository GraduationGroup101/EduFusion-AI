-- Registration may create one NEW student and their initial enrollment. Keep
-- direct academic INSERT/UPDATE/DELETE and sequence access denied to the runtime
-- role. Google verification, flow consumption and identity linking remain in
-- the caller's transaction; a failure there rolls these inserts back as well.
CREATE FUNCTION public.edufusion_register_student(
  p_student_id INTEGER, p_course_id INTEGER, p_name TEXT, p_email TEXT,
  p_pin_hash TEXT, p_pin_format TEXT, p_gender TEXT, p_region TEXT,
  p_education TEXT, p_imd TEXT, p_age TEXT, p_attempts INTEGER,
  p_credits INTEGER, p_disability TEXT, p_registration_day INTEGER
)
RETURNS TABLE (id_student INTEGER, enrollment_id INTEGER, code_module TEXT, code_presentation TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_enrollment_id INTEGER;
  v_module TEXT;
  v_presentation TEXT;
BEGIN
  -- Fail closed even for direct SQL callers of this narrowly scoped operation.
  IF p_student_id IS NULL OR p_student_id <= 0 OR p_course_id IS NULL OR p_course_id <= 0
     OR p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 200
     OR (p_email IS NOT NULL AND length(p_email) > 254)
     OR p_pin_hash IS NULL OR p_pin_format IS NULL
     OR NOT ((p_pin_format = 'bcrypt' AND p_pin_hash ~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$')
             OR (p_pin_format = 'bcrypt-sha256' AND p_pin_hash ~ '^bcrypt-sha256\$\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'))
     OR p_gender IS NULL OR p_gender NOT IN ('M', 'F')
     OR p_region IS NULL OR length(btrim(p_region)) NOT BETWEEN 1 AND 100
     OR p_education IS NULL OR p_education NOT IN ('No Formal quals', 'Lower Than A Level', 'A Level or Equivalent', 'HE Qualification', 'Post Graduate Qualification')
     OR p_imd IS NULL OR p_imd NOT IN ('0-10%', '10-20%', '20-30%', '30-40%', '40-50%', '50-60%', '60-70%', '70-80%', '80-90%', '90-100%')
     OR p_age IS NULL OR p_age NOT IN ('0-35', '35-55', '55<=')
     OR p_attempts IS NULL OR p_attempts NOT BETWEEN 0 AND 100
     OR p_credits IS NULL OR p_credits NOT BETWEEN 1 AND 1000
     OR p_disability IS NULL OR p_disability NOT IN ('N', 'Y')
     OR p_registration_day IS NULL OR p_registration_day NOT BETWEEN -365 AND 1000 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid registration details';
  END IF;

  SELECT cp.code_module, cp.code_presentation INTO v_module, v_presentation
    FROM public.course_presentations cp
    JOIN public.academic_clocks ac ON ac.course_presentation_id = cp.id
    WHERE cp.id = p_course_id
      AND EXISTS (SELECT 1 FROM public.assessments a WHERE a.course_presentation_id = cp.id);
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Course unavailable for registration';
  END IF;

  -- Never upsert: an existing student's credentials, status and enrollments
  -- cannot be changed through registration, even if the Google email matches.
  INSERT INTO public.students (id_student, student_name, email, pin_hash, pin_format)
    VALUES (p_student_id, p_name, p_email, p_pin_hash, p_pin_format);
  INSERT INTO public.enrollments (
    id_student, course_presentation_id, gender, region, highest_education, imd_band,
    age_band, num_of_prev_attempts, studied_credits, disability, final_result,
    date_registration, date_unregistration
  ) VALUES (
    p_student_id, p_course_id, p_gender, p_region, p_education, p_imd,
    p_age, p_attempts, p_credits, p_disability, 'Registered', p_registration_day, NULL
  ) RETURNING enrollments.id INTO v_enrollment_id;
  RETURN QUERY SELECT p_student_id, v_enrollment_id, v_module, v_presentation;
END;
$$;

-- No caller-supplied SQL, unqualified table access, academic write grants,
-- or PUBLIC execute privilege. The migration owner owns this fixed operation.
REVOKE ALL ON FUNCTION public.edufusion_register_student(
  INTEGER, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
  INTEGER, INTEGER, TEXT, INTEGER
) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'edufusion_backend_runtime') THEN
    GRANT EXECUTE ON FUNCTION public.edufusion_register_student(
      INTEGER, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
      INTEGER, INTEGER, TEXT, INTEGER
    ) TO edufusion_backend_runtime;
  END IF;
END $$;
