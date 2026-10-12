-- Manual, reviewed STAGING provisioning only. Never executed at boot or by migrate.js.
-- Run as the isolated cluster administrator, before empty-database bootstrap.
-- Existing production owner/login capabilities are not revoked or transferred here.
DO $$
DECLARE name TEXT;
BEGIN
  FOREACH name IN ARRAY ARRAY['edufusion_schema_owner','edufusion_migrator','edufusion_runtime','edufusion_predict'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=name) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS',name);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=name AND (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) THEN
      RAISE EXCEPTION 'Unsafe existing group role';
    END IF;
  END LOOP;
END $$;

-- Effective allowlist, not an ACL reset. Unexpected rights stop the transaction.
-- has_*_privilege includes direct, inherited and PUBLIC rights; grant options are forbidden.
DO $$
DECLARE
  role_name TEXT;
  relation RECORD;
  attribute RECORD;
  privilege TEXT;
  permitted BOOLEAN;
  readable BOOLEAN;
  writable BOOLEAN;
  runtime_reads CONSTANT TEXT[] := ARRAY['academic_clocks','admin_actions','app_users','assessments','chat_sessions','course_presentations','demo_enrollments','edufusion_chat_history','edufusion_clock_commands','edufusion_lecture_jobs','edufusion_lecture_quizzes','edufusion_lecture_transcripts','edufusion_oral_exam_sessions','edufusion_oral_exam_turns','edufusion_scenario_applications','edufusion_schema_migrations','edufusion_student_scenarios','enrollments','predictions','student_assessments','student_vle_events','students','system_settings','vle_sites','prediction_base_view'];
  runtime_writes CONSTANT TEXT[] := ARRAY['edufusion_chat_history','edufusion_clock_commands','edufusion_lecture_jobs','edufusion_lecture_quizzes','edufusion_lecture_transcripts','edufusion_oral_exam_sessions','edufusion_oral_exam_turns','edufusion_student_scenarios'];
  predict_reads CONSTANT TEXT[] := ARRAY['prediction_base_view','academic_clocks','course_presentations','enrollments','assessments','student_assessments','student_vle_events','vle_sites','demo_enrollments','predictions'];
