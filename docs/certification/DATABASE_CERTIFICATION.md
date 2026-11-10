# Private Beta database package and credential certification

Review-only, stacked on Draft #82 at 3dd711bf91b318b707d410d4cb867a589c5d8793.
Provider Draft #67 is pinned at 6147630ba68fbce62e32d0ff900246b6585d20cc.
The original readiness report, historical failures, S-01/S-02 and provider S-05
are unchanged. The five-person pilot remains **NO-GO**. This certifies bounded
synthetic database contracts, not staging/production credentials or deployment.

## Evidence and trust boundaries

[MIGRATIONS.md](MIGRATIONS.md) lists every original filename, source and digest.
The machine manifest is backend/certification/migration-manifest.json. No SQL
migration is changed or added. No Learning/provider repository code changes.

The dedicated CI job runs against a fresh disposable PostgreSQL 18 service.
The local harness requires an explicit disposable acknowledgement, numeric port,
synthetic password, loopback host, PostgreSQL major 18 and a fresh capability-role
namespace. It ignores DATABASE_URL and never imports the application's .env.
It creates random dbcert_ databases, a separate unprivileged owner login per database and
separate synthetic LOGINs; it cleans only its recorded databases and roles.
The cluster superuser bootstraps databases/credentials and performs only
explicit revocation fixtures. Migration SQL runs as the non-superuser database
owner. All runtime/capability tests use actual separate TCP login sessions,
never an owner session with SET ROLE standing in for a restricted credential.

Capability roles are NOLOGIN, without SUPERUSER, CREATEDB, CREATEROLE,
REPLICATION or BYPASSRLS. Login membership has INHERIT TRUE, SET FALSE. PUBLIC
has no database CONNECT/TEMP/CREATE and no public-schema CREATE. Each login
gets CONNECT to only its intended database. No runtime owns an object or is a
member of the migration owner, another operational capability or an Admin role.
The operator's primary and Learning logins are separate even though the same
capability-role name is used in each database.

profiles.js is a **proposed disposable-only** grant profile, not operational
approval or an automatically applied provisioning script. Primary Beta grants
come from the original migrations. The profile adds legacy runtime permissions
and the Learning/provider permissions not supplied by their migrations. These
trusted service credentials are not per-participant credentials; SQL ownership
checks in application code remain necessary. The suite does not claim tenant
row isolation from a compromised shared service credential.

## Least-privilege role matrix

| Database / capability | Allowed boundary | Denied boundary |
|---|---|---|
| Primary / backend runtime, including participant feedback | Migration-defined Beta reads/inserts and bounded update columns; 8 Beta functions, including participant feedback API; proposed legacy material/auth SQL | No direct feedback answers/consents/approvals, Admin triage, operator/spend administration, identity/base quota changes, Beta sequences, academic writes or DDL |
| Primary / Beta operator and financial reconciliation | 2 operator and 7 spend capability functions, each still checking the authenticated Admin | No direct tables/sequences, feedback APIs, monitor capability, owner or runtime membership |
| Primary / monitor | Operator scan, authority and spend monitor functions | No raw ledger/credential/feedback data or reconciliation mutations |
| Primary / participant feedback | Existing backend runtime's beta_feedback_api only | No separate participant database login, direct answer table, privileged helpers or maintenance |
| Primary / feedback retention maintenance | beta_feedback_retain and beta_feedback_admin_retain, including dry-run | No participant/Admin API or direct data/evidence access |
| Primary / feedback analyst | beta_feedback_analytics_api only | No raw tables, manual/text review, participant API or maintenance |
| Primary / feedback manual reviewer | beta_feedback_triage_api only | No raw tables, analytics, participant API or maintenance; SQL purpose/grant/consent gates still apply |
| Learning / Study runtime and worker, separate logins | Legacy Study CRUD; Beta SELECT/INSERT; UPDATE only job state/fence counters, publication acknowledgment and heartbeat; SELECT operator tombstones/authority | No Beta DELETE, source/manifest identity UPDATE, tombstone mutation, operator functions, sequences or DDL |
| Learning / operator | Study read, fence and acknowledgment functions only | No direct Study data, producer identity mutation or runtime membership |
| Provider / API and worker, separate logins | SELECT/INSERT operations and UPDATE(status,claim_token,data) | No identity/subject/video/policy/hash UPDATE, DELETE/TRUNCATE, sequences, DDL or cross-database access |

