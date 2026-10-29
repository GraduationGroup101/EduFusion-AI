# Registration and learner access reference

Public Google signup and institutional student-ID signup are separate feature-gated flows. Both are off unless enabled in configuration. Existing linked students can continue Google sign-in without becoming learners.

## Public Google learner

POST /auth/google/start records a login/signup/link intent, hashed flow state, nonce and PKCE verifier. Callback validates the one-use browser-bound flow and verified provider identity. An unlinked signup becomes pending; /auth/google/pending exposes verified name/email. POST complete-signup accepts display_name and education_level (school, secondary, university, postgraduate, self_learner), with optional age_band and gender. The transaction calls edufusion_register_learner, inserts a learner profile, consumes OAuth state and links Google. It creates no students/enrollments rows. A learner has a deliberately nonmatching password hash and cannot set a password or unlink its sole Google identity. Signup has short-window and daily per-network limits.

## Email verified student signup

When PIN_SIGNUP_ENABLED and mail delivery are available, POST /auth/signup/email accepts email and optional ar/en lang. A random six-digit code expires after ten minutes. A hashed browser flow and code digest are stored in email_verifications. Responses conceal whether an email identity already exists. Resend requires sixty seconds, alongside network/address rate limits. POST /auth/signup/verify atomically counts up to five guesses before comparing the code; verification opens a thirty-minute profile window. GET /auth/signup/pending exposes the verified email only for the current flow.

POST /auth/register-student requires that unconsumed verified flow plus validated student identifier, name, PIN, course and academic profile. edufusion_register_student creates only a new student and first enrollment, while the caller transaction consumes verification and links the email identity. Conflicts do not overwrite existing accounts. The function fixes search_path and revokes PUBLIC execute, conditionally granting only the narrow capability to the runtime. Proof of mailbox ownership does not independently establish institutional eligibility.

## Access and budgets

Learners are application accounts with user: owner keys and no academic enrollment. Student/admin prediction routes and academic-assistant scope checks deny them academic records. The learner EduPredict page is informational. Common learning tools preserve ordinary owner checks. limits.js stores per-learner and shared daily limits in PostgreSQL: AI 40/2000, lectures 3/100, oral exams 3/100 and uploads 20/1000 by default. The corresponding environment options can override these values. A daily window is a rate-limiter window, not a promise of reset at local midnight. Students/staff skip learner-specific daily budgets while general burst checks still apply.

Production email uses Nodemailer SMTP with file/URL access disabled. Development without SMTP can log codes; no actual email was sent during documentation validation.

Evidence: [backend/src/routes/auth.js](../../backend/src/routes/auth.js), [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js), [backend/src/routes/authSignup.js](../../backend/src/routes/authSignup.js), [backend/src/db/queries.js](../../backend/src/db/queries.js), [backend/src/lib/mailer.js](../../backend/src/lib/mailer.js), [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js), [backend/migrations/019_student_registration.sql](../../backend/migrations/019_student_registration.sql), [backend/migrations/020_email_verification.sql](../../backend/migrations/020_email_verification.sql), [backend/migrations/021_public_learners.sql](../../backend/migrations/021_public_learners.sql).

[Documentation index](../README.md)
