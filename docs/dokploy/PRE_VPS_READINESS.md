# Pre-VPS readiness — 2026-10-12

Verdict: **8GB restricted synthetic staging is a conditional target; complete staging runtime acceptance is BLOCKED. Production/provider migration is NO-GO.** Concrete low-resource manifests, bounded PDF/OCR admission and Linux CI are prepared locally. Nothing was pushed, merged, deployed, purchased, migrated, scheduled or changed in production. Astra phases/dependencies are preserved; this remains early Phase4 packaging.

## Branches and Linux evidence

All five local branches are codex/dokploy-staging-preparation. Full prior/local source references appear in local-followups.json and low-resource/sources.json. Main/predict/quiz published SHAs remain distinct from local-only followups. No new PR was opened; existing push triggers already ran CI.

| Repo | Published review SHA / state | Confirmed CI / next gate |
|---|---|---|
| EduFusion | 8fbcfb47ca979a19220b29a3e8b91d61029b61c0 | Container run38253942679 and source CI38253942695 SUCCESS; newer local profile/proxy/persistence checks unexecuted remotely |
| Predict | 0d38aaba0912998d33053fe8365c69e1f6ba22e7 | Container38253949270 and source38253949137 SUCCESS; 149 tests, 120 exact parity cases; new 512MiB runtime/PG smoke pending |
| Quiz | 2ba7c4676d0623ab459991d83deb157071f8aca9 | **UNVERIFIED**: Git ref confirmed; gh auth status exit1 and requested run-list exit4; connector404. No CI conclusion/run ID invented. OCR/PDF/image tests are prepared but not independently visible |
| Lecture | Unpublished; local candidate79e718fb9a6a95f66861354876fceb7006f78a8a plus local followup workflow | Publication safety still BLOCKED by incomplete hosting trigger visibility. Linux Chromium/native/state tests prepared; run through isolated Linux without pushing provider repo |
| Chat | Unpublished; local candidate9547285e78f1b83976fa6918c88cda51ce508c4d plus local followup workflow | Same publication/access blocker; synthetic auth image tests prepared; Mongo/Qdrant integration/state export not proven |

Fresh local checks:63 packaging/transport/config tests across the five repos passed;21 Compose manifests passed offline guards and synthetic resolution;all five container workflows passed actionlint (shellcheck/pyflakes unavailable);Python compilation and Bash syntax passed. No actual new Docker runtime test could execute locally.

Exact remote run links/results and earlier idle measurements: LINUX_CI_PUBLICATION_REPORT.md and linux-ci-evidence.json. They certify only their recorded SHAs/caps, not new unpublished files. Existing EduFusion source CI passed 279 backend, 176 frontend, 15 Python worker tests; no production dependency audit vulnerabilities in that run. Existing default-branch dependency alerts still require their separate scope-aware triage.

Quiz minimum setup: the user logs in locally using gh auth login --hostname github.com --git-protocol https --web. No token sharing or credential extraction. Then rerun gh run list --repo nezarYousef/question-generator-ai --branch codex/dokploy-staging-preparation --limit 20 --json databaseId,workflowName,displayTitle,event,status,conclusion,createdAt,headSha,url. Inspect jobs/logs with secret-safe filtering and require exact published SHA. A draft PR is unnecessary merely to trigger this branch's push workflow; lack of visibility is not proof of no runs. Any diagnosed fix remains local until separately authorized.

## Hosting publication blockers and safe alternative

Fresh Render workspace listing confirms main branch + previews OFF for connected EduFusion/Predict/Quiz, with backend/Quiz autoDeploy OFF; Lecture and actual Basem Chat are absent. The connected Vercel Chat project links to nezarYousef/Final-Iug-Chat-Bot-N, a different fork. Basem Chat's main SHA16e2a9b5c5c597ff4294e6a7caffe55d3852d149 still has a Vercel failure status linked to the Basem project, proving another integration exists. No current read-only trigger/preview or hook inventory is available for those providers through these accounts.

Lecture render.yaml declares main auto-commit deployment; earlier owner preview-OFF evidence is retained as historical, not fresh account visibility. Chat render.yaml source branch is codex/cluster2-reviewed; file configuration alone does not prove active hosting configuration. Lecture/Chat remote review refs are absent in fresh git ls-remote; mains are baab7ef488ff78e7cc10dc0398445a19a8196b38 and 16e2a9b5c5c597ff4294e6a7caffe55d3852d149. No push probe was attempted. Existing local Chat Vercel branch-specific exclusion passes source tests and matches official semantics; unknown integrations/hooks remain unverified. Explicit user restriction prohibits additional pushes regardless of these findings.

Practical alternative prepared: ISOLATED_LINUX_VALIDATION.md plus validate_unpublished_providers.sh, now at Lecture1536MiB/Chat640MiB, sequential code-only builds/tests, no hosted trigger, public ports, provider secrets or production state. Requires an existing approved Linux Docker host or separately approved WSL2/host setup; this Windows machine has no Docker engine or Linux distribution. Do not build on the waiting 8GB VPS; eventual GitHub builds need separately authorized publication/CI access, or another authorized Linux build machine. No paid resource or OS setup occurred.

## Lecture browser investigation

