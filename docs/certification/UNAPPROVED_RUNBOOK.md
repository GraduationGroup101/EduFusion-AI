# Proposed migration and restricted-credential approval package

**UNAPPROVED. Review artifact only. Do not execute against staging/production.**
The five-person pilot is NO-GO. This proposal never authorizes activation,
feedback processing, billing, email, paid work, controller installation or merge.

## Approval inputs, before scheduling any environment change

- Review exact EduFusion/provider source commits, built image digests, original
  migration bytes and the SHA-256/order manifest in MIGRATIONS.md. Historical
  duplicate numeric prefixes and gaps must remain unchanged.
- Supply the actual three database identities/owners, restricted role/membership
  inventory, object/column/function/sequence ACLs and owner default privileges.
  Never paste credentials or account data into the review evidence.
- Approve a separate role profile and migration-owner execution identity for each
  database. Owner and operational secrets must not share a deployment identity.
  Study workers need separate primary/runtime and Learning credentials; operators
  need separate primary/Learning logins. Shared same-role producer boundaries
  must be accepted explicitly; do not claim unimplemented finer separation.
- Review backward compatibility for each immutable old/new API/worker image,
  including all legacy endpoints. Source readiness smoke tests in this PR are
  insufficient evidence for final image promotion.
- Provide backups, deletion receipts/replay, retained fences, restore rehearsal,
  maintenance scheduling, monitored credential revocation and an accountable
  approval record. Existing policy/consent/financial holds remain in force.

## Protected controller approval is a separate package

The installed reviewed primary controller allowlist ends at 021. It checks every
bundled filename/digest, including already applied files. An application image
containing 022-034 is rejected; merging a source PR is not migration approval and
must not be used to force that image through the controller.

A future controller change requires independent review of the entire exact
022-034 tuple, clone/replay/fingerprint evidence, credential separation, transaction
behavior, resource bounds and rollback plan, followed by separately authorized
controller installation. The Learning and provider databases require their own
independent explicit owner migration processes; the primary controller does not
apply SQL to them. This PR neither widens the allowlist nor marks any new digest
approved. Keeping an older compatible deployable image available avoids making
ordinary deployments depend on unapproved migration code.

## Proposed ordered rehearsal after separate environment authorization

1. Freeze new producers and leave every Beta/consent/Admin/activation flag off.
   Record all API/worker revisions and durable operation/fence/witness epochs;
   drain or fence in-flight work using the existing protected procedure. Never
   retry unknown paid work to obtain migration evidence.
2. Capture schema history, exact original SQL digests and minimum content-free
   row fingerprints for protected ledgers/counters/audit/consent/deletion records.
   Verify recoverable backups and deletion replay. Reject drift, history gaps,
   wrong database bindings, ownership mismatch or incomplete evidence.
3. Provision reviewed NOLOGIN capability roles **before** migrations; use
   separate restricted LOGINs with INHERIT TRUE, SET FALSE, no owner/other-role
   membership and no cluster-administrative attributes. Revoke PUBLIC database
   CONNECT/TEMP/CREATE and schema CREATE; grant only intended CONNECT/USAGE.
   Remove inappropriate owner default grants before new objects are created.
   Do not attempt to cure an unknown polluted database by broad GRANT ALL.
4. With the independently approved migration package, run primary files in exact
   lexicographic order through 034 using the reviewed non-superuser owner.
   Execute pending primary files in one transaction under the migration lock.
   Preserve migration history and all business/evidence rows. The generic runner
   records names only; compare the pinned content digests before invoking it.
5. Independently install Learning 001-006 and provider canonical 001 with their
   reviewed owner identities. These are separate commits/transactions; there is
   no distributed DDL transaction. Partial success leaves all producers off.
   Do not start Study without primary 028/030 and Learning 005/006, or provider
   canonical admission without provider 001 and matching gateway/worker code.
6. Apply only the separately reviewed operational profile. Migrations skip grants
   for missing roles; creating the role later or rerunning a filename ledger does
   not fix them. A missing-role install needs its own reviewed capability repair
   and fresh certification, not deletion of history or table re-creation.
7. Verify the complete three-database schema tuple and restricted credentials
   using real login sessions. Reject missing/excess grants, direct protected
   table/sequence access, unsafe memberships/defaults, schema CREATE and cross-
   database CONNECT. Run actual old/new image and all-endpoint smoke tests.
   Current /api/ready and Study status alone do not provide this certification.
8. Prove 034 has zero participant authorizations/approvals and a blocking hold;
   verify v1 exclusion, aggregate holds, original 90/180-day deadlines, maintenance
   grants and immutable/deletion evidence. Schema installation must not seed
   legal approval, retrospective consent, Admin processing or activation.
9. Reconcile pre/post fingerprints without resetting any balances/evidence.
   Record independent approvals and exact test/image/manifest/credential-profile
   evidence. End the rehearsal with all gates closed and stop for review.

## Failure, rollback and revocation proposal

- Before commit, any primary SQL error must roll back the entire pending package.
  Investigate against a clone. Do not drop evidence to force success.
- After one database commits and another fails, preserve both histories and keep
  producers off. Repair forward under separate review; never fake a matching
  ledger or repoint the Learning URL to primary.
- After successful additive DDL, keep schemas on code rollback. Removing 034
  restores 033's unconsented processing selection and is unsafe. Never erase
  counters, consent/audit/deletion records, tombstones or uncertain liabilities.
- A legacy image that passes ordinary readiness can lack a Beta admission
  barrier. After any future enrollment, keep an enforcement-capable image and
  close admission instead of rolling back the barrier.
- Membership revocation prevents new inherited capability use in the tested
  SET-FALSE profile. Revoke CONNECT/LOGIN as appropriate, terminate operational
  sessions and drain/fence producers under a separately approved procedure.
  LOGIN/CONNECT revocation alone does not terminate existing sessions or undo
  already-running work. Rotate secrets without logging them; recertify exact
  role attributes/memberships and grants before reuse.

No command in this document is an authorized operational execution step.
