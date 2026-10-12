# EduFusion PR #37 review — 2026-10-12

Recommendation: **keep unmerged; no migrations applied. Do not make it a dependency of initial Dokploy staging.** This review does not implement identity work from Astra Phase 3.

Verified current main: 202e095c9ceaa937899ec4bad72a060bd7113492 (Git transport and GitHub branch metadata agree). PR #37: open, non-draft, head fix/login-hardening at a02fd08befa6d095182ef568f7ac9141ee68c2ce. GitHub reports mergeable=false/dirty. PR metadata still reports older base 8475d0e4f98f52bd5f5ce71d2f1c8cf9651a15e4; do not confuse it with current main.

A non-checkout git merge-tree --write-tree against exact current main confirmed two content conflicts: backend/src/routes/auth.js and frontend/src/pages/Auth.jsx. The preview tree was not checked out, committed as a merge, or pushed. Fifteen files differ from the common ancestor. Auto-merging the other files is not compatibility evidence.

## Useful changes and concrete risks

- Staff password check before is_active closes account-status disclosure; dummy bcrypt compare improves unknown-account timing; HS256 pinning for HTTP/Oral WebSocket is reasonable. Preserve existing legitimate student hashing/migration behavior when eventually revisiting.
- Per-account rate key is trimmed/lowercased raw username, but student lookup canonicalizes digits with Number. Synthetic 101, 0101 and 00101 therefore target the same student with different account budget keys. Canonicalize student identity before deriving the budget in any future focused change; shared-IP protection alone does not resolve distributed guessing. No live guessing was performed.
- PR is based on the former public registration flow. Its auth.js imports registration helpers and the removed prediction-seeding setup; frontend changes assume the old student/course signup. A naive 'theirs' conflict resolution can reopen authoritative enrollment creation or bring back unauthenticated prediction seeding. Preserve current main's 403 registration boundary, disabled course list, secure provider headers and no prediction seed. The preview tree already shows stale seed declarations within conflict blocks.
- Query helper registerStudentWithEnrollment remains a legacy academic writer even on current main. It must not become reachable publicly through this PR. Do not redesign identities/workspaces now.
- Logout bumps student token_version globally. HTTP requests and new Oral WebSocket handshakes check it; an already accepted WebSocket does not demonstrably revalidate student status/version on logout. Reconnection and active-session revocation need explicit regression expectations, not a claim that every connection closes instantly.
- App-user JWT/session revocation is unchanged; future canonical identity design must decide where student account lifecycle belongs. Adding fields directly to students is a temporary design choice requiring roadmap review, not implicit approval for Phase 3 implementation.
- PIN minimum change applies to new registration validation, not existing legitimate short credentials; public registration currently stays disabled. Preserve compatibility rather than reset passwords.
- Lockfile changes proxy-addr 2.0.7 to 2.0.8; evaluate with forwarded-header/rate-limit regression tests and current lockfile before retaining it. Preserve all existing Vercel branch deployment exclusions when combining frontend headers. Docker frontend headers need their own evaluation; Vercel headers alone do not cover Nginx.

## Migration 013 assessment (static + read-only source metadata)

backend/migrations/013_student_sessions.sql contains only two additive ALTER TABLE students ADD COLUMN IF NOT EXISTS operations:

- token_version INTEGER NOT NULL DEFAULT 0
- is_active BOOLEAN NOT NULL DEFAULT true

No grades/enrollments/scenarios are dropped or rewritten by the SQL text. On supported modern PostgreSQL constant defaults generally avoid a table rewrite, but ALTER TABLE still takes a strong table lock; timeouts and a reviewed execution window are required. IF NOT EXISTS does not verify an already-existing column's type/default/nullability. No CHECK prevents negative token_version. No index is needed merely for session lookup by existing student PK. No statement resets PINs or removes the two historical scenario applications.

Live metadata query on Oct12 confirmed neither new column exists, migration_013_applied=false, ledger count=13. The October10 restored snapshot likewise had 13 ledger entries. Current main has two 007 files and two 012 files, not a simple 1–13 sequence; do not renumber/rewrite applied migrations or hardcode arithmetic assumptions. The runner keys by filename and uses one transaction/advisory lock; PR tests' 13→14 updates reflect this specific fixture only.

Deploying PR37 code without explicit migration would make student queries fail and readiness 503. Adding its migration file to an old runtime can also make readiness report pending even while old query code works. Therefore code/catalog/ledger coordination is mandatory in a separately approved release. Do not copy the PR's migrate-before-deploy note into container boot.

Future approval path: resolve against then-current main in a dedicated security/identity review, preserve Phase1 boundaries, canonicalize account limiter keys, run restored-schema and synthetic migration tests, verify existing student/admin and logout/Oral behavior, review lockfile/headers, and obtain separate migration/release approval. No implementation of that path occurred here.

Rollback of a future approved additive migration: leave the columns and ledger in place; do not down-migrate/delete data or edit applied SQL. Be aware that an older backend ignores account deactivation and revocation: it is not a safe authentication rollback for newly revoked accounts. Fence auth/traffic and retain a secured compatible previous release or roll forward, with explicit approval. Initial Dokploy staging uses already merged security code and does not need migration013.

Evidence: [PR37](https://github.com/GraduationGroup101/EduFusion-AI/pull/37), [PG18 ALTER TABLE](https://www.postgresql.org/docs/18/sql-altertable.html).


## Phase2 ordering update (local only)

Candidate014 adds ledger metadata only, not executed on production. Production has13 entries/no013. After014 adoption, inserting earlier013 is rejected. Phase3 review must reconcile every ledger, rebase PR37/preserve Phase1/resolve conflicts, and choose a later unique filename only if013 is unapplied everywhere. Do not renumber applied history or waive ordering checks. No PR37/student lifecycle implementation in Phase2.
