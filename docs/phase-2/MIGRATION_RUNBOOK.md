# Phase 2 controlled migration and rollback runbook

## Scope and approval

Local preparation and isolated validation only. No command below authorizes production operations. No push/PR/deployment is authorized. This branch depends on unpublished Dokploy parent 458483f3ade079d982764d948c9a54b254f90086. Do not cherry-pick strict readiness without its schema manifests. The October 13 follow-up adds/tests exact Phase2 exclusions in all three Vercel configurations and rechecks known hosting triggers; see [blocker resolution](PREPUBLICATION_BLOCKERS_RESOLUTION.md). Publication still requires separate approval and a fresh trigger check.

Runtime starts node src/index.js, with no migration runner installed. Operator image backend/Dockerfile.migrations refuses to run by default. Never put migrations in npm start, Docker entrypoints, health checks or deployment hooks.

## Artifact validation (no database)

~~~sh
npm ci --prefix backend
npm --prefix backend run schema:manifest
npm run check
~~~

The manifest pins normalized-LF SHA256; it normalizes CRLF only. All 13 original main migrations and four original learning migrations are unchanged. Only the two exact historical 007/012 duplicate pairs are permitted. Unknown names, new duplicate prefixes, source/checksum changes and earlier pending migrations fail closed. New migrations require later unique filenames and reviewed manifest entries. Checksums establish integrity, not signed authenticity or proof of historic executed bytes.

## Operator provisioning — separately approved isolated staging only

Select PostgreSQL18, isolated database, private network and an exact expected database name. Securely inject an operator environment outside Git; variable names/placeholders are in deploy/env/migrations.env.example. MIGRATION_DATABASE_URL is operator-only; runtime gets its own limited DATABASE_URL and no migrator URL. Never put real URLs/passwords in command lines, CI fixtures or documentation. Use DB_SSL=true/trusted CA where required; DB_SSL=false only for the approved same-host private network. Do not disable certificate verification.

Review backend/schema/staging-role-policy.sql and execute under a selected approved PGSERVICE profile as the isolated cluster administrator, atomically:

~~~sh
psql --no-psqlrc --single-transaction --set ON_ERROR_STOP=1 --file backend/schema/staging-role-policy.sql
~~~

This creates four NOLOGIN groups, no credentials, and does not transfer existing production ownership. PUBLIC database privileges are revoked only on the selected isolated database; review other consumers first. A future operator LOGIN gets only edufusion_migrator membership with SET permitted and owner inheritance disabled. Runtime/Predict LOGIN provisioning, secrets, memberships and session privileges require separate approval and tests. Native SET ROLE evidence does not certify real login/secret wiring.

For restored/existing objects, original ownership stays unchanged. The policy file does not transfer it. Do not assume a new group can ALTER old-owner objects. The private restore rehearsal used its confined local owner with applications stopped; future target ownership transfer must be separately inventoried/reviewed, not scripted blindly.

## Read-only plan

With the approved operator environment already loaded:

~~~sh
npm --prefix backend run migrate
~~~

Bare command means a read-only transaction: no CREATE/INSERT/UPDATE. It reports database name, pending filenames, unhashed legacy names and bootstrap requirement, verifies source/ledger/checksums and PG18 major. It does not certify the full schema by itself. Adoption/apply and production readiness check the catalog contract.

## Fresh empty database

No public relations/ledger may exist. Separately approve provisioning and synthetic fixtures before application admission:

~~~sh
npm --prefix backend run migrate -- --apply --bootstrap --expected-database edufusion_staging --role edufusion_schema_owner
~~~

Replace the expected name only with the approved isolated database's exact name. Operator SET ROLE must be permitted. Bootstrap executes the pinned actual schema-only DDL; records 13 filenames as baseline_snapshot, executes 014 as executed. It does not replay incomplete prototype SQL, import academic rows, seed enrollments or reset production sequences. All schema/ledger changes are one transaction.

After bootstrap or protected legacy adoption, review and execute the policy, grants and final effective audit in ONE transaction as the isolated administrator:

~~~sh
psql --no-psqlrc --single-transaction --set ON_ERROR_STOP=1 --file backend/schema/staging-role-policy.sql --file backend/schema/staging-runtime-grants.sql --file backend/schema/staging-role-policy.sql
~~~

