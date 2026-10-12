# Phase 2 pre-publication blocker resolution — 2026-10-13

**Review publication: SAFE TO PUSH under the inspected hosting triggers, subject to separate user approval. Phase 2 staging/release acceptance: BLOCKED.** All four local findings are resolved with regression coverage; real Ubuntu CI has NOT run. No push, PR, merge, deployment, production SQL/permission/settings change, backup/key access or Phase3/6 work occurred.

## Exact scope and dependency

Follow-up to reviewed commit 9a7eda7251a0f72b4561cb674cc86999b0d7e145 on codex/phase-2-schema-safety. Its unpublished Dokploy parent 458483f3ade079d982764d948c9a54b254f90086 remains an explicit dependency. Independently checked remote secure main remains 202e095c9ceaa937899ec4bad72a060bd7113492; the Phase2 remote ref is absent. Review the complete combined diff against this main, including the parent; do not treat earlier published Dokploy commits as this dependency. The final follow-up SHA is supplied in the local handoff and external evidence manifest (no self-referential SHA in this document).

The prior PHASE_2_PREPUBLICATION_REVIEW.md and proposed candidates were reviewed before editing. Historical review/restore evidence is retained. See [original implementation](PHASE_2_IMPLEMENTATION_REPORT.md), [schema audit](SCHEMA_AUDIT.md), [Astra roadmap](../dokploy/ASTRA_ROADMAP_STATUS.md) and [operator runbook](MIGRATION_RUNBOOK.md). This task does not advance the other roadmap milestones.

## Findings resolved and before/after evidence

| Finding | Before | Corrected behavior / proof |
|---|---|---|
| HIGH: review publication | Phase2 exclusion missing in all three Vercel files | Exact false entry added at root/frontend/backend. Exact-config regression preserves both earlier exclusions, production/default behavior and routing. No wildcard/true override added. |
| HIGH: effective academic privileges | Existing GRANT UPDATE ON enrollments TO edufusion_runtime survived the policy/grants rerun | Policy throws P0001 before provisioning; the regression proves the grant is effective before the audit and remains intact after savepoint rollback of the rejected audit, then rolls back the outer disposable transaction. Effective direct/inherited/PUBLIC/table/column/schema/sequence/delegation/default ACL/function rights are allowlisted; unexpected rights fail closed. No automatic cleanup of runtime grants. |
| MEDIUM: Linux source compatibility | Default PG18.6 Trixie fixture and no archive/collation assertions | Immutable18.6 Bookworm fixture, Ubuntu24 runner, Debian12/glibc2.36/UTF8/libc/en_US.UTF8/current collation assertions and synthetic English/Arabic custom-format restore added. Workflow wiring requires actual container ID; Linux checks cannot be silently skipped in that job. Execution remains pending. |
| MEDIUM: sequence bounds/ownership | MAXVALUE100 on predictions_id_seq passed strict readiness | All eight contract entries now pin START/MIN/MAX/increment/cache/cycle/type/OWNED BY relation+column. Eight drift regressions reject structural edits, including MAXVALUE100. Normal nextval advancement passes. Counter state and role ownership stay separate recovery checks. |
| Dormant delivery gate | Exact-SHA release checker omitted schema CI | Requires ci.yml/container-validation.yml/schema-safety.yml at the same trusted repository SHA, push/dispatch origin and latest successful run. Missing/failed/wrong-SHA/foreign/PR-only/newer-failed schema runs are rejected. Release workflow remains .disabled; branch protection and auto-deployment unchanged. |

