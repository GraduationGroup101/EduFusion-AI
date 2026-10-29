# Registration and learner access

Public Google signup and institutional student-ID signup are separate feature-gated flows. Both are off unless enabled in configuration. Existing linked students can continue to sign in with Google without becoming learners.

## Public Google learner

POST /auth/google/start records a login, signup or link intent together with a hashed flow state, a nonce and a PKCE (Proof Key for Code Exchange) verifier. The callback validates the one-use, browser-bound flow and the verified Google identity. An unlinked signup becomes pending, and /auth/google/pending exposes the verified name and email. POST /auth/google/complete-signup accepts display_name and education_level (school, secondary, university, postgraduate, self_learner), with optional age_band and gender.

The signup transaction calls edufusion_register_learner, inserts a learner profile, consumes the OAuth state and links the Google identity. It creates no students or enrollments rows. A learner account stores a password hash that matches no password. A learner therefore cannot set a password or unlink its only Google identity. Signup has short-window and daily per-network limits.

## Email-verified student signup

When PIN_SIGNUP_ENABLED is set and mail delivery is available, POST /auth/signup/email accepts an email and an optional ar or en lang. The gateway sends a random six-digit code that expires after ten minutes. It stores a hashed browser flow and a code digest in email_verifications. Responses do not reveal whether an email identity already exists. A resend requires a 60-second wait, and network and address rate limits also apply. POST /auth/signup/verify atomically counts up to five guesses before it compares the code. A successful verification opens a 30-minute profile window. GET /auth/signup/pending exposes the verified email only for the current flow.

POST /auth/register-student requires that unconsumed verified flow plus a validated student identifier, name, PIN, course and academic profile. edufusion_register_student creates only a new student and a first enrollment. The calling transaction consumes the verification and links the email identity. Conflicts never overwrite existing accounts. The function fixes search_path and revokes PUBLIC execute; it grants execute only to the edufusion_backend_runtime role, when that role exists. Mailbox ownership alone does not establish institutional eligibility.

## Access and budgets

Learners are application accounts with user: owner keys and no academic enrollment. Student and admin prediction routes and the academic-assistant scope checks deny learners access to academic records. The learner EduPredict page is informational. Common learning tools keep their ordinary owner checks.

limits.js stores per-learner and shared daily limits in PostgreSQL. The defaults are AI 40/2,000, lectures 3/100, oral exams 3/100 and uploads 20/1,000. Matching environment options can override these values. Each daily window is a rate-limiter window rather than a calendar day. Students and staff skip the learner-specific daily budgets, while the general burst checks still apply.

Production email uses Nodemailer over SMTP with file and URL access disabled. In development without SMTP configuration, the gateway prints verification codes to the server log so local signup works.

Sources: [backend/src/routes/auth.js](../../backend/src/routes/auth.js), [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js), [backend/src/routes/authSignup.js](../../backend/src/routes/authSignup.js), [backend/src/db/queries.js](../../backend/src/db/queries.js), [backend/src/lib/mailer.js](../../backend/src/lib/mailer.js), [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js), [backend/migrations/019_student_registration.sql](../../backend/migrations/019_student_registration.sql), [backend/migrations/020_email_verification.sql](../../backend/migrations/020_email_verification.sql), [backend/migrations/021_public_learners.sql](../../backend/migrations/021_public_learners.sql).

[Documentation index](../README.md)
