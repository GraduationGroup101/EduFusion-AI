-- Recovery context is internal; never return it as part of a public receipt.
ALTER TABLE public.beta_operation_results
  ADD COLUMN context JSONB NOT NULL DEFAULT '{}'::jsonb
  CHECK (jsonb_typeof(context) = 'object' AND octet_length(context::text) <= 16384);

-- A confirmed rejection is durably replayed with its atomic credit release.
ALTER TABLE public.beta_operation_results
  DROP CONSTRAINT beta_operation_results_http_status_check,
  ADD CHECK (http_status BETWEEN 200 AND 299 OR http_status BETWEEN 400 AND 599);
-- Existing SELECT/INSERT grants cover the new column. No mutation grants.
