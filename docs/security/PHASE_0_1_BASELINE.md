# Phase 0/1 security baseline and operational handoff

> **Dated evidence — retained for audit.** Host choices, migration inventories, readiness verdicts and observations below apply to the named revision/date, not automatically to current Staging. See [current architecture](../current-architecture.md) for the OVH/API deployment decision, subsequent evidence and incomplete pilot work. Historical values are preserved.

This package implements the code safeguards in Phases 0 and 1 of the approved `EDUFUSION_REFACTOR_AND_DOKPLOY_MIGRATION_PLAN.md`. It does not implement Phase 2, identity unification, organizations, new quotas, retrieval restructuring, PDF expansion or infrastructure migration. Nothing has been deployed or merged, and no production data, infrastructure settings, DNS or environment variables have been changed. Production inspection used read-only transactions.

## Release and schema evidence

| Repository | Exact source revision before this package |
|---|---|
| GraduationGroup101/EduFusion-AI | `8475d0e4f98f52bd5f5ce71d2f1c8cf9651a15e4` |
| nezarYousef/EduPredict | `384c2f68ca5dee882a00d5cdcc2095e6459edab4` |
| GraduationGroup101/question-generator-ai | `4a78150f752a2d9f93d6892dc204326693bc18a8` |
| GraduationGroup101/LectureScribe-AI | `c27fa929fc07e268564e1f412828b7da26a29763` |
| BasemDaqarem/Final-Iug-Chat-Bot | `49f1abdbf7f28abb954ac91d7601645ee6ba865c` |

These are source baselines, not an assertion that every host is running them. The approved audit confirmed the EduPredict revision; final deployed revisions and provider workspaces must be reconfirmed before any later release. **UNVERIFIED** means evidence is missing, not that a check passed.

Versioned evidence in `baseline/`:

- `source-and-migrations.json`: source revisions, remotes and SHA-256 hashes of canonical Git migration blobs. Includes both academic and optional study-store migration files. Existing migration contents were not edited.
- `schema-2026-10-08.json`: fresh Render PostgreSQL catalog snapshot (2026-10-08 20:47 UTC), including columns/types/defaults, constraints, indexes, sequences, owner role properties, visible grants and migration names. Covers 24 public tables plus one view, 195 columns, 190 catalog constraints, 49 indexes and eight sequences. This is **not** a schema-only dump or backup; extensions, functions, all role memberships and cluster settings still need a controlled export.
- `counts-2026-10-08.json`: all table counts from one read-only statement. Contains aggregate counts, never record contents.
- `integrity-2026-10-08.json`: 21 FK orphan checks from one read-only statement; all zero. This does not prove semantic correctness of academic evidence.
- `sql-writer-locations.csv`: conservative static SQL writer/DDL location inventory across the five repositories, excluding test fixtures. Includes false positives such as documentation strings; classify it with the reviewed inventory below before granting privileges.

The schema, counts and FK captures use separate snapshots. They are audit evidence, **not** a transaction-consistent cutover manifest. Production can continue to change after capture. The live migration ledger contains the same 13 names as `backend/migrations`; it stores no content checksums. Equality of names does **not** establish that applied SQL matches current source bytes. Live BIGINT keys versus bootstrap INTEGER keys and duplicate indexes remain untouched for Phase 2 investigation.

## Confirmed findings and root causes

| Finding | Root cause | Phase 1 change |
|---|---|---|
| Hypothetical scenarios could write source activity, assessments and actual predictions | Simulation and authoritative mutation shared an apply helper and student route | Retired actual route and helper always reject; UI and browser adapter removed |
| EduPredict student/scenario endpoints were anonymously reachable | Provider trusted URL student identifiers without authenticating the gateway or actor | Per-service authentication plus student-ID binding; generic prediction endpoints require a trusted admin actor |
| Prediction GET persisted a result | Computation and `save_prediction` were inseparable in the HTTP handler | GET computes without saving; explicit POST computes and saves; same predictor and inputs |
| Private academic history could enter general university context | History forwarding treated every exchange as public | Server provenance and scope annotations; public-only suffix filtering; unknown legacy turns fail closed |
| General chatbot could use a lecture session identifier | Both flows used the same owner/session storage namespace | Reserved `lecture:` namespace rejected by general chat/history/delete routes |
| Public registration could manufacture academic enrollment | Client-selected demographics/course/student ID were sent to institutional student/enrollment insertion | Registration boundary disabled; no institutional source records created or claimed |
| Quiz/lecture provider work could bypass EduFusion authentication | Gateway ownership checks did not protect direct provider ingress | Quiz generation requires a service key; all LectureScribe `/jobs` paths require the existing gateway key |
| Advisors had institution-wide access without assignment scope | `admin` and `advisor` shared global academic route guards | Global dashboards/admin operations and cross-student academic assistant restricted to admin |

