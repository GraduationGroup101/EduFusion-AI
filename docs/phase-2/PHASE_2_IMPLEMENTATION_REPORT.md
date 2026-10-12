# Phase 2 local implementation and acceptance report — 2026-10-12

October 13 local follow-up: [pre-publication blocker resolution](PREPUBLICATION_BLOCKERS_RESOLUTION.md) supersedes the publication/privilege/sequence/CI gaps found after this historical report. Original evidence below is retained; it does not certify the new SHA.

**Verdict: local implementation and available native validation PASS; staging/release approval BLOCKED.** No production write, migration, secret retrieval, setting/deployment change, push or merge occurred. Read-only live metadata/aggregate queries were the only production database operations. Phase2 is not fully accepted: Linux/CI enforcement, target credential/ownership and operational gates remain open.

## Exact source and dependencies

Dedicated branch codex/phase-2-schema-safety in a separate managed worktree. Parent458483f3ade079d982764d948c9a54b254f90086 is the reviewed **unpublished** Dokploy preparation HEAD, descended from merged secure main202e095c9ceaa937899ec4bad72a060bd7113492. Phase2 publication must include/review that dependency explicitly, not imply the parent is merged or that earlier published8fbcfb4 includes later local preparation. Local final commit SHA is supplied with the final handoff and external evidence record; no remote PR is created. [Exact changed-file inventory](changed-files.json) records the full delta.

Original Astra Phases0–8, acceptance gates and ordering are retained. The user's new authorization allows LOCAL Phase2 preparation despite unresolved operational Phase0 gates; it does not waive them. Phase3 canonical identity/sessions/usage and Phase6 workspaces/memberships/subscriptions/knowledge scopes remain unimplemented. The 8GB Dokploy profile, provider branches and academic prediction model remain unchanged except explicit backend schema-readiness configuration/copying manifests.

## Reviewed evidence and reconciled historical reports

[Original plan](../dokploy/ASTRA_ORIGINAL_PLAN.md), [Phase0/1 baseline](../security/PHASE_0_1_BASELINE.md), [implementation](../security/PHASE_0_1_IMPLEMENTATION_REPORT.md), [operational gates](../security/PHASE_0_OPERATIONAL_GATES_REPORT.md), [Dokploy roadmap](../dokploy/ASTRA_ROADMAP_STATUS.md), [database evidence](../dokploy/EDUFUSION_DATABASE_EVIDENCE.md), [staging runbook](../dokploy/STAGING_RUNBOOK.md), [recovery](../dokploy/RECURRING_RECOVERY.md), [PR37 review](../dokploy/PR37_REVIEW.md), local October10/11 recovery/compatibility evidence and freshly queried actual PG18 catalog were reviewed.

Older reports describe unmerged PRs/unverified backup as of their original dates. Current verified state: Phase1 EduFusion38/Predict5/Lecture49/Chat10 are merged, main source202e095; live production compatibility remains uncertified/mixed-version, not repaired here. The October10 encrypted backup/independent copy/key custody/isolated restore succeeded. No provider export, ongoing backup freshness or production release is implied. Historical reports are retained rather than rewritten to erase their evidence timeline.

## Findings and schema comparison

See [complete 24-table audit](SCHEMA_AUDIT.md) and its exact column/key/index/view/sequence/ACL catalogs. Current PG18.6:24 tables,1 view,8 sequences,182 table columns (195 including view),190 constraints,49 indexes,13 filename ledger entries. No013/student token_version or is_active. Shared privileged owner and incomplete original SQL are HIGH findings; 12 missing FK leading indexes, caller-only invariants and mixed identity/owner representation are documented for later scoped review.

Historical SQL experimentally produces only20 tables/0 views/39 indexes, misses25 columns (including missing-table columns) and differs on43 existing column definitions. Four missing tables:admin_actions/chat_sessions/demo_enrollments/system_settings. New schema-only baseline reproduces actual production schema instead of pretending historical SQL is complete. No deployed schema or original SQL was rewritten.

