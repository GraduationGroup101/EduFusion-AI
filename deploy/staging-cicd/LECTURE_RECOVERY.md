# Lecture staging recovery proposal — operator approval required

This is a proposed procedure, not an installed recovery command or authorization.
Do not merge a fresh LectureScribe main commit before operator approval: the timer
can deploy a new SHA automatically after exact-SHA push CI succeeds.

## Evidence reviewed on 2026-10-31

Failed commit `014488c4bfaa150e69e9663e2447096715665342`, release
`f74d14fa7af349708942411161213639`, failed at `snapshot_existing_state` with
`lecture_snapshot_links_or_special_files_denied`; rollback was verified.
The current full service spec matches both the protected baseline and the saved
previous-service spec. The container is healthy; registry and referenced transcript
validation passes; no drain marker remains. Historical byte-for-byte integrity and
the original rejected entry are not established. A current filesystem inventory
cannot reconstruct that historical state.

## Minimal supported fresh-release route

The existing controller already permits a genuinely new canonical commit with
successful exact-SHA push-event CI. It refuses an existing attempt directory.
Preserve that behavior and all old attempt evidence. Do not rename/delete attempts,
change accepted receipts, rebaseline an unverified service, or retry the failed SHA.
No hold-clearing CLI or retry exception is introduced by this PR.

1. Review/merge this platform diagnostics PR through CI. Merging does not install
   the root-owned controller modules; installation is a separate approved action.
2. Obtain explicit operator approval for installing the reviewed snapshot module,
   a fresh reviewed LectureScribe release, and the staging-only configuration
   operation described below. Record the approved PR heads and prospective release
   scope before changing controller files/state or triggering deployment.
3. Install only the reviewed snapshot module via the established root-owned
   controller package process. Verify its hash and retain the prior module. Preserve
   policy, timer, unit sandbox, baselines and old attempts. A reviewed new LectureScribe
   commit must contain a legitimate release change; do not manufacture an empty
   commit merely to evade the failed-SHA gate. Revalidate main and push CI.
4. Use the existing private configuration-rollout adapter lifecycle under the global
   release lock, adapted/reviewed for exactly the four values in
   `lecture-runtime-limits.review.json`. This proposal JSON is not authoritative
   runtime configuration and is not automatically consumed. The adapter must preserve
   the full service spec/image, all other env, 209715200-byte download cap, saved
   Dokploy guards and secrets; no Dokploy env edits or native reload. It must use
   the installed drain/stop/cold snapshot/isolated reader/health/recovery helpers,
   exact-source/CI checks, and accept only the Lecture baseline after success.
   A concrete adapter package and its failure tests must be reviewed before execution;
   this PR does not claim that package is ready or add a new deployment controller.
5. Require healthy convergence, effective container values, unchanged unrelated
   service specs, protected baseline validation, retained evidence and a natural
   controller poll verifying accepted runtime. Make no provider request for acceptance.
6. On rejection, preserve `lecture-snapshot/rejection.json` (or the adapter's snapshot
   directory equivalent), containing only relative path, type and rejection phase.
   The generic public error stays unchanged. Fail closed, verify full-spec rollback
   and owned marker removal, retain all evidence, and stop without another retry.

## Approval boundary

Before execution, the operator must approve the exact installed module revision,
fresh LectureScribe release revision and reviewed configuration-adapter package.
Approval to prepare this PR does not approve those execution actions. Until those
artifacts are identified/reviewed, deployment readiness is conditional.

## Diagnostics

Source inventory now rejects multiply-linked regular files explicitly, in addition
 to all existing special-file/link checks. Archive-entry checks remain intact.
`rejection.json` is written through the existing private JSON writer (0600) into the
private snapshot directory. It never reads file contents or records link targets.
A diagnostics-write failure also aborts the snapshot and enters existing recovery.
