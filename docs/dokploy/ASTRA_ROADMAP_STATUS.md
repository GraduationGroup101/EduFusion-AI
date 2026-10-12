# Astra roadmap preservation — 2026-10-12

**Latest authorization:** local Phase2 schema safety is now explicitly authorized. Historical infrastructure-only statements below describe earlier tasks. The original roadmap/dependencies remain intact; [Phase2 report](../phase-2/PHASE_2_IMPLEMENTATION_REPORT.md) governs new local preparation, not production execution.

This is an early infrastructure-preparation subset of **Phase 4**, authorized to prepare staging ahead of the October 28 database expiry. It does not supersede the approved roadmap. The authoritative original contains Phases **0–8**, not only 0–6; all are retained below. Original: the accompanying ASTRA_ORIGINAL_PLAN.md (content preserved; terminal blank lines normalized) (including the October 9 same-VPS PostgreSQL decision).

| Original phase | Status | Dependencies / acceptance gates preserved |
|---|---|---|
| 0 Evidence and continuity | Ongoing / blocked operationally | Main PostgreSQL snapshot and independent encrypted restore verified; provider state, recurring recovery, expiry decision and target Linux restore remain open. |
| 1 Academic/service boundaries | Merged implementation; production mixed-version / blocked | No Save as Actual, no academic enrollment fabrication, authenticated scoped providers, public-history filtering. Live matching configuration and protected ingress still required. |
| 2 Production-schema and delivery safety | **Authorized local implementation / staging approval blocked** | Actual schema/checksums/explicit operations and native restored-schema tests prepared. Linux18.6, CI enforcement, target ownership/login and operational prerequisites remain open. |
| 3 Canonical identity and usage controls | Future / not implemented | Verified students.user_id mapping, legacy ownership compatibility, revocation, code-defined permissions and durable usage reservations. |
| 4 Packaging and observability | **Early preparation ready for review; execution blocked** | Docker/Compose, private networks, state volumes, independent CI builds, restricted synthetic staging plan. Full completion requires Linux builds, all enabled features through TLS/WSS, state recovery and alerts. |
| 5 Rehearsal and infrastructure migration | Future / not authorized | All-store recovery, writer fencing, measured RTO, single target writer set, separate traffic switch approval. |
| 6 Workspaces and shared retrieval | Future / not implemented | Personal/Organization membership and course scope, shared retrieval adapters, no cross-scope leaks. |
| 7 Study documents / targeted cleanup | Future / not implemented | Existing renderer portability is prepared here; new PDF product features, canonical artifact ownership and quotas remain Phase 7. |
| 8 Retirement / measured scale | Future / not implemented | Consumer-free retirement after observation and rollback retention. |

## Explicit intersections and contradictions resolved before implementation

- Original dependency order is unchanged. Phase 4 packaging can be prepared early; it cannot certify Phase 2/3 or authorize Phase 5. An expiry bridge remains a separate approval decision.
- Removing migration execution from **new container startup** overlaps Phase 2 delivery discipline and is explicitly requested now. Existing applied migrations, runners, production startup settings and database schema remain untouched.
- Installing Chromium and exposing existing state paths makes existing features portable; it does not implement Phase 7 study-document expansion. Browser/CDN failures are not waived.
- Preserve MongoDB/Qdrant and current retrieval modes. Do not replace them with a new unified engine, empty database or re-embedding job.
- Dedicated VPS PostgreSQL 18 is the selected eventual primary. A temporary Render extension, if approved, is continuity insurance rather than reversal of that decision.
- Single replicas preserve current process-local Oral Exam, lecture registry and admission behavior. No unsafe start-first overlap for these services. Future shared admission and durable queues remain Phase 3/4 work.

## Future compatibility without redesign

Networks and volumes are environment-scoped, not student/tenant-scoped. Future app_users, workspace IDs, memberships, subscriptions, quotas and organization knowledge policies are additive application/schema work on the same private stores. No infrastructure identity or volume naming encodes current student IDs. Independent immutable images and explicitly authorized migration jobs permit old/new compatible releases. Do not introduce per-organization containers or databases now.

Execution order remains: finish evidence/continuity and live security boundaries → Phase 2 schema/delivery gates → Phase 3 identity/usage → complete Phase 4 staging → Phase 5 approved migration → Phase 6 workspaces/retrieval → Phase 7 documents → Phase 8 retirement. The current early subset is preparation, not a reordered milestone.

October 12 review adds a deployment-only Lecture schema-initialization opt-out, preserving legacy unset behavior. This enforces the requested no-DDL-on-container-start policy; it introduces no new schema or Phase 2 migration. Current evidence and unresolved gates: PUBLICATION_REVIEW.md.

October 12 controlled publication: only EduFusion, Predict and Quiz branches were published at the approved SHAs. EduFusion/Predict remote Linux CI passed; Quiz read access is blocked. Lecture/Chat remain unpublished; operational Phase 0 and complete staging remain blocked. Later local-only coverage was not pushed. Current evidence: LINUX_CI_PUBLICATION_REPORT.md.

Oct12 pre-VPS continuation: user-selected 4vCPU/8GB/75GB restricted synthetic profile is prepared locally (10 independent units, capped at5632MiB, no VPS builds). This changes packaging assumptions, not milestone order. Main/Predict published CI evidence remains green only at their earlier SHAs; Quiz access, provider Linux sandbox tests, exports/recurring recovery and expiry continuity still block acceptance. PR37 is reviewed but unmerged/unapplied; no Phase2/3 work occurred. Current report: PRE_VPS_READINESS.md.


2026-10-12 remaining-provider follow-up: user selected tests-only and declined Windows WSL/Docker setup. Both provider branches remain unpublished. Focused reproducible browser/store checks and current publication/recovery blockers are in [REMAINING_LINUX_GATES.md](REMAINING_LINUX_GATES.md). The user reports Quiz Linux CI passed; no new independent Quiz verification or later local-HEAD certification is implied. No roadmap phase was advanced by test preparation.


2026-10-12 Phase2 continuation: dedicated codex/phase-2-schema-safety from unpublished Dokploy parent458483f3ade079d982764d948c9a54b254f90086. Main014 and separate-learning005 affect ledger metadata only; old SQL/source records remain intact. Native PG18.4/protected restore tests pass; Linux18.6/CI enforcement and target ownership/login gates are open. Phase0 continuity/provider recovery is not waived. No Phase3/6 work, push, merge or deployment; original Phases0–8 and dependency order preserved.


2026-10-13 Phase2 local blocker resolution: exact branch preview exclusions, effective privilege rejection, full sequence-definition checks and source-compatible synthetic Linux CI are prepared and native regressions pass. See [evidence and remaining gates](../phase-2/PREPUBLICATION_BLOCKERS_RESOLUTION.md). Linux CI at the new SHA, protected snapshot Linux restore, real target LOGIN/ownership and Phase0 operational gates remain open. No publication, deployment, production SQL or Phase3/6 work occurred; milestone order is unchanged.