Fresh unchanged synthetic PDF/language/DOM suites: **37 passed, 12 subtests, one deprecation warning, 106.50s** on Windows. Prior broad suite had one failure/three errors despite isolated reruns passing; no root cause proven. Earlier instrumented EN/AR DOM probes loaded in6.55s/6.83s with no observed network failures, but deliberately omitted fixture images. Public Mermaid/KaTeX/fonts and readiness dependencies remain plausible contributors, not a confirmed explanation. Do not hide failures with retries, increased timeouts, skipped tests or disabled rendering.

Docker candidate includes Debian Chromium, Noto fonts, ffmpeg, Node, websocket-client, CHROME_PATH=/usr/bin/chromium, UID10001, 512MiB shm; ChromeSession uses normal sandbox and does not add --no-sandbox. Linux CI probes browser startup separately from synthetic PDF layout/fonts/math/diagram tests. Exact Ubuntu24.04 AppArmor/userns/seccomp compatibility, fonts/export fidelity and peak memory remain blocking acceptance checks. Retain stderr/network diagnostic metadata on failure without lecture content. Application renderer code was not edited.

## Measurements versus estimates

- Measured earlier Ubuntu idle CI: backend38.41MiB, frontend3.391MiB, empty PG18 29.64MiB. These are one-point idle samples, not workload peaks. Original limits were larger than the new profile.
- Measured current source PG footprint28,915,391bytes; public table/index footprint20,250,624bytes. Verified ciphertext1,301,139bytes, native dump1,199,641bytes; these sizes describe different artifacts.
- Estimated target caps:10 units sum5632MiB, leaving2560MiB at8192MiB total. CPU4vCPU, disk75GB remains user-selected conditional lab capacity. Provider/image/control-plane peaks and all provider-state sizes unknown. See LOW_RESOURCE_STAGING.md and budget.json.
- staging_resources.py is prepared to read explicitly named container limits, idle samples and lifetime cgroup counters plus host MemAvailable/diskfree, without reading env/logs. Run under future authorized staging/CI only. Capture build image sizes and heavy-job peaks; do not substitute current idle figures.

## State recovery and remaining tasks

Existing main PostgreSQL backup/independent copy/key custody/isolated restore evidence is preserved. Fresh metadata confirms13 migration ledger entries and no PR37 session columns. Full provider recovery remains BLOCKED: source Lecture/visual files/DB, Mongo, Qdrant and disk index export permissions, versions, byte counts, consistency checkpoints and independent restore evidence are not available. Synthetic lab volumes are permitted only after staging authorization and cannot replace production state. See RECURRING_RECOVERY.md for exact access matrix, encryption/independent copy/custody/restore steps and expiry decision.

Before first complete isolated stage:

1. Restore private Quiz CI visibility and inspect exact run/errors; no credentials retrieved.
2. Authorize only reviewed followup publication or an isolated Linux validation host; finish Lecture/Chat sandbox/PDF/auth and capped provider tests, source CI, PG18/persistence/topology checks at exact SHAs.
3. Review low-resource proxy Linux smoke: simultaneous synthetic PDF/OCR receives429, health/polling remain available, upstream401 and original headers/body preserved. This new job is local-only, not green remotely yet.
4. Approve immutable image publication/registry access and measure image storage/peaks. No VPS builds or auto-deploy/webhook activation.
5. When OVH stock is available, separately approve purchase/provisioning cost and isolated staging installation, pinned versions/network/volumes/access/data scope. Verify actual usable RAM/disk, then stores→providers→admission→backend→frontend with explicit synthetic schema preparation and no boot migrations.
6. Run target TLS/forwarding/WSS/reconnect, bounded combined workloads, OOM/persistence/restart and independent backup/restore/monitoring checks. No real academic/provider imports or paid provider calls without separate approval.
7. Decide PostgreSQL continuity byOct21 and verify byOct26. Deadline remains Oct28 19:34:52.070797UTC. If full approved migration gates miss the deadline, seek approval for an existing-Render bridge, not a rushed SaaS/schema change.

## Separate approvals needed

- Additional exact-SHA review-branch pushes/PRs (after fresh trigger checks); currently prohibited.
- Local WSL/Linux build host installation or use; no OS/daemon changes authorized here.
- Immutable private registry image publication/access and any quota/cost implications.
- VPS purchase/provisioning and Dokploy installation; later isolated manual staging deployment with explicit image/data/config/access scope.
- Staging-only secret configuration, synthetic store/schema preparation and any paid hosted-provider smoke calls.
- Native backup connection/uploader/alert/schedule and storage-retention policy; private identity stays off VPS.
- Source-provider export grants and writer-consistency/recovery operations; full-state replacement/cutover remains a later approval and Astra Phase5 gate.
- Temporary Render DB continuity if necessary. No production merge/migration/release/DNS change is included.

PR37 recommendation: keep unmerged and outside staging dependency. Exact two conflicts, additive migration013, limiter identity normalization and active-WebSocket revocation caveats are in PR37_REVIEW.md. No new identity architecture was implemented.


2026-10-12 remaining-provider follow-up: user selected tests-only and declined Windows WSL/Docker setup. Both provider branches remain unpublished. Focused reproducible browser/store checks and current publication/recovery blockers are in [REMAINING_LINUX_GATES.md](REMAINING_LINUX_GATES.md). The user reports Quiz Linux CI passed; no new independent Quiz verification or later local-HEAD certification is implied. No roadmap phase was advanced by test preparation.
