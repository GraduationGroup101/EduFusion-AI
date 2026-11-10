-- Primary PostgreSQL authority; no cross-database FK or new quota.
CREATE TABLE beta_study_bindings (
  participant_id UUID PRIMARY KEY REFERENCES beta_participants(id), id UUID NOT NULL UNIQUE,
  source_operation_id UUID NOT NULL, source_digest TEXT NOT NULL CHECK(source_digest ~ '^[a-f0-9]{64}$'),
  epoch INTEGER NOT NULL DEFAULT 1 CHECK(epoch>0), chat_epoch INTEGER NOT NULL DEFAULT 1 CHECK(chat_epoch>0),
  removed_at TIMESTAMPTZ, UNIQUE(participant_id,id),
  FOREIGN KEY(participant_id,source_operation_id) REFERENCES beta_operations(participant_id,id)
);
CREATE TABLE beta_study_work (
  id UUID PRIMARY KEY, participant_id UUID NOT NULL, binding_id UUID NOT NULL, operation_id UUID,
  kind TEXT NOT NULL CHECK(kind IN ('prepare','chat','quiz')), payload JSONB NOT NULL,
  epoch INTEGER NOT NULL CHECK(epoch>0), chat_epoch INTEGER NOT NULL CHECK(chat_epoch>0),
  state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','uncertain','published','terminal')),
  token UUID, lease_until TIMESTAMPTZ, started_at TIMESTAMPTZ,
  inference_count INTEGER NOT NULL DEFAULT 0 CHECK(inference_count>=0),
  result_digest TEXT CHECK(result_digest ~ '^[a-f0-9]{64}$'), receipt JSONB, settlement_acked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(), updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(participant_id,binding_id) REFERENCES beta_study_bindings(participant_id,id),
  FOREIGN KEY(participant_id,operation_id) REFERENCES beta_operations(participant_id,id),
  CHECK((kind='prepare' AND operation_id IS NULL) OR (kind IN ('chat','quiz') AND operation_id=id)),
  CHECK((state IN ('published','terminal'))=(receipt IS NOT NULL)),
  CHECK((state='published')=(result_digest IS NOT NULL)),
  CHECK(state<>'terminal' OR (receipt->>'status')::int BETWEEN 400 AND 599)
);
CREATE UNIQUE INDEX beta_study_one_preparation ON beta_study_work(binding_id) WHERE kind='prepare';
CREATE INDEX beta_study_reconcile_idx ON beta_study_work(state,updated_at);
REVOKE ALL ON beta_study_bindings,beta_study_work FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN
    GRANT SELECT,INSERT ON beta_study_bindings,beta_study_work TO edufusion_backend_runtime;
    GRANT UPDATE(epoch,chat_epoch,removed_at) ON beta_study_bindings TO edufusion_backend_runtime;
    GRANT UPDATE(state,token,lease_until,started_at,inference_count,result_digest,receipt,settlement_acked_at,updated_at)
      ON beta_study_work TO edufusion_backend_runtime;
  END IF;
END $$;
