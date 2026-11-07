CREATE TABLE public.beta_campaigns (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  capacity INTEGER NOT NULL DEFAULT 5 CHECK (capacity > 0),
  work_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- Only the future invitation activation transaction provisions participants.
CREATE TABLE public.beta_participants (
  id UUID PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES public.beta_campaigns(id),
  app_user_id BIGINT NOT NULL UNIQUE REFERENCES public.learner_profiles(app_user_id),
  activated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  CHECK (expires_at > activated_at),
  CHECK (revoked_at IS NULL OR revoked_at >= activated_at)
);
CREATE INDEX beta_participants_campaign_idx ON public.beta_participants(campaign_id);

CREATE TABLE public.beta_allowances (
  participant_id UUID NOT NULL REFERENCES public.beta_participants(id),
  feature TEXT NOT NULL CHECK (feature IN (
    'lecture_source', 'visual_source', 'general_message', 'document_ingest',
    'document_message', 'lecture_message', 'lecture_quiz', 'document_generation', 'oral_session'
  )),
  base_units INTEGER NOT NULL CHECK (base_units > 0),
  extra_units INTEGER NOT NULL DEFAULT 0 CHECK (extra_units >= 0),
  reserved_units INTEGER NOT NULL DEFAULT 0 CHECK (reserved_units >= 0),
  committed_units INTEGER NOT NULL DEFAULT 0 CHECK (committed_units >= 0),
  PRIMARY KEY (participant_id, feature),
  CHECK (reserved_units::BIGINT + committed_units <= base_units::BIGINT + extra_units)
);

CREATE TABLE public.beta_operations (
  id UUID PRIMARY KEY,
  participant_id UUID NOT NULL,
  feature TEXT NOT NULL,
  video_id TEXT,
  duration_seconds NUMERIC,
  question_count INTEGER,
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN (
    'reserved', 'dispatched', 'reconciling', 'committed', 'released'
  )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (participant_id, id),
  FOREIGN KEY (participant_id, feature) REFERENCES public.beta_allowances(participant_id, feature),
  CHECK (
    (feature IN ('lecture_source', 'visual_source')
      AND video_id IS NOT NULL AND video_id ~ '^[A-Za-z0-9_-]{11}$'
      AND duration_seconds IS NOT NULL AND duration_seconds > 0
      AND duration_seconds <= CASE WHEN feature = 'lecture_source' THEN 3600 ELSE 900 END)
    OR (feature NOT IN ('lecture_source', 'visual_source') AND video_id IS NULL AND duration_seconds IS NULL)
  ),
  CHECK (
    (feature IN ('lecture_quiz', 'document_generation') AND question_count IS NOT NULL AND question_count BETWEEN 1 AND 10)
    OR (feature NOT IN ('lecture_quiz', 'document_generation') AND question_count IS NULL)
  )
);
CREATE UNIQUE INDEX beta_operations_live_source_idx
  ON public.beta_operations(participant_id, feature, video_id)
  WHERE video_id IS NOT NULL AND status <> 'released';
CREATE INDEX beta_operations_pending_idx ON public.beta_operations(status, updated_at)
  WHERE status IN ('reserved', 'dispatched', 'reconciling');

-- An alternate request key for the same source points at the same operation.
CREATE TABLE public.beta_operation_keys (
  participant_id UUID NOT NULL,
  request_key TEXT NOT NULL CHECK (request_key ~ '^[A-Za-z0-9_-]{8,100}$'),
  request_hash TEXT NOT NULL CHECK (request_hash ~ '^[a-f0-9]{64}$'),
  operation_id UUID NOT NULL,
  PRIMARY KEY (participant_id, request_key),
  FOREIGN KEY (participant_id, operation_id) REFERENCES public.beta_operations(participant_id, id)
);

CREATE TABLE public.beta_usage_events (
  operation_id UUID NOT NULL REFERENCES public.beta_operations(id),
  event TEXT NOT NULL CHECK (event IN ('reserved', 'dispatched', 'reconciling', 'committed', 'released')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (operation_id, event)
);

REVOKE ALL ON public.beta_campaigns, public.beta_participants, public.beta_allowances,
  public.beta_operations, public.beta_operation_keys, public.beta_usage_events FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'edufusion_backend_runtime') THEN
    GRANT SELECT ON public.beta_campaigns, public.beta_participants, public.beta_allowances,
      public.beta_operations, public.beta_operation_keys, public.beta_usage_events TO edufusion_backend_runtime;
    -- PostgreSQL requires UPDATE privilege for the campaign/participant row locks.
    GRANT UPDATE (id) ON public.beta_campaigns, public.beta_participants TO edufusion_backend_runtime;
    GRANT UPDATE (reserved_units, committed_units) ON public.beta_allowances TO edufusion_backend_runtime;
    GRANT INSERT ON public.beta_operations, public.beta_operation_keys, public.beta_usage_events TO edufusion_backend_runtime;
    GRANT UPDATE (status, updated_at) ON public.beta_operations TO edufusion_backend_runtime;
  END IF;
END $$;