The [PostgreSQL privilege functions](https://www.postgresql.org/docs/18/functions-info.html) check effective rights including PUBLIC and inherited roles; column checks include table grants. The policy permits only current application reads/tool writes, PIN rehash columns, authorized clock columns and Predict result writes/sequence USAGE. It denies academic-source writes, historical scenario-application writes, ledger DML, Predict PIN access and sequence setval. Existing runtime memberships in other groups are rejected. Provisioning uses policy → explicit grants → policy atomically, as documented; real LOGIN memberships and existing-owner transfer still require separate target checks. Future custom functions/default grants require a reviewed allowlist decision, not broad automatic approval.

No new migration was added by this follow-up. All historical SQL, baseline SQL, main014 and optional-learning005 remain unchanged. Main014 normalized-LF SHA256 remains b6564d7add0fdb0e397b42bbec5a3521cc0e598391fd81529c5175a5f9fab02e. It still only adds ledger metadata/checks; the sequence contract change performs no ALTER SEQUENCE. Before/after schema remains 24 tables, one view, eight sequences, 49 indexes; controlled014 changes 182→185 table columns, 190→193 constraints and 13→14 ledger entries. Academic objects/records are unchanged.

Red native run against the original implementation: 33 tests, 8 passed, 24 failed, one Linux skip. That includes 17 newly exposed privilege gaps, five newly exposed sequence-definition gaps, one genuine synthetic-restore fixture issue and the parent failure; it is not 24 separate security vulnerabilities. The fixture issue was diagnosed: pg_dump includes CREATE SCHEMA public after ACL changes. The corrected restore prepares ONLY a brand-new empty synthetic target, asserts zero public relations, then removes that empty schema without CASCADE. Assertions and strict restore error handling were preserved. An initial Node22 directory test-discovery error was corrected by listing both integration files explicitly; no security test was weakened.

## Local validation

| Check | Status | Exact evidence / limit |
|---|---|---|
| npm run check | PASS | Exit0: lint; backend285 passed/0 failed/2 native-suite skips of287; frontend178 passed in22 files; production build. Mock provider/error logs are expected regression output. |
| Native PostgreSQL18.4/Node22.18 Windows | PASS with one Linux-only gate unexecuted | 42 tests:41 passed/0 failed/1 skip. Fresh schema,13-entry adoption, old/new readiness, checksums/ordering, real rollback/locks/permissions, synthetic custom archive/restore, all table hashes/counts/sequences/ledger, two synthetic historical applications, rerun/idempotency,20 privilege-rejection cases and eight sequence-drift cases. Both groups perform authorized clock updates; runtime PIN/tool writes and Predict upsert retain their contract. Cluster stopped. |
| Python lecture-study | PASS | 15 tests; no providers or real fixtures used. |
| Deployment/publication/release/CI regressions | PASS | 43 tests; three exact Vercel policies and dormant exact-SHA schema gating covered. |
| Offline Compose | PASS | All16 manifests, synthetic env only; no Docker daemon/runtime proof. Existing network/resource/state/startup invariants preserved. |
| Workflow syntax | PASS | actionlint on ci/container-validation/schema-safety. External shellcheck/pyflakes integrations unavailable; this is not execution evidence. |
| Manifest and source hygiene | PASS | Exact14-entry manifest, applied SQL/014/baseline unchanged, git diff --check; full proposed-file review/heuristic scan. No private records, credentials, dump/key/backup artifacts added. |
| Ubuntu24.04/Node24/PG18.6 Bookworm CI | BLOCKED / NOT RUN | Prepared build/test-only workflows; branch unpublished, no Docker/WSL/Linux host configured. Native18.4 is not18.6 Linux evidence. |

Full logs are retained outside Git in phase-2-blocker-fixes-2026-10-13 under the existing local evidence root. Synthetic pg_dump bytes remained in memory, --no-owner/--no-acl; groups/grants and restricted catalog reads were verified separately. This does not certify protected production-snapshot ownership, target LOGINs, locale restore or provider state.

CI image: postgres:18.6-bookworm@sha256:afc7e2d441324c0388fa80c3d24f733b4194a4eb7f47dd8ee2b08eb1a24a647c. Schema CI tests source HEAD explicitly (PR head or push SHA), records it, then runs both native suites exactly once with Docker-native archive tools. Unit/container push jobs also cover this exact Phase2 branch. On PRs, existing unit/container jobs may test the synthetic merge commit; the dormant release gate requires trusted exact-SHA push/dispatch runs rather than equating those with PR-head proof. No production secrets, protected snapshot, registry publish, hosting API or migration deployment step is present.

## Publication and accidental activation

Fresh authorized read-only Render records: frontend srv-d998dagk1i2s73dqt2jg tracks main with commit auto-deploy; backend srv-d998b91o3t8c73f1mtr0 tracks main with auto-deploy OFF. Both PR previews/generation OFF. This branch is not a deployment source. The old backend start command remains npm run migrate && npm start; no hosting setting was changed. A future release must explicitly use migration-free startup and separately authorized schema admission.

Vercel backend project prj_PsoErVahCA8VVLNCA2huChK6VzwP still reports Ready production dpl_8VkdhPX5iLbbQ68Gn7KMavxQMacy; frontend prj_aqAemybB4GB9RlGnG9JTEeeV3WWI still reports Ready production dpl_8ZtTjX27LVQNj9ToTFnjh8SAg85m. Full live SHAs/Git-root settings are UNVERIFIED by that API. All possible repository config roots now contain the exact false rule. [Vercel documented branch policy](https://vercel.com/docs/project-configuration/git-configuration) leaves unspecified branches enabled; no new true/wildcard rule was introduced. These are source policy and metadata checks, not an experimentally triggered deployment or a guarantee about unseen external hooks. Recheck records before an approved push. No other known push/PR hosting deployment or active Dokploy release workflow was found.

/api/health remains liveness; /api/ready must pass before traffic admission. New backend rejects the13-entry schema until explicit adoption014. Old secured-main readiness tolerates the additive ledger afterward. Existing live older Render backend is not an approved rollback artifact: retain Phase1 security using reviewed secure-main202e095 with migration-free startup. No business/provider/model/identity changes were introduced by this follow-up.

## Remaining acceptance gates and next action

1. Separate publication approval, then all three Linux workflows green at the exact new SHA. This needs GitHub Ubuntu runners, not a VPS. Required-check/migration-review enforcement needs separate GitHub settings approval; workflow existence alone is insufficient.
2. Protected October10 snapshot restore on an approved isolated source-compatible Linux18.6 host, comparing private hashes/counts/FKs/indexes/sequence state/ledger/collation/roles/ownership. Never send it to public CI. A VPS can host this confined rehearsal; synthetic CI cannot replace it.
3. Actual target LOGIN least privileges, owner transfer, private-network/TLS/WSS, full-stack readiness, runtime/migration image behavior and provider handoffs on isolated staging require an approved Linux host/VPS and separate provisioning/admission authorization.
4. Phase0 continuity and recovery remain open: recorded Render expiry October28; approved continuity decision byOctober21 and verification byOctober26, fresh encrypted consistent backup, independently verified copy/key custody, recurring backup and restore schedules. Existing October10 archive/key/storage were not opened or changed, and no new freshness claim is made.
5. Lecture/provider jobs/files/visual notes, optional learning DB and Mongo/Qdrant production export/restore access remain independent preservation gates. Empty synthetic stores are fixtures, not replacement production state. PR37/013 remains unmerged/unapplied and a later Phase3 integration decision.

Rollback: before COMMIT failure rolls back DDL/ledger; uncertain COMMIT requires read-only inspection before retry. After successful014, retain additive ledger metadata/data/history; roll back only to a reviewed fully secured compatible application/config with migration-free startup. Unauthorized-grant detection holds admission until explicit reviewed remediation; never substitute owner credentials. No down migration, source-data undo, legacy deletion, credential reset or automatic database restore. See [exact runbook](MIGRATION_RUNBOOK.md).

Next proposed approval: publish this exact local Phase2 branch only and execute the three build/test-only workflows. No merge, migration, production deployment or Phase3 approval is implied. Stop here for review.

## Exact follow-up files

- .github/workflows/ci.yml
- .github/workflows/container-validation.yml
- .github/workflows/dokploy-release.yml.disabled
- .github/workflows/schema-safety.yml
- backend/integration/schemaReviewGates.test.js
- backend/integration/schemaSafety.test.js
- backend/package.json
- backend/schema/production-contract.json
- backend/schema/staging-role-policy.sql
- backend/schema/staging-runtime-grants.sql
- backend/src/db/schemaContract.js
- backend/vercel.json
- deploy/scripts/check_release_ci.py
- deploy/tests/ci.compose.yaml
- deploy/tests/test_publication.py
- deploy/tests/test_release_gate.py
- deploy/tests/test_schema_ci.py
- docs/dokploy/ASTRA_ROADMAP_STATUS.md
- docs/dokploy/ENVIRONMENT_AND_CICD.md
- docs/phase-2/MIGRATION_RUNBOOK.md
- docs/phase-2/PHASE_2_IMPLEMENTATION_REPORT.md
- docs/phase-2/PREPUBLICATION_BLOCKERS_RESOLUTION.md
- docs/phase-2/blocker-resolution-results.json
- frontend/vercel.json
- vercel.json
