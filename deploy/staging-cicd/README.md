# Guarded EduFusion staging deployment controller

> **Current architecture index — 15 November 2026:** This remains the existing guarded OVH release process. See [current architecture](../../docs/current-architecture.md#ovh-topology-and-guarded-release) for provider/storage boundaries and [pilot status](../../docs/current-architecture.md#early-access-pilot-contract). Original installation/bootstrap instructions and dated test counts below are not a command to recreate infrastructure. The pilot spending replacement remains incomplete; no local generative LLM or Witness setup is intended.

Source for the existing guarded staging controller. `policy.review.json` is a
disabled review template, not the live policy. Preserve the six enabled live
targets, baselines, service specifications and native Auto Deploy=false guards.
For the Backend auth adapter, see
[Backend staging migrations](../../docs/operations/BACKEND_STAGING_MIGRATIONS.md).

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
- `backend_migrations.py`: opt-in protected PostgreSQL backup/isolated restore,
  reviewed transactional auth migrations, data preservation and prior-reader checks.
- `lecture_snapshot.py`: opt-in Lecture-only drain, explicit cold snapshot, isolated reader compatibility and full-spec recovery. It requires the app drain contract below and has no automatic old-image bootstrap bypass.
- `policy.review.json`: six reviewed targets, all disabled pending installation/review. Lecture/Chatbot legacy gates are false.
- systemd service/timer: bounded serial polling, no public webhook ingress, no privileged GitHub Actions runner.
- `test_guarded_release.py`: 19 offline tests for CI trust/independent waiting targets, archive safety and build-directory permissions, immutable image/source policy, Swarm convergence, accepted-runtime drift detection, ambiguous-update recovery, preservation and rollback drift denial.

## Original installation/bootstrap reference for the parent operator

1. Verify the GitHub app broker `--check` for each eligible repository. A 422 at `mint_contents_and_actions_token`, followed by `--check-contents` success and Actions probe 403, proves that the GitHub app needs **Actions read** permission approved/installed. `--check-app` returns the current App permission manifest/public owner URL only. `--check-checks` diagnoses whether the alternative Checks permission exists, but Checks alone does not replace the exact Actions push-event provenance gate. Do not silently switch to the broad CLI personal token. GitHub app installation access to each repository must also be confirmed.
2. Inspect `policy.review.json` against the live accepted target IDs/build paths/ports/users. Confirm EduPredict's Dockerfile context and readiness port against its actual image. Never enable a target whose legacy production connection remains unverified. Keep ordinary Dokploy Auto Deploy false; the controller is the safe equivalent automated lifecycle.
3. Place the controller, broker, pin writer, public probe and Lecture snapshot module in `/usr/local/lib/edufusion-staging-cicd/`, owned root:root and not group/world writable. Place policy and baselines in `/etc/edufusion-staging-cicd/` mode 0700. Create `/var/lib/edufusion-staging-cicd/builds` and `/var/backups/edufusion-staging-releases`, mode 0700. Preserve a private source/configuration inventory and the existing image rollback references.
4. Capture one baseline at a time with `guarded_release.py --capture-baseline --target NAME`. This only fingerprints the existing service or Compose configuration. Retain a separate full private baseline backup. Do not capture an unreviewed broken service as accepted.
5. Set enabled=true only for the eligible targets; do not turn on Lecture/Chatbot until the user clears their legacy connection gates. Lecture additionally requires `snapshot_adapter=lecture-cold-volume-v1`, the installed snapshot module, exact volume write allowance and a live-tested application drain contract. Its first transition from an older image without that contract must be a separately reviewed cold bootstrap; the automatic controller refuses that image before creating a marker or stopping the service.
6. Run the controller once with a single eligible target and verify the accepted receipt/current digest, source label, full-spec preservation and saved Dokploy image pin. Install/start the timer only after this live test succeeds.
7. Validate a safe main commit through CI and the timer. Inspect root-only attempt/build/receipt files and public/auth smoke. Recheck Render/Vercel active production deployment IDs remain unchanged.
8. Do not call the pipeline complete until this real main-push acceptance has passed. Keep running digest/source receipts and preceding images/specs for rollback. Do not prune images or delete failed attempts/backups.

## Limits and review notes

- The private application backup files contain environment values and must remain root-only. Build output is also private and never printed to the journal because source-controlled build output cannot be assumed secret-free.
- This controller updates saved Dokploy image/status metadata but does not create fabricated Dokploy build/deployment history rows. Source, immutable image, build logs, acceptance and rollback receipts live in the root controller state. If a complete native Dokploy history entry is required, add a supported explicit deployment-record API integration and test it; do not claim metadata pinning is a native Dokploy build receipt.
- An activation failure, including an ambiguous Docker update response, restores or verifies the exact preceding spec/image and saved image pin only if no operator/configuration drift occurred. Rollback refuses to overwrite any third image. `rollback_completed` is accepted only while verifying recovery of the old image, never for candidate acceptance.
- Backend's `postgres-auth-v1` adapter runs reviewed auth migrations before image
  promotion, following a verified encrypted backup/isolated restore. Other targets
  have no database migration step. Automated smoke makes no provider request,
  store restart or storage cleanup. Incompatible data changes are rejected;
  image rollback alone never establishes database reversibility.
- Exact same-SHA CI can be pending immediately after a push. The timer will recheck later without building; an already attempted failing build/runtime requires explicit review before a retry of that SHA.

## Lecture cold-snapshot adapter prerequisites

The companion app change must implement authenticated `GET /internal/deployment/status`, using the existing `X-Gateway-Key`. Its response, computed under `jobs_lock`, contains `drain_supported=true`, `draining` and nonnegative integer `active_jobs`, `queued_jobs`, `running_jobs`, `pending_callbacks`, `callback_deliveries`; active equals queued plus running. While `/var/lib/lecturescribe/.deployment-drain` exists, every `POST /jobs` path must reject under that same lock before cache reuse, deduplication, callback registration or new job writes. Legacy images returning 404 cannot be automatically deployed through this adapter.

The root helper publishes complete, fsynced marker JSON atomically without replacing an existing marker. It then requires two authenticated drain acknowledgements with all work/callback counts zero, scales only this exact full service spec to zero and verifies all task states and volume consumers have stopped. A paused or restarting volume consumer also blocks the barrier. This requires one Swarm manager/node and the exact existing local volume `edufusion-staging-lecturescribe-state`, mounted at `/var/lib/lecturescribe`. Preserve the saved Dokploy replicas=0 and native Auto Deploy=false guards; the live spec returns to one replica through this adapter only.

Before Lecture activation, the root unit needs its existing `ReadWritePaths` extended **only** with `/var/lib/docker/volumes/edufusion-staging-lecturescribe-state/_data`; otherwise `ProtectSystem=strict` correctly denies marker publication. Verify this allowance in the real unit namespace and preserve every other sandbox setting. Keep Lecture disabled until that reviewed unit change and the cold bootstrap are verified.

While stopped, the helper archives the entire existing volume, retaining UID/GID, and records a private checksum/manifest plus the previous full service spec. It bounds storage to 2 GiB/50,000 entries and requires free space for archive and reader copies. It checks the previous and candidate images against separate read-only snapshot copies, with network=none, non-root/read-only/capability restrictions, fixed resource limits, and provider/callback gates disabled. Only synthetic gateway keys are used; pending callback fingerprints are remapped in the copies to test outbox deserialization, while the original archive and live data remain unchanged. Only newly allocated, label/image-verified reader containers are removed.

All evidence and saved metadata are persisted before admission release. Marker release is the commit point; a later interruption never triggers an automatic stop of a now-admitting candidate. Before that point, failure restores the previous full spec only if the marker and service remain owned. After candidate activation, recovery first stops it, snapshots **current** data and verifies the old reader before restart. It never overwrites the live volume with an older archive. Incompatible current data, foreign images/specs or a replaced/lost barrier block recovery for operator review.

Lecture's explicit zero-to-one start passes `cold_start=True` to health verification, because Swarm may omit `UpdateStatus` for a cold start. This allows only the absent/null state in addition to completed, still requiring exact image/task/container convergence and three healthy probes. Ordinary rolling callers retain the completed-update requirement; rollback-completed acceptance remains a separate recovery-only flag.

Lecture alone has a ten-minute build limit; each snapshot or complete isolated compatibility pass is bounded to 150 seconds, idle drain to 60 seconds, service stop to 90 seconds and health verification to 150 seconds. This reserves recovery time within the existing 40-minute unit start budget; other four build limits are unchanged. The unit grants at most 15 minutes for graceful stop/recovery, covering the approximately 560-second recovery sequence plus bounded Docker API overhead. SIGTERM and Python interruptions enter recovery. SIGKILL, power loss or an unrecoverable host/filesystem failure cannot execute cleanup: inspect the retained `maintenance.json`, previous service, marker and snapshots and perform an explicit reviewed recovery before retrying. No automatic retry of an attempted commit is added.

## Validation performed

Local Python 3.11 syntax validation succeeded. The **48** offline controller/storage/pin/snapshot tests passed on 2026-10-24, with two Linux-only tests skipped on Windows pending Linux validation. This includes explicit cold-start status handling, atomic marker publication, drain acknowledgement, ambiguous update/interrupt recovery, third-image and marker drift refusal, receipt failure before admission release, post-release interruption, snapshots and no-egress read-only compatibility copies. No live token value, production environment or student record was printed. Lecture live bootstrap, actual app/host contract and unit-namespace acceptance remain parent integration work.

Primary source reference for existing GitHub app fields/signing behavior: Dokploy v0.30.8 [`github.ts`](https://github.com/Dokploy/dokploy/blob/v0.30.8/packages/server/src/utils/providers/github.ts), [`github` schema](https://github.com/Dokploy/dokploy/blob/v0.30.8/packages/server/src/db/schema/github.ts). The installed source-map inventory/source read confirms the same provider module paths.
