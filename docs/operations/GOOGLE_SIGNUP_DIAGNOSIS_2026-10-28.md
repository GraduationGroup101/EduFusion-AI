# Google signup diagnosis and restricted registration fix

> **Dated evidence — retained for audit.** Host choices, migration inventories, readiness verdicts and observations below apply to the named revision/date, not automatically to current Staging. See [current architecture](../current-architecture.md) for the OVH/API deployment decision, subsequent evidence and incomplete pilot work. Historical values are preserved.

## Observed staging evidence (2026-10-28)

The Backend was healthy at source revision
`a54d78256939afce39ec33141a3b9ba227732830`. No application deployment,
configuration change, privilege grant or academic row write was performed
for this investigation. Diagnostic OAuth start/cancellation requests created
only short-lived probe flows; only those exact probe flow rows were removed.

| Check | Result |
|---|---|
| `GET /api/ready` | 200 |
| `GET /api/auth/providers` | 200; Google and Google signup enabled |
| `GET /api/auth/registration-courses` | 200; 22 available courses |
| Anonymous `GET /api/auth/google/pending` | 404 `flow_expired`, as expected without the flow cookie |
| `POST /api/auth/google/start`, login and signup | 200; Google host, correct callback URI, state/nonce, PKCE S256, secure HttpOnly cookie |
| OAuth cancellation callback, both intents | 303 to the appropriate login/register page |
| Actual Backend error logs | Three `google_student_registration` errors with SQLSTATE `42501` |
| Database role | `edufusion_backend_runtime`; no superuser, create-role, create-database or bypass-RLS privileges |
| Registration privileges | No student/enrollment INSERT (including column privileges), no enrollment sequence USAGE |
| Non-executing INSERT plans under the runtime role | `42501` for both tables; no academic writes executed |
| OAuth/identity state | A verified pending signup; completed login flows; zero linked Google identities |
| Applied migration ledger | Through `018_legacy_session_exchange.sql` |

No Google credentials, authorization codes, cookies, profile data or user IDs
are included in this report. A fresh real-account consent/sign-in was not
performed by the investigator. Existing live flow/log evidence establishes
that Google verification had completed before the reported database failure.

## Root causes

**Sign-in:** `google_not_linked` is intentional. Login matches only the verified
Google `sub` in `auth_identities`; matching an unverified academic email would
permit account takeover. Existing users must sign in with their EduFusion
credentials and explicitly link Google on the account page. New users use
Google signup. Preserve this rule and the current proof-of-session requirement.

**Signup:** the completion route calls `registerStudentWithEnrollment()`, whose
first academic INSERT is into `students`. Migration 017 deliberately grants
auth-table/credential-column access, not academic INSERT. PostgreSQL rejects
that statement with `42501`; the later enrollment INSERT and its sequence
would also be denied. The route maps unexpected registration failures to HTTP
503 with `code: unavailable`. That mapping is verified with an isolated
permission-failure API regression; a historical browser HAR/HTTP status was
not captured. The frontend incorrectly rendered this response as a connection
failure. OAuth credentials, redirect routing and CORS were not the cause.

## Implementation and security review

Migration `019_student_registration.sql` adds one fixed, parameterized
`SECURITY DEFINER` function for a new student and initial enrollment. It uses
fully qualified relations, a `pg_catalog, pg_temp` search path, validated profile
bounds, no dynamic SQL, and no upsert. It cannot modify an existing student's
credentials, activation, grades, result or enrollment. The only result it can
create is `Registered`, with no withdrawal date. PUBLIC cannot execute it;
only the migration owner and the existing Backend runtime role can.

The helper calls it inside the existing transaction. Conditional flow
consumption and verified-subject identity linking remain in that transaction;
a collision rolls back student, enrollment and flow consumption together.
No table INSERT, academic UPDATE/DELETE, sequence, schema CREATE or DDL grant
is added. Migration 017 and all applied migration digests remain unchanged.
The frontend now distinguishes server unavailability from a transport failure
in English and Arabic, preserving signup inputs for retry.

Review focused on SQL object resolution, execute ACLs, existing-ID conflicts,
transaction rollback, identity races, unlinked matching-email login, OAuth
state/nonce/PKCE, replay protection and the closed PIN-only registration path.
Temporary-table shadowing and execute ACLs follow the
[PostgreSQL security-definer guidance](https://www.postgresql.org/docs/18/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY).
Automated regressions exercise the PostgreSQL restricted role rather than
relying on the database-owner permissions used by the original auth tests.

## Release gate and post-approval acceptance

This PR is not authorization to merge or deploy. Follow implementation,
review, testing, PR, user approval, merge, then guarded deployment.

Before the approved merge can be attempted by the timer, the operator must
review and install the exact 019 digest in the **root-owned** migration adapter
under the existing global release lock, coordinating that installation with
merge. The source allowlist entry in this PR does not update the host policy.
Keep every other installed controller/policy field and CI protection intact.
Never clear a rejected-SHA receipt, widen the allowlist, use manual Dokploy
Deploy, or grant ad-hoc academic writes to get a release through.

The existing controller must still require exact merged-SHA push CI, immutable
image provenance, encrypted backup, isolated exact-archive restore rehearsal,
data preservation, migration ledger, previous-image compatibility and health
checks. The additive function is compatible with the previous image; normal
image/spec rollback retains it and all legitimate data. Never restore an old
dump over current staging after an application failure.

After approval and guarded release, verify the receipt/SHA, healthy Backend
replica, `/api/ready`, providers, registration courses and the runtime function
EXECUTE privilege while direct academic writes remain denied. Complete signup
with an approved test Google account, verify its account/session/enrollment,
logout and sign in with the linked account. Confirm an unlinked account still
fails and an existing account can link only after credential sign-in. Coordinate
any retained test account with the owner; do not delete real user data.

## Validation before PR

Validated against `main` including the merged Visual Notes PR #54 (`e9f876e`),
without modifying its files:

- `npm run check`: lint, 373 Backend tests, 232 frontend tests, production build.
- Nine restricted-role registration regressions, including HTTP 503/retry,
  identity conflict rollback, replay denial and temporary-table shadowing.
- Guarded controller/migration suite: 57 tests, two platform-specific Windows skips.
- Lecture-study suite: 15 tests.
- Required production dependency audits: both pass the high-severity gate;
  Backend retains one pre-existing moderate `qs` advisory, frontend has none.

Google token exchange/claims are mocked in automated OAuth tests. Live checks
cover the public routes, real start/cancellation transport, restricted database
privileges and sanitized errors from actual signup attempts. A post-release
real-account signup remains an explicit acceptance step after user approval.