Before/after ONLY in isolated databases:24 tables/1 view/8 sequences/49 indexes remain; new014 adds three nullable ledger fields and three checks (185 table columns,193 constraints) and one ledger entry. All23 non-ledger snapshot table hashes/counts, all8 sequence states, old13 names/applied_at and both historical applications remain identical. Snapshot total119517 grows to119518 solely via ledger entry014. No academic repair, source constraint tightening or numerical behavior change was attempted.

## Implemented changes

- Pinned main/optional-learning manifests; normalized-LF SHA256/source-file/order/unknown/duplicate/transaction-control checks. Baseline DDL is metadata-only, not a data fixture or dump archive.
- New main014_schema_integrity.sql and separate optional005_schema_integrity.sql add sha256/provenance/verified_at and three validity checks to their own ledger only. All applied SQL remains byte-equivalent to parent.
- Bare migration commands plan read-only. Writes require --apply and exact --expected-database; empty bootstrap/legacy adoption are explicit separate modes. PG18, preserved advisory lock, bounded locks/statements, atomic DDL+ledger and no automatic write retries.
- Legacy attestation verifies the exact full catalog and13 names; it does not invent proof of historical executed SQL. Empty/partial/unknown history and drift fail closed. Optional live learning adoption is blocked pending actual catalog/recovery audit.
- Staging-only NOLOGIN owner/migrator/runtime/Predict group policies, restricted explicit grants and real permission tests. No production roles/owners changed, no real LOGIN or credentials created.
- Typed bounded DB/port settings, sanitized validation/errors, production schema readiness and UUID request IDs/CORS exposure. Existing response bodies and HTTP semantics preserved.
- Runtime/migration images copy pinned schema files; runtime has no migration runner/startup DDL. Backend manifests explicitly select production schema checks. Operator-only env template contains placeholders only.
- Synthetic native PG18 CI workflow prepared without production secrets, real academic fixtures, image publishing or deployment. Existing backend/frontend regression fixtures opt in explicitly; application behavior is not changed to satisfy tests.

## Validation evidence

[Machine-readable results](validation-results.json); durable full logs remain outside Git in the Phase2 evidence directory listed there.

| Check | Result | Evidence / limits |
|---|---|---|
| Complete npm run check | PASS | Lint; backend285 pass/0 fail/1 skip of286; frontend178/22 files; production Vite build. The skip is native PG integration, executed separately below. |
| Native PostgreSQL18.4 suite | PASS | 8 tests incl7 subtests: fresh schema, exact legacy adoption, idempotency, checksum/source/order drift, SQL/connection rollback, advisory/DDL locks, optional-ledger refusal, real permissions and schema readiness HTTP200. |
| Encrypted October10 snapshot restore/upgrade | PASS | Binary decrypt/package SHA/strict restore/source counts+hash/FK comparison; 23 non-ledger hashes,8 sequences,13 old timestamps,2 applications unchanged; idempotent014. Apps/providers stopped. |
| Actual Predict queries/restricted role | PASS | Unmodified real student-feature/due-assessment queries and prediction upsert on synthetic native PG; model SHA unchanged. |
| Existing EduPredict tests | PASS |149 tests, including exact numerical golden fixtures/auth/foreign owner/GET-vs-POST semantics; one existing dependency deprecation warning. Wrong initial test module path corrected without code changes. |
| Existing lecture-study Python suite | PASS |15 tests. |
| Deployment-preparation tests | PASS |32 tests; private networks/startup/manifests. |
| npm production dependency audit | PASS |0 known vulnerabilities for both packages at test time; not a comprehensive security certificate. |
| actionlint / Compose / source hygiene | PASS | All enabled workflow syntax,16 offline synthetic manifests,diff whitespace,manual+heuristic full-file secret/export review; no runtime proof. External shellcheck/pyflakes not run. |
| New Ubuntu24.04/Node24/PG18.6 CI | BLOCKED | Workflow prepared, branch unpublished; no Docker/WSL or authorized Linux host. No remote run claimed. |
| Linux source-compatible collation restore | BLOCKED | Windows18.4 cannot reproduce Debian libc2.36/en_US.UTF8 source semantics. |
| GitHub required checks/migration-review enforcement | UNVERIFIED | Settings not changed; workflow existence is not required-check enforcement. |
| Real target LOGIN/secrets/ownership and secured full-stack TLS/WSS | BLOCKED | Synthetic group/SET ROLE proof only; VPS not provisioned. |

