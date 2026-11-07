CREATE TABLE beta_oral_sessions (
  participant_id UUID PRIMARY KEY REFERENCES beta_participants(id),
  session_id UUID NOT NULL UNIQUE REFERENCES edufusion_oral_exam_sessions(id),
  operation_id UUID NOT NULL UNIQUE,
  material_hash TEXT NOT NULL CHECK(material_hash ~ '^[a-f0-9]{64}$'),
  pricing_profile TEXT NOT NULL CHECK(pricing_profile ~ '^[a-f0-9]{64}$'),
  ceiling_micro_usd INTEGER NOT NULL DEFAULT 5000000 CHECK(ceiling_micro_usd BETWEEN 1 AND 5000000),
  reserved_micro_usd INTEGER NOT NULL DEFAULT 0 CHECK(reserved_micro_usd>=0),
  audio_bytes INTEGER NOT NULL DEFAULT 0 CHECK(audio_bytes BETWEEN 0 AND 19200000),
  CHECK(reserved_micro_usd<=ceiling_micro_usd),
  FOREIGN KEY(participant_id,operation_id) REFERENCES beta_operations(participant_id,id)
);
CREATE TABLE beta_oral_actions (
  id UUID PRIMARY KEY, session_id UUID NOT NULL REFERENCES beta_oral_sessions(session_id),
  action_key TEXT NOT NULL, request_hash TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'dispatched' CHECK(state IN ('dispatched','done','uncertain','terminal')),
  error_code TEXT CHECK(error_code IN ('provider_uncertain','invalid_output','result_lost')),
  operator_evidence TEXT CHECK(length(operator_evidence) BETWEEN 1 AND 200),
  result JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(session_id,action_key), CHECK((state='done')=(result IS NOT NULL)),
  CHECK(state<>'terminal' OR (error_code IS NOT NULL AND operator_evidence IS NOT NULL))
);
CREATE TABLE beta_oral_calls (
  id UUID PRIMARY KEY, action_id UUID NOT NULL REFERENCES beta_oral_actions(id),
  kind TEXT NOT NULL CHECK(kind IN ('model','tts','stt')),
  liability_micro_usd INTEGER NOT NULL CHECK(liability_micro_usd>0),
  state TEXT NOT NULL DEFAULT 'dispatched' CHECK(state IN ('dispatched','done','uncertain')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON beta_oral_sessions,beta_oral_actions,beta_oral_calls FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
    GRANT SELECT ON beta_oral_sessions,beta_oral_actions,beta_oral_calls TO edufusion_backend_runtime;
    GRANT INSERT(participant_id,session_id,operation_id,material_hash,pricing_profile) ON beta_oral_sessions TO edufusion_backend_runtime;
    GRANT INSERT(id,session_id,action_key,request_hash) ON beta_oral_actions TO edufusion_backend_runtime;
    GRANT INSERT(id,action_id,kind,liability_micro_usd) ON beta_oral_calls TO edufusion_backend_runtime;
    GRANT UPDATE(reserved_micro_usd,audio_bytes) ON beta_oral_sessions TO edufusion_backend_runtime;
    GRANT UPDATE(state,result) ON beta_oral_actions TO edufusion_backend_runtime;
    GRANT UPDATE(state) ON beta_oral_calls TO edufusion_backend_runtime;
  END IF;
END $$;
