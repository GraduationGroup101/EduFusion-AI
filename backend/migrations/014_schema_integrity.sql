-- Additive metadata only. Applied migration names/timestamps and academic rows stay intact.
ALTER TABLE edufusion_schema_migrations ADD COLUMN sha256 TEXT;
ALTER TABLE edufusion_schema_migrations ADD COLUMN provenance TEXT;
ALTER TABLE edufusion_schema_migrations ADD COLUMN verified_at TIMESTAMPTZ;
ALTER TABLE edufusion_schema_migrations ADD CONSTRAINT edufusion_migration_sha256_check CHECK (sha256 IS NULL OR sha256 ~ '^[0-9a-f]{64}$');
ALTER TABLE edufusion_schema_migrations ADD CONSTRAINT edufusion_migration_provenance_check CHECK (provenance IS NULL OR provenance IN ('executed','legacy_attested','baseline_snapshot'));
ALTER TABLE edufusion_schema_migrations ADD CONSTRAINT edufusion_migration_verification_check CHECK ((sha256 IS NULL AND provenance IS NULL AND verified_at IS NULL) OR (sha256 IS NOT NULL AND provenance IS NOT NULL AND verified_at IS NOT NULL));
