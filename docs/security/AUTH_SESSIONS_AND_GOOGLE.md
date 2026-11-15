# Sessions and Google sign-in

> **Current policy context — 15 November 2026:** This describes implemented sessions and generic signup capabilities. The controlled pilot uses Admin approvals and separately authorized Google account setup, not unrestricted signup. See [current architecture](../current-architecture.md#identity-registration-and-admin-approval) and [account onboarding](../operations/EARLY_ACCESS_ACCOUNT_ONBOARDING.md). Runtime flags/readiness must be verified on the accepted release; older rollout observations are dated.

## Why this changed

Before this change, sign-in issued a 24-hour HS256 JWT that the browser kept in `localStorage`. That design had four problems:

- Any XSS could read the token.
- Logout did nothing on the server, so a copied token stayed valid until it expired.
- The login endpoint revealed whether an account existed, both through its "deactivated" message and through response timing.
- Rate limits lived in process memory, so each backend instance kept its own counts.

New students also had no way to create an account, because public PIN registration was closed in Phase 1. It was closed because the endpoint created institutional student records from unverified input.

## Sessions

- **Cookie:** sign-in sets an httpOnly cookie that holds 32 random bytes. The cookie is `SameSite=Lax`, scoped to `Path=/`, and `Secure` in production, where it is named `__Host-ef_session`. Page scripts cannot read it.
- **Storage:** `auth_sessions` (migration `015`) stores only the SHA-256 hash of each token, so a copy of the table cannot be replayed.
- **Per-request checks:** every request re-checks two things.
  - The session must not be revoked and must be within its deadlines. It ends after 12 idle hours, or 7 idle days with "remember me", and always 30 days after sign-in.
  - The account must be active.
- **What ends a session:**
  - Logout, which ends this session immediately.
  - Logout-all, or signing out one device from the account page.
  - Changing the PIN or password, which ends every other session.
  - Deactivating the account.
- **Session fixation:** signing in revokes whatever session the request already carried.
- **CSRF:** a cookie-authenticated write must send `X-Requested-With`, and its `Origin`, when present, must be our own origin or a configured one.
  - A cross-site page cannot add that header without a preflight, and CORS never allows credentials.
  - Endpoints that run before a session exists (the Google start and sign-up completion) require the header explicitly.
- **WebSocket:** the Oral Exam WebSocket is authenticated from the same cookie when the connection is upgraded, after an `Origin` check. Tokens are no longer sent in messages.
- **Rate limits:** login, credential changes and Google sign-up are rate-limited through PostgreSQL (`auth_rate_limits`), so every instance shares one count. Only failed attempts are counted, per IP and per account. If the counter store is unavailable, requests are let through and the error is logged; the credential checks still apply.
- **Account enumeration:** an unknown student ID still runs a bcrypt comparison, so its timing matches a real account. A disabled account is revealed only after the correct secret is entered.

**Deployment requirement:** cookies are first-party only, so the frontend and `/api` must be served from one origin. The Vite dev proxy does this locally, and the Dokploy nginx/Traefik setup does it in production. A frontend on another site (for example `*.vercel.app` calling `*.onrender.com`) cannot sign in.

## Google

The flow is the server-side Authorization Code flow with PKCE (S256), `state` and `nonce`, using the official `google-auth-library` to exchange the code and verify the ID token.

### How a sign-in runs

1. **Start.** The page calls `POST /api/auth/google/start`. This creates an `oauth_flows` row (migration `016`), sets an httpOnly flow cookie, and returns Google's URL. The flow id and the `state` are stored only as hashes.
2. **Callback.**
   1. The flow is claimed once, through a conditional update. The request must carry the flow cookie and Google must echo the matching `state`.
   2. The ID token's signature, audience, issuer and expiry are verified.
   3. The checks above are followed by checks on the `nonce`, `email_verified`, and the domain when `GOOGLE_ALLOWED_DOMAINS` is set.
3. **Matching.** Identities (`auth_identities`) are matched only by Google's `sub`. They are **never matched by email**, because `students.email` was never verified. One Google account links to one EduFusion account, and each account links to at most one Google account.

### What each intent does

- **Link:** a signed-in user links Google from the account page. The callback checks that the account that started the link is still the one signed in.
- **Login:** works only for linked accounts. A recent Google sign-in (within 10 minutes) allows setting a new PIN without the old one, which is the "forgot PIN" path; no email service is needed.
- **Sign-up:** only when `GOOGLE_SIGNUP_ENABLED=true`. It creates a **public learner**, never a student.
  1. A verified Google identity is held on the flow for 30 minutes.
  2. The person enters a name and an education level; age and gender are optional.
  3. The learner account, its profile and the Google identity are created in one transaction, which also consumes the flow.
  - The email is taken from Google. Student accounts are created only by the email-verified student-ID sign-up below.

### Public learners

A public learner is an application account (`app_users.role = 'learner'`) with a
row in `learner_profiles`. It has no `students` row, no enrollment and no access
to academic records. Existing students and staff are not changed, and a student
who already linked Google keeps signing in as that student, because identities
match on the Google `sub` only.

| | Public learner | Student |
|---|---|---|
| Sign-in | Google only | Student ID + PIN, or linked Google |
| Chatbot, LectureScribe, Oral Exam, Quiz Generator | Yes, data keyed to `user:<id>` | Yes |
| EduPredict | Shown in the menu and dashboard; opens an "For Educational Institutions" page | Yes |
| Academic records, course linking | No | Own records |

The backend enforces the limits, not the interface:

- **EduPredict:** `/api/student/*` and `/api/dashboard/student-summary` require the student role, `/api/admin/*` and the staff dashboard require admin, and `providerHeaders('edupredict')` refuses anyone else. The chatbot's academic answers need a student or admin, and lecture course linking needs the student's own enrollment.
- **Credentials:** password sign-in refuses learners (after the same hash delay as a miss), `/api/auth/change-credential` answers `403 google_only_account`, and `updateUserPassword` will not write a learner's hash. Their stored hash is `!`, which no password matches.
- **Google:** `DELETE /api/auth/google/link` answers `403 google_only_account` for a learner, since Google is their only way in.

#### Usage limits for public accounts

When ordinary public signup is enabled and invitation policy permits it, a verified Google account can sign up; one person can open several
accounts. Every costly tool therefore has two daily budgets for learners, kept
in Postgres (`auth_rate_limits`) so restarts and extra instances share them:
one per learner and one shared by all learners. Students and staff skip both;
the existing 30-requests-per-15-minutes burst limit is unchanged where it applied.

| Budget | Routes | Per learner (env, default) | All learners (env, default) |
|---|---|---|---|
| `ai` | chatbot, quiz generator, lecture chat and quizzes, lecture study chat and quizzes, opening visual notes, Oral Exam re-grading | `LEARNER_DAILY_AI_REQUESTS`, 40 | `LEARNERS_DAILY_AI_REQUESTS`, 2000 |
| `lecture` | new LectureScribe jobs, visual-note analyses and their retries, lecture study uploads, imports and retries | `LEARNER_DAILY_LECTURES`, 3 | `LEARNERS_DAILY_LECTURES`, 100 |
| `oral` | new Oral Exam sessions (each at most 10 minutes) | `LEARNER_DAILY_ORAL_EXAMS`, 3 | `LEARNERS_DAILY_ORAL_EXAMS`, 100 |
| `upload` | Oral Exam material extraction, chatbot document uploads, quiz generator files | `LEARNER_DAILY_UPLOADS`, 20 | `LEARNERS_DAILY_UPLOADS`, 1000 |

A refused request returns `429` with `learner_quota_reached` (this account) or
`learner_capacity_reached` (all learners). The shared budgets cap the worst
case for the paid providers whatever the number of accounts; lower them before
opening sign-up widely, and watch provider dashboards during the first days.
Sign-up itself is limited to 10 completions per IP per 15 minutes and 30 per IP per day.
If the shared budgets are used up, only learners wait for the window to reset;
students and staff are unaffected.

### Decision to open sign-up to the public

Sign-up requires a Google-verified email and is off by default. Because it now
creates learner accounts only, opening it does not create student records or
expose academic data. Keep `GOOGLE_ALLOWED_DOMAINS` empty to let anyone sign
up; setting it limits every Google sign-in to those domains.

## Configuration

| Variable | Purpose |
|---|---|
| `APP_ORIGIN` | Public origin (defaults to `FRONTEND_URL`). Google redirects to `${APP_ORIGIN}/api/auth/google/callback`. Must be `https` in production. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Web OAuth client. Both or neither; empty hides Google. |
| `GOOGLE_SIGNUP_ENABLED` | `true` lets verified Google users create public learner accounts (never students). |
| `LEARNER_DAILY_*`, `LEARNERS_DAILY_*` | Optional whole numbers overriding the learner usage budgets above. |
| `PIN_SIGNUP_ENABLED` | `true` lets new students create an account with a student ID and PIN at `/register/student`, after confirming a 6-digit code emailed to them. Needs SMTP; without it the option stays hidden. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Outgoing mail for verification codes. `SMTP_HOST` and `MAIL_FROM` go together. |
| `GOOGLE_ALLOWED_DOMAINS` | Optional comma-separated Workspace domains; checked against the `hd` claim and the email. |
| `SESSION_COOKIE_SECURE` | Override for local HTTPS testing only; production refuses `false`. |

`JWT_SECRET` is used only to exchange pre-rollout sessions during the bounded
legacy transition. Protected APIs never accept bearer tokens, and login never
issues them. The exchange is single-use, checks the current account and role,
requires same-origin protection, and keeps the original token expiry. The
browser removes its old token only after verifying the new cookie session.

### Google Cloud setup

1. Create an OAuth client of type *Web application*.
2. Add the authorized redirect URIs:
   - `http://localhost:3000/api/auth/google/callback` (local)
   - `https://<domain>/api/auth/google/callback` (production)
3. Configure the consent screen with the scopes `openid email profile`.

## Server rollout (Dokploy staging: `https://staging.edufusion.tech`)

The backend never migrates on start. The **existing guarded staging controller**
applies reviewed migrations from the exact CI-green release image before
promotion. Developers submit and merge ordinary PRs to `main`; there is no
manual migration/backport step. Keep native Dokploy Auto Deploy disabled.

The controller performs this sequence under its existing global release lock:

1. Verify exact source SHA, successful push CI, image identity, protected
   application database binding, and reviewed migration digests.
2. **Back up** all tables, credentials, migration history, schema, ownership and
   grants using a consistent PostgreSQL 18 snapshot. Encrypt the custom archive
   with AES-GCM, read it back, and verify decryption.
3. Restore that saved archive into a temporary PostgreSQL container with no
   external network, ports or live volume. Compare the full schema and every
   table's row count and SHA-256 digest. Rehearse all pending migrations, test
   real student/staff password login and revocation with the restricted role,
   and verify the preceding Backend image can read the expanded schema.
4. Apply pending approved migrations in one transaction, retaining all
   original rows and appending the migration ledger. `017` widens staff foreign
   keys to BIGINT and grants only required auth-table and credential-column
   permissions. `019` grants only the fixed registration function. The runtime
   retains no DDL or direct academic insert/update rights.
5. Recheck source/CI and the service specification, promote only the immutable
   image, require healthy authenticated-boundary/public smoke, and pin the
   accepted image. Any activation failure uses the existing verified image
   rollback; the compatible additive schema stays in place.

Google signup uses migration `019_student_registration.sql` to create a new
student and initial enrollment through a fixed execute-only operation. Direct
academic INSERT/UPDATE/DELETE and sequence access remain denied to the runtime.
Google credentials and signup enablement require separate approved configuration.
PIN-only registration stays closed. See the
[restricted registration diagnosis](../operations/GOOGLE_SIGNUP_DIAGNOSIS_2026-10-28.md)
for staging evidence, review and the migration approval gate.

The following settings and checks still apply:
4. **Backend environment:** `FRONTEND_URL=https://staging.edufusion.tech` (also used as `APP_ORIGIN`). Keep the accepted `TRUST_PROXY`. `JWT_SECRET` is no longer read by the gateway (the Chatbot identity signer uses its own RSA key).
5. **Deploy** the backend, then the frontend. Check:
   - `/api/ready` returns 200.
   - `/api/auth/me` returns 401 with `code: unauthenticated`.
   - `/api/auth/providers` answers.
   - A staff and a student sign-in work.
   Existing sessions can exchange once until the original expiry; expired,
   revoked, replayed, inactive-account and post-cutover tokens fail closed.
6. **Google (optional):**
   1. Create a Web OAuth client and add the redirect URI `https://staging.edufusion.tech/api/auth/google/callback`.
   2. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Add `GOOGLE_SIGNUP_ENABLED=true` and `GOOGLE_ALLOWED_DOMAINS` only after the team agrees.
   3. Redeploy the backend.
7. **Housekeeping:** run `node scripts/cleanup.js` from the backend image daily. It removes ended sessions, expired rate-limit counters and finished Google flows.

## Migration notes

- Migrations `013_student_active.sql`, `015_auth_sessions.sql` and `016_auth_identities.sql` must be applied before the release serves traffic. `/api/ready` checks the new tables.
- `014` is left free for the Phase 2 schema-integrity migration on its branch. Whichever branch merges second updates the Phase 2 migration manifest.
- `017_auth_runtime_compatibility.sql` preserves imported BIGINT staff IDs.
- `019_student_registration.sql` permits only new student/initial enrollment
  creation without direct academic write grants; flow/identity work stays atomic.
- `021_public_learners.sql` adds the `learner` role, `learner_profiles` and the
  `edufusion_register_learner` function. It changes no existing row; the runtime
  gets EXECUTE on the function and SELECT on `learner_profiles` only, never
  INSERT on `app_users`.
- `018_legacy_session_exchange.sql` preserves existing sessions with a bounded,
  one-time transition to cookies; protected APIs continue to reject bearers.
- See [Backend staging migration operations](../operations/BACKEND_STAGING_MIGRATIONS.md)
  for backup custody, recovery and intentional unsafe-release rejection.

## Email-verified student-ID sign-up

1. `POST /api/auth/signup/email {email, lang}` stores a verification (migration `020`) with hashes of its id and of a 6-digit code, sets an httpOnly `ef_signup` cookie, and emails the code (Arabic or English). An address that already belongs to an account gets a notice instead of a code, with an identical response, so the endpoint does not reveal registered addresses. One request per address per minute; per-IP and per-address rate limits.
2. `POST /api/auth/signup/verify {code}` counts the attempt before comparing (5 attempts, 10 minutes), then marks the email verified for 30 minutes.
3. `POST /api/auth/register-student` creates the student through `edufusion_register_student`, consumes the verification and links the email as an `email` identity in one transaction. One email belongs to at most one account (`409 email_taken`).
