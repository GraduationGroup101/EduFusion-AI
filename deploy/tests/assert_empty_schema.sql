-- Disposable CI database only. Assertion creates no database objects.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public') THEN
    RAISE EXCEPTION 'Startup unexpectedly created schema objects';
  END IF;
END $$;
