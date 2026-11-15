# Five-student Chatbot pilot: installation and approval boundary

> **Superseded design; retained implementation/audit evidence — 15 November 2026.** The intended pilot no longer requires independent financial signatures or a Financial Witness. Main still contains these gates; preserve journals, receipts and old liabilities. [Current architecture](../docs/current-architecture.md#financial-witness-history-and-replacement) and [Codex follow-up](../docs/architecture-follow-up.md#postgresql-spending-admission) describe the PostgreSQL replacement in Draft PR #95, which is not fully merged or deployed. These procedures are not current pilot setup instructions.

This candidate does not install services, approve evidence, change billing,
send invitations or enable any flag. No signed production policy is included.

## Install only after deployment authorization

1. Approve additive primary migration 035 and its digest in the existing
   protected controller before merging this PR. Do not widen the installed
   controller automatically. Existing migrations are unchanged. 035 gives the
   runtime one locked financial snapshot function, never direct fund UPDATE.
2. Install `index.cjs`, `learner-policy.cjs` and `edufusion-financial-witness.service` on an independently
   administered Node 22 host. Provision a dedicated `edufusion-witness` account,
   private state directory and TLS. App deployment credentials must not control
   this host, its volume, its backup or its approving/signing keys. The service
   has no automatic restart or stale-lock takeover. Auto-Deploy for the six
   application targets remains unchanged.
3. Supply the existing config described in README. Keep config, TLS private key
   and signing key mode 0600, owned by root or the service identity; state is
   0700 owned by that identity. Keep the independent approver private key OFF
   this host. Signing and approving public keys must differ. Set `hold_file`
   to a private operator-controlled path; its existence rejects both grants
   and consumption. Initialize the journal once, explicitly, before service
   start. Never ship synthetic test keys or approval statements.
4. Use the existing protected financial Admin commands to register the reviewed
   `chatbotProfile.js` profile and limits. Keep the fund paused during setup.
   Proposed maxima: 21,101 micro-USD/request, 320,000/student, 1,600,000/cohort;
   five students, fifteen lifetime messages each, seven-day trial. Values can
   be lowered. The witness independently rejects excess reservations and a
   sixteenth message, even if application allowances are accidentally enlarged.
5. Create the campaign through the existing Admin workflow with capacity five
   and invitation-required admission. Keep application, delivery, activation
   and AI switches off pending explicit authorization. Configure a dedicated
   Beta OpenRouter credential on the producer, separate grant/consume tokens,
   independent public verification keys, TLS trust and the exact fund epoch.
   All other paid Beta tools remain off. No direct participant inserts.

## Evidence, not self-approval

An independent financial approver signs the existing policy. Its additional
`activation` object must contain `authorized:true`, an `expires_at` no later
than the policy expiry, SHA-256 references `external_evidence_sha256` and
`operator_acceptance_sha256`, and `external_maximum_micro_usd` between the
approved cohort allocation and 50,000,000 for the original invitation pilot.
These must reference actual reviewed artifacts.

For the learner account trial only, the independent approver can use
`billing_risk: "owner_accepted_residual_risk"` in place of
`external_maximum_micro_usd`. Use exactly one of those fields. The signed
`operator_acceptance_sha256` refers to the owner's recorded acceptance of delayed
accounting or limited overage. The signed `external_evidence_sha256` still refers
to verified provider controls, approved routes and rates, retry and in-flight
exposure, and operational monitoring and pause procedures. Activation receipts
identify this billing risk mode. Budgets, allowances, producer permits and
independent signing requirements remain in force.

Required external evidence includes the credential/account scope, a non-resetting
credit limit, automatic top-up disabled, BYOK absent, approved model routes and
prices, and a current provider usage and remaining-credit read-back. For the
learner account trial, OpenRouter and ElevenLabs credentials may be shared.
Capture ordinary and pilot senders drawing on the same account or key. Determine
available credit using the current provider-side remaining balance, accounting for
any ordinary and pilot requests in flight, delayed charges, fees and expected
ordinary use. Verify how the operator monitors that shared balance and pauses
pilot work if it falls below the required headroom. A shared $50 key limit is a
limit on total traffic, and does not reserve $50 for the pilot. The original
invitation pilot still requires its existing verified external maximum.
Keep activation closed when the evidence or applicable authorization is missing.
No real provider key or billing setting was changed by this implementation.

The producer already checks current OpenRouter route metadata, Groq-only routing,
no fallbacks, no embeddings, output <=2,400 tokens, bounded question/context
bytes and a full 131,072-token input liability. This PR requires no producer
protocol change. The primary fund serializes financial admissions and the
witness is a single writer; all in-flight and unknown reservations count in
the ceiling. Unknown provider outcomes are never automatically refunded or
retried. New messages cannot exceed the total reserved envelope.

## Admission and renewal

The UI offers Google activation only after the existing launch switches are
explicitly opened. Clicking does not grant entitlement: the Google callback
must validate the owned, unexpired invitation, and the backend holds campaign
and fund locks while obtaining a fresh signed witness challenge. The challenge
binds epoch, journal position, campaign, profile, evidence and budgets. No
cached approval is accepted. A witness outage, expired approval, stale ledger,
paused fund or sixth enrollment fails closed; existing Google users are unchanged.

Pricing profiles expire within 24 hours. To renew, pause admission, fence/stop
the witness, obtain a new independently signed policy with `supersedes` equal
to the previous policy digest, and run `node index.cjs --renew-policy FILE`.
Only profile/evidence IDs, expiry and activation authorization may change;
epoch, campaign, credentials, tariff and ceilings cannot change. Restart using
the ORIGINAL genesis policy file: signed renewal events replay from the durable
journal. Register the matching profile through existing financial controls.
Do not discard the journal or create a new epoch to reclaim consumed funds.
Outstanding grants for an older profile remain held for operator reconciliation.

## Minimum activation sequence

After infrastructure and external evidence approval: install migration/image
and independent witness; verify restricted credentials, TLS, journal persistence,
independent backup/restore and operator hold; complete a non-billable authenticated
Google/onboarding/pause rehearsal; approve the exact signed profile, campaign
and five-person limits. Only then request separate authorization to open flags,
unpause the fund and deliver invitations. Feedback and Admin analytics stay
disabled; their legal/consent approval is not a Chatbot pilot prerequisite.
