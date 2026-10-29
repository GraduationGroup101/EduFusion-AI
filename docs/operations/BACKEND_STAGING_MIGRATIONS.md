# Backend staging migrations and automatic releases

The canonical source is `GraduationGroup101/EduFusion-AI:main`. Use the existing
guarded controller and timer. Native Dokploy Auto Deploy stays disabled. This
adapter addresses the authentication rollout from the protected academic
schema; it does not recreate PostgreSQL, MongoDB, Qdrant or any application.

## Developer workflow

Submit a PR, wait for CI, and merge it. Successful push-event `ci.yml` for that
exact main SHA permits automatic image build, migration verification and
promotion. Code-only merges whose migration set is unchanged need no operator
action. `/api/ready` checks the ledger and actual auth schema/permissions.

`waiting_for_ci` is normal while CI is pending or unsuccessful. An unreviewed
or modified migration returns `backend_migration_requires_review` **before**
any staging DDL or image update. This is an intentional unsafe-release rejection,
not evidence that automatic deployment is broken. Database migrations change
the trust boundary: review compatibility/data-preservation tests and the
root-owned adapter's approved digests together. Application PRs cannot silently
change that installed approval policy. Failed attempted SHAs remain retained;
fix the issue through a new PR rather than clearing failure evidence.

## Scope and credentials

The installed `backend_migrations.py` accepts only the existing Backend service,
the canonical repository/main, `staging-postgres-c92ua0-postgres-1`, and
`edufusion_academic_protected`. It never opens Dokploy's internal PostgreSQL.
The owner password is read privately from the application PostgreSQL secret,
passed through process environment/stdin, and never supplied to application
code, command-line arguments, builds, logs or CI. Runtime credentials and the
full application service specification remain unchanged.

The missing `013`, `015` and `016` migrations are applied, not bypassed. `017`
adds BIGINT compatibility and narrow auth privileges; `018` adds a one-time old
session exchange with the original expiry and a fixed cutover. Existing
accounts, password/PIN hashes, roles, sessions and academic relationships are
compared before/after migration. Auth sessions, OAuth and shared rate-limit
storage get the operations used by the application; academic source records
remain protected. Google sign-up is enabled only by separately approved
configuration. See the [restricted registration diagnosis](GOOGLE_SIGNUP_DIAGNOSIS_2026-10-28.md)
for migration 019, its execute-only capability and the coordinated approval gate.

## Verified backup and recovery contract

Before pending approved migrations, the adapter exports a read-only snapshot,
captures every table's columns/count/digest and schema, and takes a PostgreSQL 18
custom-format dump using that same snapshot. The dump keeps owners, grants,
constraints, sequences and all migration history. A password-free roles export
and database owner/ACL/locale metadata accompany the archive.

Root-private backups are under
`/var/backups/edufusion-staging-releases/backend/<commit>-<unique timestamp>/`:

- `academic.dump.aesgcm`: nonce followed by the authenticated encrypted archive.
- `source-manifest.json`: source SHA, data/schema metadata and archive digests.
- `schema.sql`, `roles-no-passwords.sql`: recovery metadata, without role passwords.
- `restore-verified.json`: actual restore, migration, auth and prior-image proof.

The 32-byte AES-GCM key is kept separately at
`/etc/edufusion-staging-cicd/backend-backup.key`, root-only. The exact source SHA
is the associated authenticated data. Recovery decrypts the saved bytes,
checks `archive_sha256`, then uses PostgreSQL 18 `pg_restore --exit-on-error
--single-transaction` into an explicitly empty isolated database. Restore all
referenced owner/grantee roles and database ACL/settings from the retained
manifest. Compare schema, rows/digests, constraints and sequences before using
a recovered database. The normal release path actually rehearses this process
on a temporary, portless, network-isolated tmpfs database and checks the previous
application reader. No live storage volume is mounted into it.

This protects recovery from application/migration failure on the existing host.
Independent off-host disaster recovery custody remains a separate operational
requirement; never publish plaintext archives, decryption keys or user records.
See the [PostgreSQL recovery runbook](../security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md)
for independent storage and recovery-key custody.

Never automatically restore an old dump over staging after an application
failure: doing so could discard legitimate newer writes. These migrations are
transactional expansions and preserve the previous image's reader. Failed DDL
rolls back; failed image activation uses the controller's existing image/spec
rollback with the expanded schema. Retain the backups and failed attempts.

## Receipts and acceptance

Inspect `/var/lib/edufusion-staging-cicd/attempts/backend/<commit>/migrations.json`
and `receipt.json`, followed by `backend-accepted.json`. A successful release
requires exact SHA/image provenance, successful main push CI, migration history,
three healthy readiness samples, public HTTPS/auth smoke, preserved non-image
specification, and matching saved Dokploy pin. The accepted SHA is re-audited
without rebuilding on subsequent timer ticks. No database migration grants DDL
to the runtime role or changes native Auto Deploy.
