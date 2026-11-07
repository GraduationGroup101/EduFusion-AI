-- The first canonical source request fixes its language and processing mode.
-- A different key or alternate source endpoint cannot mint another job.
ALTER TABLE public.beta_operations ADD COLUMN source_options JSONB
  CHECK (source_options IS NULL OR (
    feature IN ('lecture_source','visual_source')
    AND jsonb_typeof(source_options) = 'object'
    AND octet_length(source_options::text) <= 1024
  ));
-- Existing INSERT/SELECT grants suffice. No UPDATE grant on source identity/options.