Primary runtime has only auth_identities_id_seq USAGE/SELECT; all other direct
sequence access is denied. The function/table/column expectations are hand-written
in capabilities.js and checked exhaustively against the live Beta catalogs.
The test log records checked column/function counts per capability. Explicit SQL
denials require SQLSTATE 42501. They cover cross-role SET ROLE, own-capability
SET ROLE, schema/table/temp creation, owner escalation, CREATE DATABASE/ROLE,
ALTER SYSTEM, server-file reads, academic sequences and protected evidence.

Study API/worker and provider API/worker currently use the same respective
producer data contract. These profiles do not claim stronger API/worker SQL
separation than the current code supports. Primary financial/reconciliation
capabilities currently share the Beta operator role; they are not independently
delegatable financial-only permissions. A narrower split needs a separate review.

## Compatibility and failure results

| Scenario | Result / acceptance meaning |
|---|---|
| Primary empty baseline through 034, Learning through 006, provider 001 | PASS under a non-superuser migration owner; repeat runner replay retains rows |
| Primary upgrades from 021/023/027/031/032/033 | PASS: legacy material, auth rows, quota counters, operation keys/events, v1 answers/receipts survive |
| Learning upgrades from 001/004 | PASS: completed lecture material/results survive; 003 backfills existing usage exactly once |
| 033 -> 034 with prior release, audit and deletion receipt | PASS: evidence retained; aggregate release starts held |
| Failure injected after executing 034 in a pending upgrade | PASS: whole transaction rolls back; no partial consent tables/history; retry succeeds |
| Re-executing raw non-idempotent SQL | Expected failure, without erasing existing feedback; use the transactional ledger-aware runner |
| Manifest drift / changed controller | PASS: certification refuses before replay; all historical SQL and 021 allowlist stay pinned |
| Missing roles before install, then creating them later | FAIL operational readiness: conditional GRANTs were skipped; filename-only replay does not repair them |
| New source with missing migration history | PASS: current readiness rejects MIGRATIONS_PENDING |
| New source with complete filenames but missing Beta grant | FAIL readiness coverage: application's readiness still succeeds; the certification ACL gate rejects it |
| Learning 004 used with newer code | FAIL readiness coverage: existing Study status only checks the ledger exists; missing outbox/fence tables fail actual SQL |
| Provider database without canonical 001 | PASS fail-closed database access: missing operation table fails; no automatic SQL install |
| Wrong database credential | PASS: CONNECT denied; no cross-database fallback |
| Revoking capability membership | PASS for existing inherited sessions; SET ROLE is disabled in the proposed login profile |
| Mixed capability membership or runtime as object owner | PASS: proposal gate rejects unsafe identity even if SQL would otherwise run |
| Broad/default privilege pollution | FAIL install posture outside hardened feedback roles; gate detects excess access. Do not certify/enable such a database |
| Old/new application container images | NOT TESTED: immutable built image digests/runtimes were not supplied. Exact old readiness source and live legacy SQL are tested as described below |

The old-source probe is an unchanged fixture from canonical main
c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1. Its required migration inventory is
also pinned. The VM supplies its original fs inventory and a real restricted
SQL connection, without rewriting the source. It passes before/after additive
upgrades; saved chat/transcript/quiz reads pass with Beta gates closed. The new
source probe executes current readiness against the same connection. These are
source/SQL ABI tests, **not full old/new image or all-endpoint certification**.
Existing backend/frontend/browser regressions provide separate mocked coverage.
Immutable-image promotion and running every legacy endpoint under actual
operational grants remain external certification blockers.

Missing roles is tested on a fresh cluster namespace, not by deleting shared
roles or data. Replaying names only also cannot verify historical SQL content;
the certification manifest provides that check, while the deployed generic
migration runner remains name-only. The protected controller independently
enforces its existing digest allowlist and continues to reject 022-034.

The deliberately polluted install grants broad owner defaults before replay.
032-034 still deny runtime/maintenance/analytics/reviewer direct answer/consent
access. Analyst/reviewer defaults are explicitly cleaned by 033. Other Beta
tables and helpers retain excess permissions under that invalid posture.
Feedback RLS remains an additional boundary even where a table privilege is
excessive; a catalog grant does not demonstrate that protected answer rows leaked.
Do not treat this as pollution-tolerant certification. Reject first, inventory
the actual ACLs/defaults/memberships, and separately review corrective grants.

