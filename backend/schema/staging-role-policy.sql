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
END $$;
