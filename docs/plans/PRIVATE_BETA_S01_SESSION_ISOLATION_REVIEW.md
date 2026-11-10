# S-01: Shared Beta client session-revision isolation

Review-only remediation, 2026-11-10 (Asia/Hebron). Stacked on Draft PR #80 at
`16ccaee22db82695525e7dcd71648479e26184e5`. The readiness audit's **NO-GO**
recommendation remains in force. No launch flag, activation hold, backend contract,
SQL migration, provider implementation or operational setting changes here.

## Behavior

Every general Beta client action captures the account/participant scope and the
current in-memory session revision before asynchronous work. This covers
`betaGet`, `betaWrite`, `recover`, `betaAttempt`, Oral start/end/feedback, and the
client journal list/read/new helpers. Nested recovery and result reads retain the
original captured identity; they never silently recapture a newer session.

All Axios calls carry the captured `sessionRevision` config and participant header.
The API interceptor refuses an explicitly stale revision before dispatch and uses
the same comparison to avoid clearing or redirecting a newer session on an old
401. Requests without explicit revision fencing retain legacy authentication
behavior. AuthContext and server authentication/ownership rules are unchanged.

Both successful and rejected promises are fenced. An intervening A→B→A transition
or logout/login invalidates the original action even when the account IDs match
again. A stale 404 cannot authorize a retry; a stale error cannot mark the original
intent uncertain, trigger recovery, or publish a Beta update event. A stale Oral
result rejects before its caller can continue with the old session response.

Journal operations check identity before opening/using IndexedDB. Active write
transactions subscribe to identity changes and abort if the revision changes,
including between response validation and durable completion. Subscriptions are
removed on completion/abort/error. The guard is optional for existing journal
callers; the general Beta client supplies it on every journal operation.

The revision is never stored in IndexedDB or included in the durable intent ID,
fingerprint or Idempotency-Key. A legitimate reload or return to account A keeps
A's original request key. Pending work is recovered with an owned GET under the
current identity; a confirmed receipt does not produce another paid POST.

## Regression evidence

- Before the fix, the new 28-case isolation suite reported **27 failed, 1 passed**
  against #80. It reproduced stale 401 session clearing, A→B→A acceptance,
  stale-error journal changes, recovery-triggered retries and transaction races.
- Focused tests: **69 passed** across BetaSessionIsolation, BetaJournal, api,
  AuthIdentity and BetaFeedbackClient. The new suite covers all seven named
  request types under delayed 401, A→B→A success and stale logout/login error;
  nested result recovery, stale recovery 404, lost acknowledgements, hashing and
  active IndexedDB aborts have separate assertions. A new API test proves that an
  explicitly stale request does not reach the adapter.
- Local `npm run check`: lint, **640 backend tests**, **388 frontend tests across
  41 files**, and production build passed. Existing legacy tests are retained.
- Two new browser cases use actual AuthContext, BroadcastChannel, Axios and
  IndexedDB with synthetic intercepted HTTP responses. They verify a newer account
  survives a late 401, account-specific history clears on switches, repeated
  cross-tab A→B→A changes with delayed authentication responses discard an old paid
  reply, and reload/recovery completes the original key with exactly one POST.
- The local complete browser suite passed **39/39**, including the original
  Arabic/English, mobile, accessibility, feedback and Admin scenarios. Complete
  CI results on the final commit are recorded in the Draft PR description/checks.
  CI includes disposable PostgreSQL
  and separate Learning Database regression coverage; no remote database is used.

Focused command:

```
npm run test --prefix frontend -- src/test/BetaSessionIsolation.test.js src/test/BetaJournal.test.js src/test/api.test.js src/test/AuthIdentity.test.jsx src/test/BetaFeedbackClient.test.js
```

Full commands: `npm run check` and
`npm run test:beta-browser --prefix frontend` (installed Chrome used locally;
CI uses its pinned Playwright Chromium). Providers and OAuth are mocked.

## Preserved audit evidence

All files under `docs/readiness/`, including the original observation probe and
`OBSERVATIONS.json`, remain byte-for-byte unchanged from #80. The old observations
are evidence at the pinned pre-fix source, not assertions about the new source.
The new regression suite asserts the corrected behavior rather than changing the
audit to hide the original failure.

Running the unchanged original probe against this implementation reports:

```json
{
  "revisionPresent": true,
  "stale401ClearedNewAccount": false,
  "abaAccepted": false,
  "oralAcceptedAfterAccountChange": false
}
```

It uses an in-memory Axios adapter and zero HTTP API dispatches. Formal regressions
also exercise the real Axios interceptor and actual browser network response
handling; the observation script's exit status alone is not the regression test.

## Limits and remaining isolation risks

No remaining defect was observed in the covered request paths. This is an
in-memory client fence, not server authorization. It takes effect when the tab
observes an identity change; the existing server session, participant-header,
ownership, quota and durable-operation checks remain essential across tabs.

An operation already dispatched under a valid identity may still finish on the
server. This fix neither cancels paid work nor refunds it. A valid journal commit
that completed before the identity changed is retained; an active transaction can
be aborted, but an already committed transaction cannot be undone. Reconciliation
continues through the original owned operation, with no automatic second POST.
Unfenced legacy API requests keep their existing behavior; this change does not
claim a new global authentication policy for unrelated non-Beta features.

No migration is introduced. All existing migration dependencies remain those of
#80. Other readiness blockers are unchanged and outside this remediation.

## Exact changed files

- `frontend/src/services/api.js`
- `frontend/src/services/betaClient.js`
- `frontend/src/services/betaJournal.js`
- `frontend/src/test/api.test.js`
- `frontend/src/test/BetaSessionIsolation.test.js`
- `frontend/e2e/beta-client.spec.js`
- `docs/plans/PRIVATE_BETA_S01_SESSION_ISOLATION_REVIEW.md`

Keep the new PR Draft. No merge, deployment, migration application, participant
activation, email or paid provider action is authorized by this remediation.