BEGIN
  FOREACH role_name IN ARRAY ARRAY['edufusion_runtime','edufusion_predict'] LOOP
    FOR relation IN SELECT n.oid,n.nspname FROM pg_namespace n WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' LOOP
      IF has_schema_privilege(role_name,relation.oid,'CREATE') OR
         has_schema_privilege(role_name,relation.oid,'USAGE WITH GRANT OPTION') OR
         (relation.nspname <> 'public' AND has_schema_privilege(role_name,relation.oid,'USAGE')) THEN
        RAISE EXCEPTION 'Unsafe effective schema privilege';
      END IF;
    END LOOP;
    FOR relation IN SELECT c.oid,c.relname,n.nspname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' AND c.relkind IN ('r','p','v','m','f') LOOP
      readable := relation.nspname='public' AND relation.relname=ANY(CASE WHEN role_name='edufusion_runtime' THEN runtime_reads ELSE predict_reads END);
      writable := relation.nspname='public' AND relation.relname=ANY(runtime_writes) AND role_name='edufusion_runtime';
      FOREACH privilege IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'] LOOP
        permitted := (privilege='SELECT' AND readable) OR (privilege IN ('INSERT','UPDATE','DELETE') AND writable) OR
          (relation.nspname='public' AND relation.relname='predictions' AND role_name='edufusion_predict' AND privilege IN ('INSERT','UPDATE'));
        IF has_table_privilege(role_name,relation.oid,privilege||' WITH GRANT OPTION') OR
           (NOT permitted AND has_table_privilege(role_name,relation.oid,privilege)) THEN
          RAISE EXCEPTION 'Unsafe effective table privilege';
        END IF;
      END LOOP;
      FOR attribute IN SELECT a.attnum,a.attname FROM pg_attribute a WHERE a.attrelid=relation.oid AND a.attnum>0 AND NOT a.attisdropped LOOP
        FOREACH privilege IN ARRAY ARRAY['SELECT','INSERT','UPDATE','REFERENCES'] LOOP
          permitted := (privilege='SELECT' AND readable) OR (privilege IN ('INSERT','UPDATE') AND writable) OR
            (relation.nspname='public' AND relation.relname='predictions' AND role_name='edufusion_predict' AND privilege IN ('INSERT','UPDATE')) OR
            (relation.nspname='public' AND relation.relname='students' AND role_name='edufusion_predict' AND privilege='SELECT' AND attribute.attname IN ('id_student','student_name')) OR
            (relation.nspname='public' AND relation.relname='students' AND role_name='edufusion_runtime' AND privilege='UPDATE' AND attribute.attname IN ('pin_hash','pin_format')) OR
            (relation.nspname='public' AND relation.relname='academic_clocks' AND privilege='UPDATE' AND attribute.attname IN ('current_day','last_tick_at','updated_at'));
          IF has_column_privilege(role_name,relation.oid,attribute.attnum,privilege||' WITH GRANT OPTION') OR
             (NOT permitted AND has_column_privilege(role_name,relation.oid,attribute.attnum,privilege)) THEN
            RAISE EXCEPTION 'Unsafe effective column privilege';
          END IF;
        END LOOP;
      END LOOP;
    END LOOP;
    FOR relation IN SELECT c.oid,c.relname,n.nspname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname !~ '^pg_' AND c.relkind='S' LOOP
      FOREACH privilege IN ARRAY ARRAY['USAGE','SELECT','UPDATE'] LOOP
        permitted := role_name='edufusion_predict' AND relation.nspname='public' AND relation.relname='predictions_id_seq' AND privilege='USAGE';
        IF has_sequence_privilege(role_name,relation.oid,privilege||' WITH GRANT OPTION') OR
           (NOT permitted AND has_sequence_privilege(role_name,relation.oid,privilege)) THEN
          RAISE EXCEPTION 'Unsafe effective sequence privilege';
        END IF;
      END LOOP;
    END LOOP;
    -- No implicit grants on future objects, or callable custom security-definer surface.
    IF EXISTS (SELECT 1 FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
        WHERE a.grantee IN (0,(SELECT oid FROM pg_roles WHERE rolname=role_name))) OR
       EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
        WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' AND has_function_privilege(role_name,p.oid,'EXECUTE')) THEN
      RAISE EXCEPTION 'Unsafe effective default or function privilege';
    END IF;
  END LOOP;
END $$;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO edufusion_schema_owner;
GRANT USAGE ON SCHEMA public TO edufusion_runtime, edufusion_predict;
GRANT edufusion_schema_owner TO edufusion_migrator WITH INHERIT FALSE, SET TRUE;

DO $$
DECLARE name TEXT;
BEGIN
  FOREACH name IN ARRAY ARRAY['edufusion_runtime','edufusion_predict'] LOOP
    IF pg_has_role(name,'edufusion_schema_owner','MEMBER') OR
       EXISTS (SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid WHERE m.member=(SELECT oid FROM pg_roles WHERE rolname=name)) OR
       has_schema_privilege(name,'public','CREATE') OR
       EXISTS (SELECT 1 FROM pg_class WHERE relowner=(SELECT oid FROM pg_roles WHERE rolname=name) AND relkind IN ('r','p','v','m','S')) THEN
      RAISE EXCEPTION 'Runtime group has pre-existing privileged membership, schema CREATE or owned objects';
    END IF;
  END LOOP;
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC',current_database());
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO edufusion_schema_owner,edufusion_migrator,edufusion_runtime,edufusion_predict',current_database());
  FOREACH name IN ARRAY ARRAY['edufusion_runtime','edufusion_predict'] LOOP
    IF has_database_privilege(name,current_database(),'CREATE,TEMPORARY,CONNECT WITH GRANT OPTION') THEN
      RAISE EXCEPTION 'Unsafe effective database privilege';
    END IF;
  END LOOP;
END $$;
