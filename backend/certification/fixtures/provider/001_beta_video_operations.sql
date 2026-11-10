-- Explicit owner-approved migration only. Never run automatically at startup.
CREATE TABLE beta_video_operations (
    id TEXT PRIMARY KEY,
    subject TEXT NOT NULL,
    feature TEXT NOT NULL CHECK (feature IN ('lecture_source','visual_source')),
    video_id TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    policy TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('queued','processing','done','failed')),
    claim_token TEXT,
    data TEXT NOT NULL,
    UNIQUE(subject, feature)
);
-- Use a dedicated shared database, persistent storage and restricted runtime
-- SELECT/INSERT/UPDATE grants. No ALTER/DROP/DELETE privileges for the runtime.
