# Repository inventory and audit baseline

Repository: GraduationGroup101/EduFusion-AI. Origin is the matching GitHub HTTPS repository. Default branch and inspected branch are main. Baseline is 14d0063ec6696f6f83d692abda06131ffc3abf28. Documentation branch: docs/edufusion-comprehensive-documentation. Prepared 29 October 2026.

The primary checkout had untracked .playwright-cli, .playwright-mcp and output directories; these were preserved. Documentation uses a separate managed worktree at the same commit. The initial local checkout was behind GitHub main; the audit was refreshed after fetching current main, and incoming implementation changes were merged unchanged. No repository or parent AGENTS.md instructions were found in the inspected paths.

| Directory | Responsibility and evidence |
| --- | --- |
| backend/src/routes | 13 route files including nested signup, Google and visual-note routers; 121 HTTP method/path registrations including health/ready |
| backend/src/db | Main pool, academic queries, scenarios, clocks, durable app state and cache |
| backend/src/oralExam | Local ingestion, examiner, grounding, grading, persistence, voice integration and WebSocket |
| backend/src/lectureStudy | Separate pool, ownership, queue, contracts and validation |
| backend/scripts | Main/learning migration, seed, cleanup, backups, worker and live verification utilities |
| backend/migrations | 21 SQL files creating 27 fresh SQL-owned tables |
| backend/learning-migrations | Four SQL files creating nine learning tables |
| frontend/src | React routes, contexts, hooks, service adapters, pages, reusable UI and Arabic/English dictionaries |
| frontend/public/brand | Approved transparent logo crops used in cover |
| services/lecture-study | Local Python JSONL engine and injected unit tests |
| deploy/staging-cicd | Guarded staging controller and opt-in storage/migration adapters |
| .github/workflows | CI, database maintenance and provider keep-alive workflow configuration |
| docs | API/oral/learning references, dated UI/security/operations reviews and evidence |

## Existing technical documentation

- [docs/CHATBOT_STAGING_ACTIVATION.md](../CHATBOT_STAGING_ACTIVATION.md)
- [docs/api-contracts.md](../api-contracts.md)
- [docs/lecture-study-integration.md](../lecture-study-integration.md)
- [docs/operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md](../operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md)
- [docs/operations/BACKEND_STAGING_MIGRATIONS.md](../operations/BACKEND_STAGING_MIGRATIONS.md)
- [docs/operations/CHATBOT_KNOWLEDGE_STORAGE.md](../operations/CHATBOT_KNOWLEDGE_STORAGE.md)
- [docs/operations/CHATBOT_RELIABILITY_PRE_RELEASE_REVIEW_2026-10-26.md](../operations/CHATBOT_RELIABILITY_PRE_RELEASE_REVIEW_2026-10-26.md)
- [docs/operations/CHATBOT_RELIABILITY_REMEDIATION_2026-10-26.md](../operations/CHATBOT_RELIABILITY_REMEDIATION_2026-10-26.md)
- [docs/operations/SHARED_KNOWLEDGE_GUIDE.md](../operations/SHARED_KNOWLEDGE_GUIDE.md)
- [docs/oral-exam.md](../oral-exam.md)
- [docs/reviews/admin-workspace-2026-09-27.md](../reviews/admin-workspace-2026-09-27.md)
- [docs/reviews/brand-spotlight-2026-09-27.md](../reviews/brand-spotlight-2026-09-27.md)
- [docs/reviews/branded-loading-2026-09-30.md](../reviews/branded-loading-2026-09-30.md)
- [docs/reviews/edupredict-whatif-2026-09-30.md](../reviews/edupredict-whatif-2026-09-30.md)
- [docs/reviews/final-ui-quality-2026-09-27.md](../reviews/final-ui-quality-2026-09-27.md)
- [docs/reviews/landing-motion-brief.md](../reviews/landing-motion-brief.md)
- [docs/reviews/lecture-study-validation-2026-09-26.md](../reviews/lecture-study-validation-2026-09-26.md)
- [docs/reviews/oral-exam-2026-09-28.md](../reviews/oral-exam-2026-09-28.md)
- [docs/reviews/oral-exam-conversation-2026-09-30.md](../reviews/oral-exam-conversation-2026-09-30.md)
- [docs/reviews/oral-exam-evaluation-2026-10-01.md](../reviews/oral-exam-evaluation-2026-10-01.md)
- [docs/reviews/oral-exam-reliability-2026-09-30.md](../reviews/oral-exam-reliability-2026-09-30.md)
- [docs/reviews/production-incidents-2026-09-30.md](../reviews/production-incidents-2026-09-30.md)
- [docs/reviews/repository-review-2026-09-26.md](../reviews/repository-review-2026-09-26.md)
- [docs/reviews/runtime-cors-2026-09-27.md](../reviews/runtime-cors-2026-09-27.md)
- [docs/reviews/student-login-2026-09-27.md](../reviews/student-login-2026-09-27.md)
- [docs/reviews/ui-refinement-2026-09-27.md](../reviews/ui-refinement-2026-09-27.md)
- [docs/reviews/viewport-motion-2026-09-27.md](../reviews/viewport-motion-2026-09-27.md)
- [docs/security/AUTH_SESSIONS_AND_GOOGLE.md](../security/AUTH_SESSIONS_AND_GOOGLE.md)
- [docs/security/PHASE_0_1_BASELINE.md](../security/PHASE_0_1_BASELINE.md)
- [docs/security/PHASE_0_1_IMPLEMENTATION_REPORT.md](../security/PHASE_0_1_IMPLEMENTATION_REPORT.md)
- [docs/security/PHASE_0_OPERATIONAL_GATES_REPORT.md](../security/PHASE_0_OPERATIONAL_GATES_REPORT.md)
- [docs/security/PHASE_0_REPOSITORY_GATES_FOLLOWUP.md](../security/PHASE_0_REPOSITORY_GATES_FOLLOWUP.md)
- [docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md](../security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md)
- [docs/security/POSTGRESQL_TARGET_DECISION.md](../security/POSTGRESQL_TARGET_DECISION.md)
- [docs/security/QUIZ_INDEPENDENT_PROVIDER.md](../security/QUIZ_INDEPENDENT_PROVIDER.md)
- [docs/security/QUIZ_REAL_E2E_VERIFICATION.md](../security/QUIZ_REAL_E2E_VERIFICATION.md)

Existing reports were treated as dated evidence. Specific corrections and unresolved runtime questions are listed in the discrepancy chapter.

[Documentation index](../README.md)
