# Lecture staging configuration package: review and approval required

This supersedes the earlier fresh-application-release proposal. A new application
revision is NOT required for environment-only settings. This operation preserves
the accepted image/commit and does not call process_target, build an image, retry
014488c4, clear a hold, modify accepted source receipts or remove attempt evidence.
The image-deployment hold remains after configuration acceptance; removing it is a
separate future task requiring a genuine reviewed release or reviewed recovery design.

## Artifacts

- lecture_snapshot.py: PR #65 private rejection diagnostics; install only after approval.
- lecture_limits_engine.py: existing one-shot rollout lifecycle restricted to four env values.
- lecture_limits_operator.py: global release lock, root-private backups, exact accepted
  image provenance and successful push CI, pinned observed main, installed module/evidence
  fingerprints, full spec/env verification and compare-and-swap Lecture baseline acceptance.
- lecture_limits_artifacts.json: exact accepted revision/image and expected installed
  hashes (snapshot hash is the proposed replacement). Existing failed-attempt files
  and accepted receipt are fingerprinted and must remain unchanged.
- test_lecture_limits.py: failure injection and operator gate tests.

The authoritative configuration remains the full Swarm service spec protected by
its Lecture baseline. The JSON proposal is not auto-consumed. Dokploy environment,
replica-zero and Auto Deploy=false guards remain unchanged.

## Minimal approval sequence

1. Require green PR #65 CI, review the immutable PR head and package SHA-256. No merge,
   installation or state changes are authorized by package preparation. The current
   frontend dependency audit failure is a blocker, not grounds to skip that gate.
2. Explicitly approve merging that reviewed head and installing ONLY lecture_snapshot.py
   with its manifest hash, preserving the original root-owned module. Approve staging
   the package into a new root-owned 0700 directory under
   /var/lib/edufusion-staging-cicd/config-rollouts/lecture-limits-<unique-id> and running
   `python3 -B <directory>/lecture_limits_operator.py prepare <directory>` under the
   existing operator security sandbox/global lock. Preparation writes private backups
   and a plan but does not mutate the service. Do not run it before this approval.
3. Review the private generated plan, hashes and full original/candidate spec delta.
   Approve that exact plan SHA-256 for ONE configuration attempt. Execute under a
   transient oneshot with the existing configuration adapter sandbox using:
   `python3 -B <directory>/lecture_limits_operator.py execute <directory> --approved-plan-sha256 <SHA256>`.
   Preserve ProtectSystem=strict, ProtectHome, NoNewPrivileges, PrivateTmp, UMask=0077,
   resource/time limits and controller network restrictions. Writable paths are the
   existing controller state/backups/lock, exact Lecture volume and Lecture baseline
   directory, as required by the existing config adapter; no code/policy writes.
4. Verify effective 7200/60/6/3, 209715200-byte cap, health/convergence, exact env/spec,
   unchanged unrelated services, baseline and retained attempt fingerprints. The
   natural timer remains active but will still report the original held image SHA;
   do not claim that hold was cleared. No provider requests or AI tests are needed.

No new application commit or empty commit belongs in this sequence. If main, accepted
image, installed artifacts or evidence advances, stop and review a new package.
The pre-existing same-SHA image retry guard is deliberately unchanged. The explicit
configuration-only operation while that image attempt is held must be included in
operator approval; it is not automatic authorization to deploy the held image.

## Failure handling and residual uncertainty

The original rejected entry and historical byte integrity remain unknown. Current
baseline/rollback spec and registry/reference validation passed in prior read-only
checks. Use the installed drain, stop, cold snapshot, isolated read-only reader,
health and recovery helpers again at execution. A rejected entry is saved privately
as snapshot-directory/rejection.json with relative path, type and inventory/archive
phase. Keep the generic public error. On failure, fail closed, retain the one-shot
maintenance record and all evidence, verify rollback and stop without another retry.
No live data is restored from an older snapshot. Foreign spec/baseline/marker drift
blocks recovery instead of overwriting another operator's changes. Admissions release
is the commit point; an interruption after release never restarts an admitting service.