The archive was verified unchanged: edufusion-20261010T203149Z.tar.age, SHA256062d462fcb4b12c6943194e10bbed67cb1a86c506c48229bfbe4653502c45611. It remains outside repositories. Original decrypted archive was handled in memory; native protected restore files live in EFS scratch, clusters stopped and generated local passfiles removed. No academic records/backup/key were uploaded or committed. Private row hashes were compared locally, not emitted into public fixtures.

## Compatibility / PR37

Existing auth/provider headers, ownership, Oral reconnect/grading/feedback, Lecture tools, hypothetical CRUD and model artifacts/features/rounding remain unchanged. New production readiness needs014 before backend admission; default migration invocation no longer writes. This is an intentional operator-contract change requiring controlled release, not an automatic production update. Old secure main queries tolerate the expanded ledger, but rollback startup must bypass its old automatic migrator. Optional learning upgrades fail closed until audited.

PR37 remains open/unmerged (head a02fd08befa6d095182ef568f7ac9141ee68c2ce), conflicting auth.js/Auth.jsx against current main.013 is not copied or applied. Future Phase3 review must reconcile all ledgers and, if013 stays unapplied everywhere, use a new later unique filename after014. Preserve closed public registration, provider auth, no prediction seed and no Save-as-Actual. No role/workspace redesign here.

## Staging approval prerequisites (dependency order)

1. Retain/resolve Phase0 continuity: Render PG expiry2026-10-28T19:34:52.070797Z; approve a bridge decision byOct21 and verify byOct26. Snapshot is about two days old, not current RPO24h. Separately authorize fresh consistent encrypted backup, independent copy/checksum/key custody, recurring schedule/restore drill; do not use unchanged counts as proof of no intervening updates.
2. Review exact local Phase2 diff plus unpublished Dokploy dependency. Obtain separate publication approval and verify new branch preview/hosting safety before push/PR. Run same-SHA Ubuntu CI; enforce required checks and migration review via separately approved settings.
3. Run source-compatible Linux18.6 restore/collation and both runtime/operator image tests on an approved isolated host; no Windows host setup was attempted. Do not upload academic archives into CI.
4. Separately approve target provisioning; prove least-privilege LOGIN/owner/secret wiring and full schema-readiness through actual runtime role. Existing-owner transfer is not covered by group scripts.
5. Review migration plan/evidence/backup/timeouts, explicitly authorize empty synthetic bootstrap or protected-restored adoption, then deploy only restricted synthetic staging under its own approval. Run existing five-tool contracts/TLS/WSS and provider-auth handoffs.
6. Resolve optional/provider state exports (Lecture files/jobs/transcripts/visual DB, learning DB, Mongo/Qdrant aliases/vector/model profiles). Main PostgreSQL backup is not all-store recovery. No fresh empty store may replace existing provider state.

Phase2 Definition of Done is not met until Linux/required CI/migration-review/target acceptance gates pass. Phase3 does not start under this authorization.

## Safe rollback and next action

[Exact operator/rollback procedure](MIGRATION_RUNBOOK.md). Keep additive schema/ledger and data; roll back only to a reviewed fully secured compatible app/config with migration-free startup. No drops/down migrations/academic undo/credential reset. On uncertain COMMIT inspect read-only before retry. Restore only for writer-fenced disaster recovery, never a normal app failure.

Next action: review local code/catalog/manifest and the unpublished dependency, then separately authorize safe publication/CI and restricted staging provisioning/migration execution. Production deployment/continuity decisions require their own approval. No such operation is performed here.
