# Exact dependency and migration graph

> **Historical readiness review at the recorded revisions.** Preserve its findings and NO-GO evidence; it does not establish today's deployment state. [Current architecture](../current-architecture.md) supersedes the old Witness/local-model requirements with the owner's hosted-API/PostgreSQL replacement decision, while explicitly retaining the incomplete/unmerged status. This update grants no launch approval.

Observed 2026-11-09. All listed PRs are open Drafts and unmerged. Base-to-head ancestry was verified locally for every listed edge. Exact metadata and SQL SHA-256 values are in the adjacent JSON manifests. No PR was merged or retargeted.

## EduFusion stack

| PR | Base branch / commit | Head branch / commit |
| --- | --- | --- |
| [#66](https://github.com/GraduationGroup101/EduFusion-AI/pull/66) | `main` / `c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1` | `codex/private-beta-foundation` / `02c32ecc88c4599db52f39b0148d3b046dcdd120` |
| [#67](https://github.com/GraduationGroup101/EduFusion-AI/pull/67) | `codex/private-beta-foundation` / `02c32ecc88c4599db52f39b0148d3b046dcdd120` | `codex/private-beta-applications` / `433741a65696002acb5eda7d5bb59d2e97e05dc8` |
| [#68](https://github.com/GraduationGroup101/EduFusion-AI/pull/68) | `codex/private-beta-applications` / `433741a65696002acb5eda7d5bb59d2e97e05dc8` | `codex/private-beta-launch-review` / `5c0001998ad6fcb7414b74fc21fca5d31e44eda3` |
| [#69](https://github.com/GraduationGroup101/EduFusion-AI/pull/69) | `codex/private-beta-launch-review` / `5c0001998ad6fcb7414b74fc21fca5d31e44eda3` | `codex/private-beta-quota-generator` / `da1230b1100fc990eac0e826390bf10618b69bee` |
| [#70](https://github.com/GraduationGroup101/EduFusion-AI/pull/70) | `codex/private-beta-quota-generator` / `da1230b1100fc990eac0e826390bf10618b69bee` | `codex/private-beta-chatbot-quota` / `8b29676b8c2ee51036507af745345323955de19c` |
| [#71](https://github.com/GraduationGroup101/EduFusion-AI/pull/71) | `codex/private-beta-chatbot-quota` / `8b29676b8c2ee51036507af745345323955de19c` | `codex/private-beta-lecture-quota` / `27007b0ed35a34e250cb1eeaa61bd79f4f10f875` |
| [#72](https://github.com/GraduationGroup101/EduFusion-AI/pull/72) | `codex/private-beta-lecture-quota` / `27007b0ed35a34e250cb1eeaa61bd79f4f10f875` | `codex/private-beta-lecture-tools` / `c08a39302b1fdc286df229922d4026d2b2db0c6e` |
| [#73](https://github.com/GraduationGroup101/EduFusion-AI/pull/73) | `codex/private-beta-lecture-tools` / `c08a39302b1fdc286df229922d4026d2b2db0c6e` | `codex/private-beta-study-integration` / `25f166631e053c3f09e4f51fe20faa73ef859a4e` |
| [#74](https://github.com/GraduationGroup101/EduFusion-AI/pull/74) | `codex/private-beta-study-integration` / `25f166631e053c3f09e4f51fe20faa73ef859a4e` | `codex/private-beta-oral-exam` / `3aa15c606d7621a2f33aa6fff7504a589eacc2af` |
| [#75](https://github.com/GraduationGroup101/EduFusion-AI/pull/75) | `codex/private-beta-oral-exam` / `3aa15c606d7621a2f33aa6fff7504a589eacc2af` | `codex/private-beta-operator-reconciliation` / `8d5e85425577034e7aa90ce84a34e6a11c71704e` |
| [#76](https://github.com/GraduationGroup101/EduFusion-AI/pull/76) | `codex/private-beta-operator-reconciliation` / `8d5e85425577034e7aa90ce84a34e6a11c71704e` | `codex/private-beta-cost-controls` / `621b0baa7203bab3db7faf10cdd2be2671c73d64` |
| [#77](https://github.com/GraduationGroup101/EduFusion-AI/pull/77) | `codex/private-beta-cost-controls` / `621b0baa7203bab3db7faf10cdd2be2671c73d64` | `codex/private-beta-client-recovery` / `ffbd429bd1ed37956f88a98791aa4857b31d502b` |
| [#78](https://github.com/GraduationGroup101/EduFusion-AI/pull/78) | `codex/private-beta-client-recovery` / `ffbd429bd1ed37956f88a98791aa4857b31d502b` | `codex/private-beta-feedback-intake` / `598cefcb15fada64c3ac659ce1fafe75d27512b3` |
| [#79](https://github.com/GraduationGroup101/EduFusion-AI/pull/79) | `codex/private-beta-feedback-intake` / `598cefcb15fada64c3ac659ce1fafe75d27512b3` | `codex/private-beta-feedback-admin` / `01c72e212ad70b779f73b78b59b9642c3aec3c9b` |

The review branch `codex/private-beta-readiness-review` starts at #79 head `01c72e212ad70b779f73b78b59b9642c3aec3c9b` and targets `codex/private-beta-feedback-admin`. Canonical main is `c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1`.

```mermaid
flowchart LR
  Main --> P66 --> P67 --> P68 --> P69 --> P70 --> P71 --> P72 --> P73 --> P74 --> P75 --> P76 --> P77 --> P78 --> P79 --> Review
  ProviderMain --> Provider65 --> Provider66
  P71 -. canonical video contract .-> Provider65
  P72 -. public transition contract .-> Provider66
  P73 -. separate database .-> Learning005
  P75 -. operator fences .-> Learning006
```

## LectureScribe provider stack

| PR | Base branch / commit | Head branch / commit |
| --- | --- | --- |
| [#65](https://github.com/GraduationGroup101/LectureScribe-AI/pull/65) | `main` / `014488c4bfaa150e69e9663e2447096715665342` | `codex/private-beta-video-admission` / `da1711d1e2ce8bed95bb9cc6108ae2d9d74b1ef8` |
| [#66](https://github.com/GraduationGroup101/LectureScribe-AI/pull/66) | `codex/private-beta-video-admission` / `da1711d1e2ce8bed95bb9cc6108ae2d9d74b1ef8` | `codex/canonical-admission-transition` / `42ac7011e1baa2645df15361765fd377d0c0a999` |

Provider main: `014488c4bfaa150e69e9663e2447096715665342`. Provider #63/#64 are unrelated open work and are not part of this proposal. #65 adds canonical operation admission/storage; #66 adds public UI and queued/running anonymous cutover rules. The newly observed UI acceptance failure needs a separate provider follow-up; no such fix is included here.

Other producer source revisions inspected through GitHub:

| Producer | Repository / branch | Observed commit |
| --- | --- | --- |
| Chatbot | GraduationGroup101/EduFusion-Chatbot, default `codex/security-review-4ec4289` | `12af18293abac62382351e2e9d6cf9faaf754cf9` |
| Question Generator | nezarYousef/question-generator-ai, main | `c3cd03b5f0898a5b6d86ab15aa4dc56bd0d829bd` |

These inspected source revisions are not attestation of deployed services, approved provider contracts or financial controls. No new cross-repository feature PR is created by this documentation review.

## Migration application order (proposal only)

The manifests list every SQL file and its SHA-256. Follow exact lexicographic filename order within each database; numerical labels alone are ambiguous (duplicate 007 and 012, and gaps are intentional baseline history). Do not renumber or mark a missing SQL file as applied. Existing applied baselines must first be verified by an authorized owner.

### Primary PostgreSQL: 33 files

| Order | SQL file | Origin / dependency |
| --- | --- | --- |
| 1 | `backend/migrations/001_core.sql` | Existing main baseline |
| 2 | `backend/migrations/002_gateway_state.sql` | Existing main baseline |
| 3 | `backend/migrations/003_clock_commands.sql` | Existing main baseline |
| 4 | `backend/migrations/004_pin_format.sql` | Existing main baseline |
| 5 | `backend/migrations/005_oral_exam.sql` | Existing main baseline |
| 6 | `backend/migrations/006_lecture_tools.sql` | Existing main baseline |
| 7 | `backend/migrations/007_oral_exam_connection.sql` | Existing main baseline |
| 8 | `backend/migrations/007_oral_exam_conversation.sql` | Existing main baseline |
| 9 | `backend/migrations/008_oral_exam_connection_attempt.sql` | Existing main baseline |
| 10 | `backend/migrations/010_scenario_applications.sql` | Existing main baseline |
| 11 | `backend/migrations/011_oral_exam_evaluation.sql` | Existing main baseline |
| 12 | `backend/migrations/012_lecture_library.sql` | Existing main baseline |
| 13 | `backend/migrations/012_oral_exam_grounding.sql` | Existing main baseline |
| 14 | `backend/migrations/013_student_active.sql` | Existing main baseline |
| 15 | `backend/migrations/015_auth_sessions.sql` | Existing main baseline |
| 16 | `backend/migrations/016_auth_identities.sql` | Existing main baseline |
| 17 | `backend/migrations/017_auth_runtime_compatibility.sql` | Existing main baseline |
| 18 | `backend/migrations/018_legacy_session_exchange.sql` | Existing main baseline |
| 19 | `backend/migrations/019_student_registration.sql` | Existing main baseline |
| 20 | `backend/migrations/020_email_verification.sql` | Existing main baseline |
| 21 | `backend/migrations/021_public_learners.sql` | Existing main baseline |
| 22 | `backend/migrations/022_beta_foundation.sql` | #66 foundation; primary entitlement authority |
| 23 | `backend/migrations/023_beta_applications.sql` | #67 applications; revokes UPDATE(id), uses lock_marker |
| 24 | `backend/migrations/024_beta_operation_results.sql` | #69 operation result recovery |
| 25 | `backend/migrations/025_beta_chatbot_receipts.sql` | #70 Chatbot receipts |
| 26 | `backend/migrations/026_beta_video_options.sql` | #71 video contracts |
| 27 | `backend/migrations/027_beta_lecture_tool_source.sql` | #72 canonical lecture tool source |
| 28 | `backend/migrations/028_beta_study_outbox.sql` | #73 primary Study outbox; Learning 005 |
| 29 | `backend/migrations/029_beta_oral_exam.sql` | #74 Oral Beta session/action/call records |
| 30 | `backend/migrations/030_beta_operator_reconciliation.sql` | #75 operator reconciliation; Learning 006 |
| 31 | `backend/migrations/031_beta_campaign_spend.sql` | #76 shared spend fund and witness protocol |
| 32 | `backend/migrations/032_beta_participant_feedback.sql` | #78 participant-only feedback and retention |
| 33 | `backend/migrations/033_beta_feedback_admin.sql` | #79 separate Admin feedback capabilities |

022 alone is not the final privilege state: 023 removes unnecessary primary-key UPDATE privileges. Preserve the complete reviewed sequence. 033 is additive and does not modify 032; both digests are pinned in the manifest.

### Separate Learning Database: 6 files

| Order | SQL file | Dependency |
| --- | --- | --- |
| 1 | `backend/learning-migrations/001_lecture_study.sql` | Main baseline |
| 2 | `backend/learning-migrations/002_retry_budget.sql` | Main baseline |
| 3 | `backend/learning-migrations/003_usage_ledger.sql` | Main baseline |
| 4 | `backend/learning-migrations/004_member_removal.sql` | Main baseline |
| 5 | `backend/learning-migrations/005_beta_study_outboxes.sql` | #73 primary 028 + canonical source contracts |
| 6 | `backend/learning-migrations/006_beta_operator_fences.sql` | #75 primary 030 + Learning 005 |

Learning 005/006 are not primary SQL migrations. 005 revokes PUBLIC without provisioning the full worker runtime login. 006 grants limited operator wrappers if the capability role already exists. Runtime column/function grants, separate credentials and owner/worker separation require their own review. No cross-database foreign key or distributed transaction is implied.

### Provider database: 1 file

- `migrations/001_beta_video_operations.sql` from provider #65, before the corresponding provider image. Owner-approved migration only; not a startup action.

## Merge and promotion strategy (unapproved)

1. Review oldest to newest. Preserve the chain and retarget each child deliberately after its parent merge. Do not bulk-merge or squash the entire stack. If a parent is squashed/rebased, recompute the next base/head and inspect its effective diff, migration digests and checks before proceeding. Revalidate canonical main drift.
2. Provider #65 then #66 has its own independent review order. EduFusion contract consumers depend on the approved provider revision, not just its URL. Merge order does not authorize runtime rollout.
3. Source merging and migration approval are separate gates. The protected staging controller currently approves only primary SQL through 021. Its allowlist rejects this stack; do not widen it or bypass it in this audit.
4. Backend readiness requires all SQL filenames bundled in its image even with Beta flags off. New code also has background references to Beta tables. Do not promote the new backend ahead of separately approved primary SQL and runtime grants. Preserve the previous serving image during approval; default-off flags alone do not make schema order optional.
5. The generic primary and Learning migration scripts apply bundled files and do not embody production approval. They are test tools here, not an approved remote command. First rehearse the complete package, roles, previous-image compatibility and rollback in disposable databases. Future staging/production actions need explicit approval outside this review.
6. Primary 028 / Learning 005 and primary 030 / Learning 006 must both exist before enabling their consumers. Provider SQL, API and workers must match. Restore or rollback of only one component must leave paid dispatch closed until reconciliation. No destructive down migration or ledger deletion is proposed.

See [ROLLOUT_AND_REMEDIATION.md](ROLLOUT_AND_REMEDIATION.md) for approval order, credential custody and restore requirements. This review executes none of those steps against staging or production.
