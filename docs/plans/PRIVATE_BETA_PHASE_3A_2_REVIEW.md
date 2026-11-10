# Phase 3A-2 review: Chatbot and document admission

Base: PR 69 at da1230b1100fc990eac0e826390bf10618b69bee. Branch:
codex/private-beta-chatbot-quota. PRs 66/67/68/69 remain unmerged. Canonical main
was refreshed and verified at c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1.

## Implemented boundary

Only the native Chatbot POST /chat, raw POST /documents and owned saved
POST /documents/from-lecture/:jobId gain beta admission. The foundation and AI
gates plus new PRIVATE_BETA_CHATBOT_ENABLED must all be literal true. All
default false. Applications, activation, mail and campaign flags stay closed.
No deployed configuration is modified. Other unfinished beta work paths retain
the launch barrier. Phase 3A-3 and later slices are not implemented here.

General Chatbot has 15 lifetime messages, document chat has 6, and ingestion has
one upload/import. All use the existing primary allowances and participant
locks. Counts never reset through session changes, history deletion, document
deletion, restart, trial expiry, route aliases or lecture import.

Server-validated mode/IDs/session/question determine the message bucket and
canonical request fingerprint. Beta learners have no academic records, so they
enter the adapter before the legacy academic classifier or any AI branch.
Canonical identity mode is required for beta Chatbot; the legacy fallback is
kept for ordinary users only. Document ownership is preflighted with the
canonical service, which repeats authorization before embedding and final
publication. Lecture imports check gateway ownership before reading cache;
they never transcribe or access the separate learning database.

Raw uploads and lecture imports fingerprint identical bytes and filenames in
one ingestion namespace. A shared logical key can replay across these routes;
different keys still compete for the single credit. Changing payload, session,
mode or feature while reusing a key conflicts. Browser operation-key generation
remains part of the later client/launch slice; current beta callers must send
Idempotency-Key themselves.

One durable dispatch winner contacts the provider. Successful sanitized output
and quota debit commit atomically. Disconnection does not cancel settlement.
Configuration/signing/provisioning failures before the target starts can release
once with a durable error receipt. All target failures, malformed output and
ambiguous persistence retain their credits with no automatic POST retry/refund.
The same confirmed-failure key is terminal; it never silently dispatches again.

Answer receipts bind an exact safe service-history turn including transitive
sources, mode and creation time. Delivery rechecks safe history under the
current canonical identity, including for General answers using shared sources.
Document receipts re-read the currently owned document. Cleared/evicted history,
deleted/revoked sources or failed authorization cannot expose stored content.
No-source replies contain application-owned text. Successful debits remain
committed when access is later revoked. Owner-only GET /api/beta/operations/:id
works after admission closure or trial expiry without an AI/indexing call.

## Migration and rollout

025_beta_chatbot_receipts.sql adds bounded internal JSONB context to immutable
receipts, with empty default context for existing rows. Successful receipt
status/body and quota data stay intact. It broadens allowed receipt statuses
to 200–299 or 400–599 so confirmed releases and reviewed terminal unavailable
outcomes can have durable sanitized receipts. Context is compared on repeated
settlement to prevent evidence replacement. No runtime UPDATE/DELETE, identity
mutation, DDL, extra allowance, authentication or role grants are added.

Historical migration files are unchanged. The protected staging approval list
still ends at 021; tests reject unapproved 022–025. The rollout document requires
independent full-bundle approval, snapshot/restore rehearsal, readiness and
restricted-role checks before any image promotion. Only disposable local test
databases were migrated during development.

## Exact changed files relative to PR 69

- .github/workflows/ci.yml
- backend/.env.example
- backend/migrations/025_beta_chatbot_receipts.sql
- backend/src/beta/access.js
- backend/src/beta/chatbot.js
- backend/src/beta/store.js
- backend/src/lib/chatbotIdentity.js
- backend/src/routes/beta.js
- backend/src/routes/chatbot.js
- backend/test/betaChatbot.test.js
- deploy/staging-cicd/test_backend_migrations.py
- docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md
- docs/plans/PRIVATE_BETA_OPERATION_RECONCILIATION.md
- docs/plans/PRIVATE_BETA_PHASE_3A_SCOPE.md
- docs/plans/PRIVATE_BETA_PHASE_3A_2_REVIEW.md

## Verification

The focused suite exercises real Express sessions/authorization, primary SQL,
ledger transactions, RSA identity signing and synthetic provider boundaries.
Only HTTP responses, SMTP and OAuth are mocked; no paid AI or emails execute.

- Focused foundation/application/generator/chatbot suite: 128 checks passed
  across PGlite and disposable local PostgreSQL 18.
- Chatbot coverage: exact 15/6/1 exhaustion, 20 simultaneous retries, final-credit
  races, upload/import replay and competition, ownership, mode/session/payload
  conflicts, default-off gates, invalid output, lost replies, failed receipts,
  lost commit/release acknowledgements, browser disconnect, transitive source
  revocation, history clearing, delete/re-add, expiry and legacy keyless behavior.
- Staging Python: 75 run, 73 passed, 2 intentional skips.
- Lecture Study Python: 15 passed.
- Backend/frontend production dependency audits: zero reported vulnerabilities.
- npm run check: lint and production build passed; 452 backend and 270 frontend
  tests passed. CI repeats the full suite on the review commit, including the
  final strict provider-response contract checks.

## Remaining launch blockers

PRIVATE_BETA_OPERATION_RECONCILIATION.md defines the required evidence and safe
decision procedure for indefinitely pending work and permanently invalid
output. Synthetic tests exercise terminal invalid-output settlement without
rerun or refund. Durable provider operation lookup, remote publication fencing,
protected operator tooling/audit/monitoring, a compensation policy and a crash
rehearsal are still required. Current safe-history retention can deny receipt
recovery after eviction/clearing; a provider operation-aware access/lookup
contract must replace that availability limitation before launch.

The remaining seven-slice plan still includes authoritative 60-minute Scribe
and 15-minute Visual admission, shared source/chat/quiz entitlements, safe
primary/learning outboxes, Oral Exam, client retry keys and full cost/bypass
acceptance. None of those tools is opened here. The unchanged provider's own
internal retries and public admission must be included in the final cost and
enforcement review. Real activation remains independently gated until the
complete enforcement and recovery contracts are approved and deployed.

No merge, deployment, production migration, real email, paid AI call or external
provider edit was performed. Stop here for review.