Do not treat GRANT-only provisioning as privilege verification. The policy rejects effective rights outside the explicit allowlist, including inherited/PUBLIC/column grants, delegation, sequences, schema access, unsafe defaults/functions and runtime database CREATE/TEMP. Existing unsafe grants stop the transaction; no automatic ACL cleanup is performed. Diagnose their origin and obtain separately reviewed remediation before retrying. The pre-existing scoped PUBLIC database revocation remains limited to this isolated database. Runtime/Predict membership in other roles is forbidden; actual LOGIN sessions must be audited separately. Runtime writes existing tool state, PIN migration columns and authorized clock columns only; Predict writes real prediction results and authorized clock columns. Neither group writes grades/activity/enrollments/source identities, scenario applications, DDL or ledger. Runtime cannot write predictions; Predict cannot read student PINs. These are service-level trust boundaries, not per-student RLS.

Empty schema readiness is not a functional student database. Use approved synthetic fixtures, never replace production with an empty academic/provider store.

## Complete legacy 13-entry database

Before later approval: fresh encrypted backup/independent copy/key custody/isolated restore; exact catalog, counts/private hashes, all eight sequence values/is_called/ownership, old 13 names/applied_at and two historical applications. Fence writers for the actual approved window; restored rehearsal has apps/jobs stopped and no provider access.

~~~sh
npm --prefix backend run migrate
npm --prefix backend run migrate -- --apply --adopt-legacy --expected-database edufusion_staging
~~~

Append --role edufusion_schema_owner only after target ownership/privileges are proven. Target must have exactly all 13 legacy names and the actual production schema contract. Empty/partial/unknown ledger, earlier pending names, drifted columns/constraints/indexes or wrong target fail closed. Bootstrap is forbidden here.

014 adds three nullable ledger fields and three validated checks only. Existing applied_at stays unchanged. Legacy rows get legacy_attested, meaning today's source/schema attestation, not independently proven historical SQL bytes. New 014 gets executed. No source academic DML or scenario repairs.

Verify 24 tables/one view/eight sequences, 23 non-ledger table counts and private hashes unchanged, all eight sequence states unchanged, two applications unchanged, old13 timestamps unchanged and 14 valid checksums. Snapshot total119517 becomes119518 solely through one ledger row; never require the changed ledger's row hash to stay identical. Record source SHA and schema evidence outside public fixtures.

## Failure, interruption and locks

The transaction advisory lock20260926 preserves the released migrator boundary. Contention fails immediately; DDL lock timeout5s, statement timeout60s and idle transaction timeout15s bound waiting. Do not raise timeouts automatically. Native SQL failure/connection termination tests proved DDL+ledger rollback. If a connection dies at COMMIT, the outcome is uncertain: inspect ledger/catalog read-only before retry. If committed/valid, retain it; if rolled back, diagnose then rerun only under approval. Pre-existing partial schemas must stop for manual review, never forged applied names/checksums, dropped objects or blind IF NOT EXISTS repair.

Transaction-control SQL and CONCURRENTLY are refused. Future nontransactional indexes need a separate reviewed operation. Existing duplicate/history order is grandfathered, not a waiver for newly inserted earlier migrations.

## Optional learning database

Separate database, disabled in the low-resource runtime profile. Optional005 adds ledger metadata; four historical SQL files remain unchanged. A future EMPTY isolated learning fixture requires explicit LECTURE_STUDY_ENABLED=true, protected LEARNING_MIGRATION_DATABASE_URL, appropriate LEARNING_DB_SSL/CA and exact selected database:

~~~sh
npm --prefix backend run migrate:learning
npm --prefix backend run migrate:learning -- --apply --bootstrap --expected-database edufusion_learning_staging
~~~

Existing unhashed ledger is BLOCKED by LEARNING_LEGACY_AUDIT_REQUIRED; no adoption flag is allowed until live-catalog/recovery audit. Existing empty ledger is refused. Do not enable processing workers just to migrate. Synthetic native tests verify fresh five-entry creation/idempotency/unhashed and empty-ledger refusal; live learning restore/permissions remain UNVERIFIED.

## Readiness / compatibility

DB_SCHEMA_PROFILE=production is required in production; compatible is only test/development and production environment validation rejects it. Readiness verifies required/unknown filenames, SHA/provenance/verified_at, exact original column types/defaults/nullability, constraint definitions/validation, index definitions/validity, view definition and sequence type/START/MINVALUE/MAXVALUE/increment/cache/cycle/OWNED BY relation and column, plus workflow columns. Ordinary last_value/is_called advancement is intentionally excluded from readiness. Sequence recovery state, non-reuse and actual role ownership remain separate restore/operator checks. All checks read metadata or SELECT LIMIT0.

