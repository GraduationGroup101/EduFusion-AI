# Guarded EduFusion staging deployment controller

Prepared code, not a claim of an installed or accepted pipeline. Parent must run the live broker/target checks and install the reviewed policy. All targets in `policy.review.json` deliberately start disabled. No deployment or GitHub mutation was performed by this subtask.

## Why this lifecycle

The current LectureScribe service cannot safely use ordinary Dokploy Reload: its saved replicas=0 guard exists because Dokploy's generated spec does not represent all accepted security fields. The controller retains the actual service specification and changes only its immutable image. It never replaces databases, volumes or networks. The Chatbot adapter runs only `compose up --no-deps chatbot` and verifies that Mongo/Qdrant container IDs stay unchanged.

Root owns the controller/policy/baselines outside all source checkouts. The GitHub app private key remains in Dokploy. `github_app_token.py` reads it in memory and signs inside the Dokploy container, then requests a one-repository read-only token with Contents/Actions/Metadata read. The token never appears in a shell argument, repository, build context, disk file or journal. `--check` prints safe permission metadata only; do not run the normal token command interactively.

Each minute, a systemd timer checks canonical refs. An eligible push must have successful **push-event CI for that exact SHA**, workflow path, repository and branch; PR checks or an older green attempt cannot satisfy it. The ref and checks are revalidated after building and before activation. A failed attempt is retained and not retried automatically for the same commit. This is polling, not a webhook: normal detection latency is up to roughly one minute after CI, plus sequential build/verification time.

CI that is not yet successful leaves that commit unattempted and does not block independent targets later in the polling cycle. Acceptance requires Swarm's update state to be `completed`, exactly one desired/running task and container on the expected immutable image, and three consecutive healthy smoke samples. An already accepted SHA is rechecked against its image provenance, runtime health and reviewed configuration baseline; drift is reported without rebuilding, re-pinning or deploying.

The root service uses one global nonblocking lock across repositories. It builds reviewed fixed Dockerfiles from a bounded GitHub source archive without runtime secrets. Archives cannot contain symlinks, hardlinks, traversal, devices, duplicate paths or multiple roots. Only main (or the verified Chatbot canonical default) is eligible. Private GitHub account plan limitations still prevent server-enforced branch protection on the private repositories; the controller's release gate is not a substitute for merge protection.

## Files

- `guarded_release.py`: CI/source validation, bounded builds, provenance, Swarm/Compose promotion, probes and verified rollback.
- `github_app_token.py`: short-lived least-privilege GitHub app broker. `--check-contents` diagnoses whether the app can mint only Contents read and whether Actions access returns 403.
- `dokploy_pin.py`: compare-and-swap saved staging image/status only after successful activation, with private root backups. No Reload, environment, replica or Auto Deploy mutation. The actual service remains managed under the existing Dokploy application/Compose identity.
- `public_smoke.py`: fixed public HTTPS and anonymous auth checks, no AI or academic reads.
- `policy.review.json`: six reviewed targets, all disabled pending installation/review. Lecture/Chatbot legacy gates are false.
- systemd service/timer: bounded serial polling, no public webhook ingress, no privileged GitHub Actions runner.
- `test_guarded_release.py`: 19 offline tests for CI trust/independent waiting targets, archive safety and build-directory permissions, immutable image/source policy, Swarm convergence, accepted-runtime drift detection, ambiguous-update recovery, preservation and rollback drift denial.

## Install sequence for the parent operator

1. Verify the GitHub app broker `--check` for each eligible repository. A 422 at `mint_contents_and_actions_token`, followed by `--check-contents` success and Actions probe 403, proves that the GitHub app needs **Actions read** permission approved/installed. `--check-app` returns the current App permission manifest/public owner URL only. `--check-checks` diagnoses whether the alternative Checks permission exists, but Checks alone does not replace the exact Actions push-event provenance gate. Do not silently switch to the broad CLI personal token. GitHub app installation access to each repository must also be confirmed.
2. Inspect `policy.review.json` against the live accepted target IDs/build paths/ports/users. Confirm EduPredict's Dockerfile context and readiness port against its actual image. Never enable a target whose legacy production connection remains unverified. Keep ordinary Dokploy Auto Deploy false; the controller is the safe equivalent automated lifecycle.
3. Place the four programs in `/usr/local/lib/edufusion-staging-cicd/`, owned root:root and not group/world writable. Place policy and baselines in `/etc/edufusion-staging-cicd/` mode 0700. Create `/var/lib/edufusion-staging-cicd/builds` and `/var/backups/edufusion-staging-releases`, mode 0700. Preserve a private source/configuration inventory and the existing image rollback references.
4. Capture one baseline at a time with `guarded_release.py --capture-baseline --target NAME`. This only fingerprints the existing service or Compose configuration. Retain a separate full private baseline backup. Do not capture an unreviewed broken service as accepted.
5. Set enabled=true only for the eligible targets; do not turn on Lecture/Chatbot until the user clears their legacy connection gates. Lecture also needs an idle/no-pending-callback check and a consistent state snapshot before its first automatic replacement; add/verify that snapshot hook before enabling it. The supplied adapter currently only checks idleness and therefore **Lecture must remain disabled** until the snapshot step is integrated.
6. Run the controller once with a single eligible target and verify the accepted receipt/current digest, source label, full-spec preservation and saved Dokploy image pin. Install/start the timer only after this live test succeeds.
7. Validate a safe main commit through CI and the timer. Inspect root-only attempt/build/receipt files and public/auth smoke. Recheck Render/Vercel active production deployment IDs remain unchanged.
8. Do not call the pipeline complete until this real main-push acceptance has passed. Keep running digest/source receipts and preceding images/specs for rollback. Do not prune images or delete failed attempts/backups.

## Limits and review notes

- The private application backup files contain environment values and must remain root-only. Build output is also private and never printed to the journal because source-controlled build output cannot be assumed secret-free.
- This controller updates saved Dokploy image/status metadata but does not create fabricated Dokploy build/deployment history rows. Source, immutable image, build logs, acceptance and rollback receipts live in the root controller state. If a complete native Dokploy history entry is required, add a supported explicit deployment-record API integration and test it; do not claim metadata pinning is a native Dokploy build receipt.
- An activation failure, including an ambiguous Docker update response, restores or verifies the exact preceding spec/image and saved image pin only if no operator/configuration drift occurred. Rollback refuses to overwrite any third image. `rollback_completed` is accepted only while verifying recovery of the old image, never for candidate acceptance.
- No data migration, role change, provider request, store restart or storage cleanup is part of automated smoke. Deployments with incompatible persistent-data formats require a separate reviewed plan; do not use a generic image rollback to assume database reversibility.
- Exact same-SHA CI can be pending immediately after a push. The timer will recheck later without building; an already attempted failing build/runtime requires explicit review before a retry of that SHA.

## Validation performed

Local Python 3.11 syntax validation succeeded. The **19** offline controller tests passed on 2026-10-24, with the POSIX directory-mode test skipped on Windows pending Linux validation. No live token value, production environment or student record was printed. Live installation, token permissions, main-push trigger and native Dokploy history remain parent integration/acceptance work.

Primary source reference for existing GitHub app fields/signing behavior: Dokploy v0.30.8 [`github.ts`](https://github.com/Dokploy/dokploy/blob/v0.30.8/packages/server/src/utils/providers/github.ts), [`github` schema](https://github.com/Dokploy/dokploy/blob/v0.30.8/packages/server/src/db/schema/github.ts). The installed source-map inventory/source read confirms the same provider module paths.
