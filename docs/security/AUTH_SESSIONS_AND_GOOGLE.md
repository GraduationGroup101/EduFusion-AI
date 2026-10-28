# Sessions and Google sign-in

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
- **Sign-up:** only when `GOOGLE_SIGNUP_ENABLED=true`.
  1. A verified Google identity is held on the flow for 30 minutes.
  2. The student completes the existing registration profile.
  3. The student row, enrolment and identity are inserted in one transaction, which also consumes the flow.
  - PIN-only registration remains closed. The email is taken from Google.

### Decision to re-open sign-up

Sign-up requires a Google-verified email and can be restricted to the university's Workspace domain. It is off by default. A deployment turns it on only after the team accepts that verified Google users may create student records.

## Configuration

| Variable | Purpose |
|---|---|
| `APP_ORIGIN` | Public origin (defaults to `FRONTEND_URL`). Google redirects to `${APP_ORIGIN}/api/auth/google/callback`. Must be `https` in production. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Web OAuth client. Both or neither; empty hides Google. |
| `GOOGLE_SIGNUP_ENABLED` | `true` lets verified Google users create student accounts. |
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
- `018_legacy_session_exchange.sql` preserves existing sessions with a bounded,
  one-time transition to cookies; protected APIs continue to reject bearers.
- See [Backend staging migration operations](../operations/BACKEND_STAGING_MIGRATIONS.md)
  for backup custody, recovery and intentional unsafe-release rejection.

## Email-verified student-ID sign-up

1. `POST /api/auth/signup/email {email, lang}` stores a verification (migration `020`) with hashes of its id and of a 6-digit code, sets an httpOnly `ef_signup` cookie, and emails the code (Arabic or English). An address that already belongs to an account gets a notice instead of a code, with an identical response, so the endpoint does not reveal registered addresses. One request per address per minute; per-IP and per-address rate limits.
2. `POST /api/auth/signup/verify {code}` counts the attempt before comparing (5 attempts, 10 minutes), then marks the email verified for 30 minutes.
3. `POST /api/auth/register-student` creates the student through `edufusion_register_student`, consumes the verification and links the email as an `email` identity in one transaction. One email belongs to at most one account (`409 email_taken`).