New backend returns503 until 014/adoption succeeds. Schema operation must precede new backend admission. Old secured main202e095 ignores additive ledger columns/014 and retains compatible queries; its legacy migration runner must NOT run on rollback. Request IDs are UUID headers; existing JSON/statuses remain stable. Frontend403/503 preserves sessions, while401 retains existing behavior.

PR37/013 is absent/unapplied. After014, adding earlier013 is rejected. Future Phase3 review must reconcile all target ledgers, rebase against secured main and assign a later filename only if013 remains unapplied everywhere. Never rename already-applied SQL. Student lifecycle/revocation changes are not Phase2.

## Rollback

- Before COMMIT: failure restores prior schema/ledger transactionally. Inspect and diagnose; no blind write retry.
- After success: retain additive columns/checksums and all data. Roll back only application image/config to a reviewed fully secured compatible set based on main202e095, with migration-free startup and tested restricted grants. Do not revert Phase1 provider auth/privacy/registration/Save-as-Actual protections. No DROP/down migration, credential reset, ledger/history deletion or academic undo.
- Privilege rollout failure: hold admission, restore only a reviewed restricted grant policy or fix forward under approval. Never substitute production-owner credentials for runtime.
- Corruption/data loss: [approved PG18 recovery procedure](../security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md), writer fencing, preserve later target writes and verify isolated restore before authorizing a single writer. An application failure does not justify restoring a database or reconnecting an older divergent writer.

## Reproducible future Linux tests (NOT executed here)

New .github/workflows/schema-safety.yml: main/Phase2-review-branch push, PR to main or manual dispatch, Ubuntu24.04/Node24 and immutable PG18.6 **Bookworm**. It verifies Debian12/glibc2.36/UTF8/libc en_US.UTF8/current collation, source SHA, bootstrap/adoption, checksum/failure rollback, roles and a synthetic custom-format restore with English/Arabic comparisons and ordering. Native archive tools execute inside the fixture container. No production secrets, protected backup, image publishing or deployment. Separate publication approval is required. The dormant release design requires successful exact-SHA unit, container AND schema CI; it remains disabled and branch protection is unchanged.

On an approved isolated Linux Docker host, using dedicated names and an unused local port:

~~~sh
docker run --detach --name edufusion-phase2-synthetic-pg --publish 127.0.0.1:55432:5432 --env POSTGRES_DB=phase2_synthetic --env POSTGRES_USER=phase2_fixture_admin --env POSTGRES_PASSWORD=synthetic-local-only --health-cmd 'pg_isready -U phase2_fixture_admin -d phase2_synthetic' --health-interval 5s --health-timeout 5s --health-retries 12 --env POSTGRES_INITDB_ARGS='--encoding=UTF8 --locale-provider=libc --locale=en_US.UTF8' postgres:18.6-bookworm@sha256:afc7e2d441324c0388fa80c3d24f733b4194a4eb7f47dd8ee2b08eb1a24a647c
docker inspect --format '{{.State.Health.Status}}' edufusion-phase2-synthetic-pg
PG_FIXTURE_CONTAINER=edufusion-phase2-synthetic-pg PHASE2_TEST_DATABASE_URL=postgresql://phase2_fixture_admin:synthetic-local-only@127.0.0.1:55432/phase2_synthetic npm --prefix backend run test:schema
docker stop edufusion-phase2-synthetic-pg
~~~

Wait until healthy before tests. Stop/retain that fixture pending evidence review; no blanket volume/container deletion. This URL is synthetic/local only. The suite rejects remote hosts and non-phase2_synthetic names; never aim it at restored academic records. Synthetic restore uses --no-owner/--no-acl and verifies groups/grants separately; it is NOT a protected-production-snapshot or login/ownership rehearsal. The Linux OS/collation subtest is skipped only for explicitly selected native Windows fixture binaries; CI supplies PG_FIXTURE_CONTAINER so this gate must execute.

Linux18.6 libc/collation restore, Node24 containers, private networking/volume permissions, TLS/WSS/provider handoffs and CI enforcement are separate remaining gates. Windows18.4 native tests or PGlite do not certify them.
