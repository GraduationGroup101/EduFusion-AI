-- Successful replay payload and its credit settlement are committed together.
CREATE TABLE public.beta_operation_results (
  operation_id UUID PRIMARY KEY,
  participant_id UUID NOT NULL,
  http_status INTEGER NOT NULL CHECK (http_status BETWEEN 200 AND 299),
  body JSONB NOT NULL CHECK (jsonb_typeof(body) = 'object' AND octet_length(body::text) <= 1048576),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (participant_id, operation_id) REFERENCES public.beta_operations(participant_id, id)
);
REVOKE ALL ON public.beta_operation_results FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
    GRANT SELECT, INSERT ON public.beta_operation_results TO edufusion_backend_runtime;
  END IF;
END $$;
