-- Shared by native lecture tools and the future Study adapter. Existing rows
-- are retained; every new provider admission requires this binding in code.
ALTER TABLE public.beta_operations ADD COLUMN source_operation_id UUID,
  ADD FOREIGN KEY (participant_id,source_operation_id)
    REFERENCES public.beta_operations(participant_id,id),
  ADD CHECK (source_operation_id IS NULL OR feature IN ('lecture_message','lecture_quiz'));
-- Existing INSERT/SELECT privileges suffice. No UPDATE on source identity.