## Consent, retention and rollback

034 starts with zero approvals and zero participant decisions, a blocking
processing hold, and no campaign activation. Existing v1 answers remain
submission-only. Capability grants and installing schema do not provide consent.
The proposed v2 notice is not legally approved. Source expiry/withdrawal,
purpose eligibility, immutable evidence and aggregate holds remain governed by
S-02; 90-day answers and 180-day receipts are unchanged. Restricted maintenance
and consent tests run in the full existing PostgreSQL regression job too.

The safe pre-launch code rollback is to close gates and retain additive schema,
ledgers, counters, consent evidence, audit and deletion receipts. Do not down-
migrate 034 to restore 033 processing behavior. An old image may pass legacy
readiness yet lack a Beta admission barrier; it is not a permissible producer
rollback after any future enrollment. Drain/fence all producers and retain an
enforcement-capable image. No deletion/reset script is provided.

## Preserved CI failure and deterministic correction

Initial run [42826765747](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/42826765747)
at f2a6245b40ca7fd595f004e9757892429ab99e9a passed certification/verify/browser,
but the existing real-PostgreSQL monitor test could not find its alert on the
first 100-row page (betaOperator.test.js:399, undefined alert.id). The API and
migration 030 intentionally paginate by UUID with next_cursor. Accumulated
fixture alerts plus random UUID ordering made that assumption intermittent.
The test now appends 101 deterministic lower-ID alerts, puts its owned alert
beyond the first page and follows the real API continuation with cursor-progress
assertions. Durability, deduplication, acknowledgment, unresolved-condition and
no-external-traffic assertions remain. No production monitor or migration changes.
The failed run is retained as evidence; the final full CI run must be green.

## Execution and remaining blockers

Dedicated job: database-certification. Explicit invocation requires the synthetic
DBCERT_DISPOSABLE, DBCERT_TEST_PG_PORT and DBCERT_TEST_PG_PASSWORD variables,
then node --test backend/certification/postgres.cert.js. It is intentionally not
auto-discovered by ordinary backend tests; missing opt-in is a hard error, not
a skipped suite. Package/guard/controller tests run in normal backend CI.

Final commit, run URL and exact counts are recorded in the Draft PR. Local Python
controller tests retain two Windows platform skips; Linux CI runs those tests.
Only synthetic identities/passwords, mocked providers and disposable data are
used. No staging/production database, remote migration, email, feedback
processing, billing action or paid AI call is involved.

Remaining P0 work/approvals:

1. Review the proposed operational grants against actual immutable old/new image
   digests and complete legacy endpoint SQL. No real credentials are certified.
2. Independently review a startup/readiness gate for Beta ACLs and the complete
   three-database dependency tuple; current deployed health checks are insufficient.
3. Rehearse real restricted credential provisioning/revocation, secret custody,
   TLS, ownership and default-privilege cleanup in a separately approved environment.
4. Review the separate protected controller package for 022-034 and each Learning/
   provider migration process. This PR cannot install that approval.
5. Satisfy existing consent/legal, retention/maintenance/deletion replay, restore,
   audit-anchor and financial launch blockers in their own reviewed slices.
   No Independent Witness implementation, pricing or billing work is included.

[UNAPPROVED_RUNBOOK.md](UNAPPROVED_RUNBOOK.md) is a future approval package only.
All default-off flags, the unconditional financial activation hold and overall
NO-GO remain. Stop for review; no rollout is authorized by passing these tests.

## Exact changed-file inventory (14 files)

- .github/workflows/ci.yml
- backend/certification/capabilities.js
- backend/certification/disposable.js
- backend/certification/fixtures/legacy/readiness.js
- backend/certification/fixtures/provider/001_beta_video_operations.sql
- backend/certification/migration-manifest.json
- backend/certification/package.js
- backend/certification/postgres.cert.js
- backend/certification/profiles.js
- backend/test/databaseCertificationManifest.test.js
- backend/test/betaOperator.test.js
- docs/certification/DATABASE_CERTIFICATION.md
- docs/certification/MIGRATIONS.md
- docs/certification/UNAPPROVED_RUNBOOK.md
