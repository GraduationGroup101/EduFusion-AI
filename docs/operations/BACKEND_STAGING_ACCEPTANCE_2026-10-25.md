# Backend canonical main: staging acceptance, 2026-10-25

> **Dated evidence — retained for audit.** Host choices, migration inventories, readiness verdicts and observations below apply to the named revision/date, not automatically to current Staging. See [current architecture](../current-architecture.md) for the OVH/API deployment decision, subsequent evidence and incomplete pilot work. Historical values are preserved.

## Accepted release

The existing guarded staging controller automatically deployed canonical
`main` commit `081cc7d9851afc9174de2302c024e616b2504a6b`, after successful
[push CI](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/40220141190).
The implementation merged through [PR #50](https://github.com/GraduationGroup101/EduFusion-AI/pull/50)
and [PR #51](https://github.com/GraduationGroup101/EduFusion-AI/pull/51).

| Evidence | Accepted value |
| --- | --- |
| Backend image | `sha256:f4ec45498207b32ead9a91a24a622df8c7ed3d10fdbdaac201eb585f93d243d9` |
| Frontend image | `sha256:d4e199ad33fa12da6485810eb6c87875a745d9dfbe047e5e5fa42f523d7c7d4c` |
| Backend and frontend source labels | Same exact main SHA above |
| Applied migration ledger | 18 files; the original 13 plus `013`, `015`, `016`, `017`, `018` |
| Controller | Existing enabled systemd timer; no manual release trigger/backport |
| Dokploy | Saved pins match healthy runtimes; native Auto Deploy remains false |

The original blocker was missing student activation/session/OAuth migrations,
missing restricted-role auth permissions, and imported BIGINT staff IDs. The
controller previously had no Backend migration stage. Migrations now run from
the exact immutable candidate, after a verified backup/isolated restore and
prior-image reader check. The runtime retains its existing database credential
and no permanent-schema or academic-write privileges.

## Recovery and data preservation

The actual release produced an encrypted PostgreSQL 18 custom archive from one
consistent exported snapshot. The saved bytes were decrypted, restored into a
temporary portless/network-isolated tmpfs database, and checked against every
source table's row count and SHA-256 fingerprint and the full schema. Auth
migrations/login tests and the previous image's readiness passed against that
copy before staging DDL. All pending migrations then committed atomically.

Recovery evidence is root-private beneath
`/var/backups/edufusion-staging-releases/backend/081cc7d9851afc9174de2302c024e616b2504a6b-*/`.
An independent encrypted copy, schema, password-free roles and manifests were
also transferred to the authorized operator's Windows profile. The separate
recovery key is protected with user-bound DPAPI. Independent key unwrapping,
AES-GCM authentication and the original archive checksum were verified; no
plaintext user records were written to the workstation.

After removing only the three identities created for acceptance testing, all
**24 original table/view fingerprints** (excluding the deliberately appended
migration ledger) matched their pre-test values using the original columns.
All **28,798 students** and the original staff account remain. Password/PIN,
role and academic rows and relationships are unchanged. The added student
activation column is an intentional schema expansion. PostgreSQL, MongoDB and
Qdrant containers/volumes were preserved. No production resource was changed.

Backend/frontend saved-image updates now use the supported Dokploy
`application.update` API with a dedicated root-private controller credential;
this release makes no direct SQL mutations to Dokploy's internal PostgreSQL.
Other application credentials, runtime settings and native deployment guards
were preserved.

## Verified workflows

Push CI passed 315 Backend tests, 201 frontend tests, 15 lecture-study tests and
57 controller tests, plus lint/build and both production dependency audits.
The Linux controller installation also passed its 57 tests.

Real staging acceptance passed **61 HTTP status checks**, with additional
cookie/ownership/privilege assertions:

- Student, admin and advisor credential login and session restoration.
- Original pre-rollout sessions exchanged once, with original expiry; replay,
  unauthenticated access, logout and revocation fail closed. Expiry edge cases
  are covered by the automated auth regression suite.
- Actual browser session exchange, removal of the old localStorage token,
  fresh form login into `/dashboard`, HttpOnly cookie isolation and logout.
- Existing role policy preserved: admin dashboard access succeeds; student and
  advisor access to administrator-only routes is denied.
- Same-origin/CSRF protection, anonymous integration denial, Secure/HttpOnly/
  SameSite cookies, and continued rejection of bearer credentials on APIs.
- EduPredict authenticated academic/prediction reads and cross-student denial;
  all original scenario storage is unchanged. Active-scenario selection code
  and its regression tests are unchanged from the previously verified fix.
- LectureScribe job/health/tools access and existing lecture chat/quiz reads;
  another student cannot access those artifacts.
- Chatbot shared/history reads and denial of student shared-corpus writes;
  Question Generator health and Oral Exam authenticated status.

No additional paid AI/provider request was made. Google OAuth/sign-up remains
unconfigured/disabled by the existing staging policy, and public PIN-only
registration remains closed. No academic insert/update permission was added to
enable registration.

## Healthy automation and intentional rejection

An earlier main release correctly rolled back when auth readiness failed. The
first adapter attempt (`2aface4c3d6525690611e78a321e1771bd96bfd6`) stopped before
staging DDL/image activation because its isolated probe's fixed ID collided
with a temporary acceptance identity. PR #51 made those IDs verified-unused;
the failed attempt and backup remain retained, with no manual retry/reset.

Successful exact-main push CI now permits ordinary automatic releases. Pending
CI returns `waiting_for_ci`. Unreviewed/modified migration SQL returns
`backend_migration_requires_review` before any database/image mutation. This
intentional safety rejection requires compatibility review, not bypassing the
migration ledger, granting runtime DDL, or enabling native Auto Deploy.

The migration receipt, acceptance receipt, previous full service specification
and immutable rollback image remain in the existing controller's private state.
Non-image service specifications and all six enabled targets remain unchanged.
See [migration operations](BACKEND_STAGING_MIGRATIONS.md) for recovery custody
and the normal developer workflow.