The backend lockfile also updates transitive `proxy-addr` from 2.0.7 to 2.0.8 for [GHSA-jqcg-44mw-7w3h](https://github.com/advisories/GHSA-jqcg-44mw-7w3h). Production dependency audits now report zero vulnerabilities in backend and frontend. An exploitable path in the current deployment was not established; development dependency findings are separate follow-up work.

No existing authentication lifecycle, passwords, numerical model, academic source schema or historical application effects were reset. Historical `edufusion_scenario_applications` rows remain evidence. New JSONB message metadata is additive; no old histories are rewritten or deleted by this package.

## Reviewed writer inventory

| Writer/caller | Tables or state | Boundary after this package / owner |
|---|---|---|
| `backend/src/routes/auth.js` | Authentication reads | Existing student/admin login and `/me`; public registration returns 403 without DB mutation |
| `backend/src/lib/studentPin.js` | `students.pin_hash`, `pin_format` | Existing per-account successful-login legacy upgrade only; preserve compatibility; no bulk upgrade performed |
| `backend/src/db/queries.js::registerStudentWithEnrollment` | `students`, `enrollments` | Retained for characterization fixtures/internal trusted provisioning; **no production HTTP callers**; never reconnect public signup to this helper |
| `backend/src/db/scenarioActual.js::applyActual` | Previously source tables + predictions + historical applications | Disabled helper; no query executes |
| `backend/src/db/scenarios.js`, student scenario evaluation/plan routes | `edufusion_student_scenarios` only | Authenticated student + owned enrollment; projection/evaluation cannot modify academic source |
| EduPredict `db_utils.py`, admin clock/run-demo routes | `predictions`, `academic_clocks` | Student POST saves a prediction for the actor; GET does not save; admin batch/clock boundary retains server-only `ADMIN_API_KEY` |
| `backend/src/db/clocks.js`, `routes/admin.js` | `academic_clocks`, `edufusion_clock_commands` | Existing idempotent clock operation, now admin-only; prediction regeneration remains explicit admin action |
| `backend/src/db/appStore.js`, `routes/chatbot.js`, lecture tools | `edufusion_chat_history`, `edufusion_lecture_jobs` | Owner-key isolation and existing transaction locks retained; new scopes are server-derived |
| `backend/src/db/lectureCache.js`, `lectureLibrary`, signed callback, `syncLectureJobs.js` | Lecture jobs/transcripts | Existing ownership, callback verification, cache/reconciliation retained; authenticated provider reads |
| `backend/src/lectureTools`, lecture routes | `edufusion_lecture_quizzes`, private lecture chat | Existing owned lecture entitlement and model validation retained |
| `backend/src/oralExam/store.js`, oral HTTP/realtime/evaluator | Oral sessions/turns/evaluations/leases | Existing owner, deadline, fencing/reconnect and feedback contract unchanged |
| `backend/src/lectureStudy/store.js`, `lectureStudyWorker.js`, `services/lecture-study/engine.py` | Optional `study_*` store | Existing memberships/worker leases unchanged; live activation and DB location **UNVERIFIED** |
| `backend/scripts/migrate.js`, `migrateLearning.js` | Schema/ledger | Offline migration operator only; no migration was run against production |
| `backend/scripts/seed.js`, `migratePins.js` | Students/admin/course/clock/bootstrap/auth state | Operator tools, not public runtime paths; not invoked against production |
| `cleanup.js`, `cleanupLearning.js`, maintenance workflow | Expired history/commands/optional study state | Existing retention automation; enabled state **UNVERIFIED**; none manually dispatched |
| LectureScribe `api.py` / pipeline | `jobs.json`, temp audio, outputs, callback bookkeeping | Existing gateway key now mandatory for jobs; provider operator owns persistence/recovery |
| LectureScribe `visual_notes/` | SQLite or external PG, evidence/assets | Separate existing feature/authorization unchanged; live state and recovery **UNVERIFIED** |
| Quiz API | Temporary files, generation provider | Trusted backend only; normal finally-cleanup and generation behavior preserved |
| Chatbot `auth.py`, `file_catalog.py`, uploaded files/index/session components | MongoDB, optional Qdrant/disk index, sessions/catalog/governance | Existing provider authorization preserved; new gateway has guest/public scope only; real store locations/backups **UNVERIFIED** |
| EduPredict training/import/notebook utilities | Academic bootstrap/evidence/model artifacts | Operator-only, never invoked; no retraining or import performed |

Operational ownership must be assigned to actual people, not merely repository names. App team: gateway/browser/academic access; predictor maintainer: model and prediction writes; lecture maintainer: job/transcript/visual state; chatbot maintainer: catalog/vector/session ACLs; release operator: migrations/backups/secrets. Named on-call owners and credential custody are **UNVERIFIED**.

## Provider and state-store inventory

| Component | Gateway contract | State and release requirement |
|---|---|---|
| EduPredict | `X-Service-Key`; trusted `X-EduFusion-Role` and student ID | PostgreSQL + unchanged LightGBM artifact. GET and POST share identical calculation. Admin routes retain `ADMIN_API_KEY`. New key must be provisioned on both sides before a later coordinated release |
| Quiz Generator | `X-Service-Key` on `/generate` | Temporary uploads; provider model/API credentials stay provider-side. Existing TrustedHost setting allows only localhost/127.0.0.1; actual proxy Host behavior **UNVERIFIED**, validate before release |
| LectureScribe | Existing `X-Gateway-Key`, opaque `X-Gateway-User` | `/jobs`, detail and transcript are private to trusted gateways. Existing signature callbacks unchanged. `GATEWAY_KEYS` permits overlap for rotation; jobs.json/transcript durability and visual-notes store backup **UNVERIFIED** |
| University chatbot | New `/api/chat/gateway` with `X-Service-Key` | Reuses public-only guest ACL/retrieval and stateless history; service key grants no student/admin privilege. Intentional standalone `/guest` and `/guest/stream` remain public knowledge only |
| Oral Exam / local lecture tools | Existing server-side AI provider keys | Existing Groq/OpenRouter/ElevenLabs integrations unchanged; browser never receives service/provider keys |
| Main PostgreSQL | Existing `DATABASE_URL`, `DB_SSL` | Academic records, ownership, saved jobs/transcripts/quizzes, oral state and scenario evidence. Catalog owner remains powerful; DB-level reader/prediction-writer/migrator privilege separation has **not** been applied |
| Optional learning PostgreSQL | Existing `LEARNING_DATABASE_URL` | Feature-gated study tables/queue. Main DB catalog does not prove this store is empty or disabled |

Only variable **names** are documented. New gateway variables: `EDUPREDICT_SERVICE_KEY`, `QUESTION_GENERATOR_SERVICE_KEY`, `CHATBOT_SERVICE_KEY` (distinct random secrets, at least 32 characters). Lecture gateway uses existing `LECTURESCRIBE_GATEWAY_KEY` matching one provider `GATEWAY_KEYS` entry; gateway rejects absent/short configuration with 503. Never prefix these with `VITE_`, expose them in frontend JSON or headers, or log them. HTTP requests failing provider auth become upstream errors, not logout-triggering browser 401 responses. Public provider liveness endpoints stay available.

Current `ADMIN_API_KEY` remains necessary for predictor administrative APIs. Separate credential from the student-prediction service key; do not send it to the browser. DB URLs, JWT/AI/callback keys, optional learning backup key, and provider catalog/admin credentials need independent secret custody. Actual presence/strength/rotation/custody are **UNVERIFIED**; no secret was generated, rotated or changed in production.

## Historical applications: preservation and review

The fresh count remains **two** historical scenario applications. This package removes future application capability and preserves all historical rows and affected academic records. It does not decide that either application was legitimate, undo its effects, replay evidence or delete its scenario.

Before any repair: assign an academic data owner; take a verified backup; review the stored application snapshot against authoritative evidence; record an approved decision per application; if a correction is warranted, design an explicit audited additive correction and independently test it. Historical details and student identifiers must stay in a restricted review record, never PR text/logs. This approval/review is **UNVERIFIED** and deliberately pending.

## Compatibility and intentionally changed behavior

- Existing student PIN and admin password login, JWTs, owner keys and existing academic records remain compatible. Existing legacy PIN upgrade on successful login is unchanged. No full RBAC, organizations or personal account model was introduced.
- Scenario create/evaluate/delete and learning-plan adoption continue. The old `/actual` URL consistently returns 403; there is no hidden apply helper or browser method. Historical applied indicators remain readable.
- Prediction GET uses the current cache or computes without persisting. A legacy `?force=1` GET is still read-only; explicit UI regeneration now POSTs. GET may calculate and consume provider resources when no cache exists, but it cannot save a prediction. Evaluation of a hypothetical scenario can save its projection only in the scenario table, never in actual predictions.
- Public academic signup is unavailable until a properly separated personal identity/provisioning flow exists. The notice tells users to use their existing account/contact the institution. No substitute enrollment or personal workspace was fabricated.
- Advisors keep existing non-global learning tools; institution-wide dashboard, cross-student assistant and administrator functions require admin. Advisor dashboard does not request denied global data. No assignment model exists yet.
- Old/unclassified and private history remains stored/readable by its owner, but is excluded from public-provider context. A private/unknown exchange breaks the public context chain; only the subsequent explicitly public suffix is forwarded. Lecture conversations remain accessible through owned lecture routes.
- Direct unauthenticated EduPredict, quiz generation and LectureScribe job requests now fail. Standalone lecture/quiz browsers cannot embed the service key to restore direct access; they require a trusted gateway. The university chatbot's intentional public knowledge site keeps its existing guest contract.
- Cached owned lecture workflows can continue without contacting an unavailable provider; new provider-dependent work fails closed without a configured key.

## Release dependencies and safe order (instructions only)

See `PHASE_0_1_IMPLEMENTATION_REPORT.md` for PR links and validation results. Provider source merges and production deployments are separate actions. **Do not merge or deploy this package until separately authorized.**

1. Review all five PRs as one contract change. Merge the focused provider PRs first, then the main EduFusion PR, **only if merge-triggered auto-deploys are disabled or explicitly authorized for the controlled window**. Review-branch CI must be isolated from production secrets/state. The approved repository-only Vercel exclusions suppress `codex/phase-0-1-security-foundation` in root, frontend and backend configuration. Static checks confirm only that branch is disabled; frontend rewrites and default deployment behavior for main/other branches are unchanged. [Official Vercel configuration documentation](https://vercel.com/docs/project-configuration/git-configuration) specifies that omitted branches remain enabled. Actual linked-project roots/settings and preview/production secret separation remain **UNVERIFIED**; no live cloud settings were changed.
2. Before any later deployment, prove backup/restore, assign owners, resolve the audited database retention/expiry decision, and check provider Host/network behavior. Stage the same source revisions and matching per-service keys using isolated data. Never turn on a public fallback to make a mismatched release work.
3. Use a maintenance window/disable affected tools while releasing the enforced predictor/quiz/lecture boundaries. Stage credentials on both sides, deploy providers and gateway as a coordinated package, then frontend. The chatbot's additive gateway route may be deployed first because standalone guest behavior remains compatible. Hard-gated providers are incompatible with the old gateway; do not independently deploy them while expecting uninterrupted old callers.
4. Confirm anonymous/foreign requests fail, explicit prediction POST succeeds, GET leaves prediction counts unchanged, lecture polling/callback/transcript and quiz work, chat has public-only provenance and Oral Exam regression smoke passes. Re-enable features only after all contracts pass.
5. Database reader/prediction-writer/migrator role separation requires a separate reviewed operational change: academic reads to provider reader; INSERT/UPDATE only on `predictions` for writer, with necessary sequence access; clock changes only to the admin path; DDL/import rights only to migrator/operator; main runtime retains scoped learning-state and PIN-upgrade privileges. Test grants with the actual schema before applying. Never change object ownership or revoke the shared role blindly. Existing powerful shared ownership means DB defense in depth is still pending.

Read-only Render recheck before publishing review branches: accessible EduFusion frontend/backend and EduPredict services track `main`, with PR previews disabled (`generation: off`, `pullRequestPreviewsEnabled: no`). Main backend auto-deploy is off; Render frontend and EduPredict auto-deploy on main commits. These review branches do not match their tracked branch. **Merging EduPredict/main can deploy automatically**, so the eventual source merge order must first be reconciled with deployment controls under separate authorization. Other provider workspaces and custom automations remain UNVERIFIED. Chatbot review publishing revealed an existing Vercel Preview integration: its deployment record failed with "Deployment was blocked" and its commit check links to team membership authorization. No successful deployment is recorded. Before future provider branch updates, verify/suppress that provider preview behavior under authorization; no further provider pushes were made. The approved exclusions target only the main EduFusion review branch. No Render setting was changed.

## Phase 0 continuity and recovery gates

| Gate | Evidence/status |
|---|---|
| Exact source and migration manifest | Captured; applied-file checksum equivalence **UNVERIFIED** |
| Current schema/columns/constraints/indexes/sequences/visible grants | Captured; full schema/roles/functions/extensions dump **UNVERIFIED** |
| Row counts/FK orphan checks | Captured in read-only transactions; semantic evidence/hash comparison and transaction-consistent backup manifest **UNVERIFIED** |
| Independent encrypted full PostgreSQL backup + checksum | **UNVERIFIED**; not exported through the connector, not committed to Git |
| Empty isolated restore + schema/count/FK/sequence/hash parity | **UNVERIFIED**; PGlite tests are not a production restore rehearsal |
| Managed PG retention/expiry decision | **UNVERIFIED**; approved audit reported an October 28, 2026 expiry risk; no plan/settings changed |
| Mongo/catalog/vector/lecture file/visual-notes/optional study recovery | **UNVERIFIED**; provider/workspace configuration not inferred from code |
| Independent secret custody and named operational owners | **UNVERIFIED** |
| Dokploy capacity/private ingress/DNS/certificates | **UNVERIFIED**; no Dokploy work performed |
| Review-branch auto-deploy suppression and secret separation | Approved Vercel repository exclusions statically verified in all three possible roots; main/other branches unchanged. Actual linked roots/settings and secret separation **UNVERIFIED**; no live configuration changed |

For the later authorized rehearsal: use a restricted operator workstation and environment/service-file authentication (never put database URLs/passwords in command arguments, tickets or logs). Export a native custom-format PG dump and schema-only dump, roles without passwords where permitted, extensions/versions, sequences and ledger; encrypt before moving off-host and retain keys separately. Restore only into a verified empty isolated database with all scheduled writers and external callbacks disabled. Compare schema definitions, sequences, ledger, row counts, FK integrity and privacy-preserving server-computed evidence hashes from the same backup snapshot. Run migration and feature smoke tests there. Back up Mongo/catalog/vector and lecture/visual assets separately with native tools; index rebuilds require preserved canonical source and model/index configuration. Record RPO/RTO and a successful recovery time. Never run restore/cleanup/seed against production.

**Phase 0 operational Definition of Done is not yet satisfied.** The technical inventory is reviewable, but no demonstrated full recovery/continuity decision can be claimed under the no-infrastructure-change constraint. Complete those gates under explicit later operational authorization before Phase 2 implementation or release.

## Rollback

No migration rollback or academic data repair is needed: no SQL migration was added or applied and no existing row was bulk changed. Roll back only safe presentation/adapter changes if necessary; retain the deny-all actual helper/route, closed academic registration and provider authentication. Do **not** blindly revert this whole package to the vulnerable baseline.

If a future coordinated release fails: pause affected tools; keep the enforced providers/private ingress and maintenance boundary; restore a compatible gateway/provider version containing the same security fixes; revert the frontend separately if useful. Do not restore anonymous provider access or persist-on-GET to recover availability. Retain old histories, historical scenario applications and academic evidence. New JSONB scope fields can remain when rolling back UI code. Keep a matching overlapping gateway key during a planned LectureScribe rotation so callbacks remain verifiable; never change secrets during an emergency without coordinating both endpoints.

Any future DB corruption is a separate data incident: freeze affected writers, preserve evidence and backups, review restore/correction with the academic owner. Never overwrite current academic records with an older backup merely to roll back code.
