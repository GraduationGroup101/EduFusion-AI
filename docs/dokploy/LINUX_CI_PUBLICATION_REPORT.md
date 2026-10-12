# Controlled review publication and Linux CI — 2026-10-12

Only the three authorized review branches were pushed. Main branches were not changed. No PR was merged, image published, deployment/migration triggered, secret retrieved/rotated or production setting modified. Lecture and Chat remain unpublished. The user's later instruction not to push more commits is respected: additional coverage below is LOCAL ONLY.

## Exact publication and remote results

| Repository | Published/tested full SHA | Branch | Container CI | Existing CI |
|---|---|---|---|---|
| GraduationGroup101/EduFusion-AI | 8fbcfb47ca979a19220b29a3e8b91d61029b61c0 | [review branch](https://github.com/GraduationGroup101/EduFusion-AI/tree/codex/dokploy-staging-preparation) | [38253942679](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/38253942679) PASS | [38253942695](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/38253942695) PASS |
| nezarYousef/EduPredict | 0d38aaba0912998d33053fe8365c69e1f6ba22e7 | [review branch](https://github.com/nezarYousef/EduPredict/tree/codex/dokploy-staging-preparation) | [38253949270](https://github.com/nezarYousef/EduPredict/actions/runs/38253949270) PASS | [38253949137](https://github.com/nezarYousef/EduPredict/actions/runs/38253949137) PASS |
| nezarYousef/question-generator-ai | 2ba7c4676d0623ab459991d83deb157071f8aca9 | [private review branch](https://github.com/nezarYousef/question-generator-ai/tree/codex/dokploy-staging-preparation) | UNVERIFIED: [Actions](https://github.com/nezarYousef/question-generator-ai/actions) inaccessible through connector | UNVERIFIED |

Git transport verified the exact published SHA for each branch. Local HEADs were exact and clean before publication, and remotes matched the approved repositories. Every new commit blob relative to merged-main baselines was screened; no credential/key/private export/backup/student-data artifact was found. Existing history is not globally certified by this delta assessment.

No draft PR was needed to trigger the observed CI: both workflows run on push to this exact branch. No draft PR was created merely to duplicate successful runs. The Quiz workflow source has the same push trigger; lack of run access is not evidence that no run exists or that a PR is necessary.

## Confirmed remote verification

All observed jobs ran Ubuntu 24.04. EduFusion production backend, frontend and migration images built. Internal disposable PG18, backend and frontend reached healthy state; SPA deep links, API proxy, image revision, unavailable-schema readiness, unauthenticated request rejection and forged-origin WebSocket rejection passed. The schema remained empty after application startup, and the migration image refused default execution. Qdrant wrapper built and passed non-root health. Optional study-worker build was intentionally not requested and remains UNVERIFIED.

EduFusion existing CI passed lint/build, 279 backend tests, 176 frontend tests, 15 study-worker Python tests and production dependency audits with zero reported vulnerabilities. This does not erase separate default-branch Dependabot alerts reported during push; those alerts require triage of scope/dev/transitive dependencies.

EduPredict production and derived test images built. All 149 tests passed inside the runtime dependency set. Existing CI passed 149 tests and 120 original-versus-refactored cases with identical feature DataFrames, raw probabilities, full responses and batch output. Model SHA-256 remains 29dcd923ff9024a9966f84c8c9f5ff5fca71d0f6daf94d75fc498a9d2ae35757. There was one non-failing warning. Actual Uvicorn CMD + PG18 readiness/resource sampling is additional prepared coverage, not claimed as run by the published workflow.

No observed Docker build/runtime failure required repair. Missing coverage was prepared locally rather than weakening existing tests or claiming unexecuted checks passed.

## Production publication safety observed

Fresh connected Render settings: frontend/main/autocommit/previews Off; backend/main/auto Off/previews Off; Predict/main/autocommit/previews Off; Quiz/main/auto Off/previews Off. No reviewed push matched these deployment branches. Active review-branch workflows have no deployment, image push or production migration step; dormant Dokploy release files remain disabled. Scheduled production maintenance workflows were not dispatched.

After publication, the latest connected Render deployments remained:

| Service | Deployment ID | Live source SHA |
|---|---|---|
| EduFusion frontend | dep-db595eivcj2c73efilsg | 202e095c9ceaa937899ec4bad72a060bd7113492 |
| EduFusion backend | dep-db0vn1dg1s2s73fsmje0 | 8475d0e4f98f52bd5f5ce71d2f1c8cf9651a15e4 |
| EduPredict | dep-db5957avcj2c73efigr0 | b92197d1851e514c901176a94762836495698d8f |
| Quiz | dep-db4j90mi0phs73ct0jk0 | d357100c56a7f3491b3265330bbfb8b1aa4de6b3 |

Both EduFusion Vercel projects returned zero deployments for codex/dokploy-staging-preparation. Their latest production IDs remained dpl_8VkdhPX5iLbbQ68Gn7KMavxQMacy (backend) and dpl_8ZtTjX27LVQNj9ToTFnjh8SAg85m (frontend). Exact branch false exclusions were revalidated in root/backend/frontend vercel.json; unrelated/main settings remained unchanged. This is observed connected-account evidence, not a claim about unknown external hooks. Current mixed-version production recovery remains separate and incomplete.

## Quiz access blocker

Git push used existing local Git authentication. gh version 2.97.0 exists but gh auth status exits 1 with no authenticated host. The exact requested gh run list command exits 4 requesting authentication. GitHub connector repo metadata/Actions reads return 404, and browser access fails its request-header policy before navigation. No credentials were extracted from Git's credential manager or requested in chat.

Minimum setup: the user completes gh auth login --hostname github.com --git-protocol https --web locally with repository/Actions read access. Then rerun:

    gh run list --repo nezarYousef/question-generator-ai --branch codex/dokploy-staging-preparation --limit 20 --json databaseId,workflowName,displayTitle,event,status,conclusion,createdAt,headSha,url

Match headSha to the published full SHA above, inspect both workflows/jobs/logs, and report native OCR/PDF/service-auth results. A failed/inaccessible read cannot be counted as green CI. No workflow was changed merely to force a green result, and no more pushes occurred after the user's restriction.

## Lecture and Chat investigation

Both branch heads remain local: Lecture 79e718fb9a6a95f66861354876fceb7006f78a8a; Chat 9547285e78f1b83976fa6918c88cda51ce508c4d. Actual services are absent from the authorized Render workspace. The connected Vercel chatbot project targets a different fork. The actual Basem repository's merged commit has a failed Vercel status pointing to https://vercel.com/basemdaqarem/final-iug-chat-bot/CVzwQst7GqeT7wogvkKAH2rpKNso; this confirms another hosting integration exists but does not expose current trigger settings. Lecture has no combined commit statuses; absence is not proof that hosting is disconnected. Source Render configs alone do not establish live preview/hook state. Publication remains BLOCKED for both.

Lecture browser evidence: full suite previously reported 478 passed, 165 passing subtests, 8 skipped, one timeout and three reader setup errors. Four affected cases passed in isolation. A new instrumented synthetic check reached ready=1 in English (6.55s) and Arabic (6.83s), rendering all three expected diagrams and two equations with no recorded network failures. That diagnostic intentionally omitted fixture image files and reported marked missing-image placeholders; it is not a complete PDF acceptance result. No renderer/test source changed, no retry/sandbox bypass was introduced, and the intermittent root cause remains UNVERIFIED. External blocking scripts/CDN/font loading and unbounded asset readiness are hypotheses for future reproduction, not established causes.

The machine has WSL default version 2 but no distribution and no Docker executable. It has approximately 7.76 GiB physical RAM, 8 logical CPUs and 1.13 GiB free RAM at inspection. A dedicated Ubuntu/Engine setup and safe filtered-source validation runner are prepared in ISOLATED_LINUX_VALIDATION.md and deploy/scripts/validate_unpublished_providers.sh. No distribution, Docker, paid host or Dokploy was installed. Current memory cannot meet the proposed build-headroom budget. Use an existing authorized disposable Linux machine or separately approve a suitably resourced local setup.

## Measured resources and sizing

| CI fixture | Idle snapshot memory | CPU snapshot |
|---|---:|---:|
| EduFusion backend | 38.41 MiB / 1.5 GiB ceiling | 0.00% |
| Frontend Nginx | 3.391 MiB / 256 MiB ceiling | 0.00% |
| Empty PG18 | 29.64 MiB / 512 MiB ceiling | 5.85% |

These are single idle samples from synthetic GitHub-hosted containers, not peak process RSS, concurrent exam/media/RAG load or production PostgreSQL cache budgets. Container workflow elapsed times: EduFusion 64 seconds and Predict 46 seconds, including setup/build/tests; they are not universal build estimates. Provider peak memory, image/storage size and full state sizes remain UNVERIFIED. Additional sampling steps are local-only pending approval.

Retain provisional 8 vCPU / 32 GiB / 400 GB NVMe, Ubuntu 24.04 amd64, hosted AI modes. Do not reduce sizing from these idle samples. Core resource ceilings still total 14.75 GiB, with OS/Traefik, caches, restore/media bursts and spare capacity budgeted separately. 8–12 GiB free RAM and 40–60 GB scratch for a serialized host build remain assumptions. Local models/GPU and optional workers need separate measurement. VPS_SIZING.md records the current distinction between estimates and observations.

## Updated readiness matrix

| Component | Current verdict | Remaining acceptance |
|---|---|---|
| Frontend | Linux core gate PASS | Final TLS/proxy/real WSS and integrated synthetic flows |
| Backend + Oral Exam | Linux core gate PASS | Restored/schema readiness, full proxy/reconnect/drain/integration and operational boundaries |
| EduPredict | Linux build/tests/numerical parity PASS | Real production-process readiness/PG18 smoke and measured concurrency |
| Quiz | BLOCKED: remote results UNVERIFIED | Authorized CI read; OCR/PDF/build/auth outcomes; production-process smoke |
| Lecture | BLOCKED, unpublished | Hosting triggers, sandbox/PDF Linux, intermittent browser cause, state recovery |
| Chatbot | BLOCKED, unpublished | Actual hosting triggers, Linux build/auth, Mongo/Qdrant/export/recovery compatibility |
| PostgreSQL 18 | Synthetic startup PASS | Durable-volume replacement coverage, protected Linux restore and authorized schema verification |
| Qdrant | Linux image/health PASS | Source-compatible version/collections/vector profile and restored-state verification |
| MongoDB | Prepared, UNVERIFIED | Linux runtime, ACLs, source-version compatibility and isolated restore |
| Optional workers | BLOCKED | Explicit activation scope, packaged models/dependencies/provider adapters and resource parity |

Complete five-tool Dokploy staging remains NO-GO. Phase 0 stays operationally incomplete; Astra Phase 2/3/6 work was not started.

## Local-only follow-up coverage

Prepared and syntax/guard/config checked, but NOT published or remotely executed:

- Main: disposable three-service Compose fixture; inspect actual internal network/no host ports/ceilings; verify PG18 named-volume data survives container replacement after empty-schema boot assertions; image-size measurements.
- Predict: real production CMD, loaded-model health, disposable PG18 readiness, synthetic service-key/foreign-student rejection and idle resource/image size.
- Quiz: real production CMD, health, pre-upload rejection and authenticated validation-only request that creates no files and invokes no AI; idle resource/image size.
- Unpublished providers: isolated Linux runner/guide with synthetic tests and no registry publication, production secrets/data or historical state imports.

All new local deployment guards, production Compose validations and workflow Actionlint passed. Bash syntax and Python compilation passed; the disposable Compose fixture also resolves with synthetic image names. These do not prove the unexecuted follow-up runtime checks. Local commit IDs differ from published/tested SHAs; remote evidence above applies only to the published commits. Exact local follow-ups can be found with git log and reviewed separately before any additional push.

## Next approval checkpoint

1. Complete local gh authentication and verify Quiz's two exact-SHA runs. Keep Lecture/Chat unpublished.
2. Separately authorize the local follow-up coverage commits to the same three review branches, then require both existing and container CI at those new exact SHAs. This step is currently blocked by the user's no-more-pushes instruction.
3. Decide the Linux validation host: an existing authorized machine, or a separately approved Ubuntu 24.04 VPS purchase with provider, region, cost ceiling, 8-vCPU/32-GiB/400-GB capacity, operator SSH/firewall and backup destination. Procurement authorization is separate from deployment authorization.
4. Authorize only an access-restricted, synthetic Dokploy staging environment with selected source/image digests, preserved-volume inventory, credentials generated for staging only, processing scope, validation/rollback plan and manual deploy controls. No production DNS/data/providers or auto-deployment connections. Do not call the entire platform ready until all enabled components pass integration and recovery.

Render PostgreSQL expires October 28, 2026 at 19:34:52.070797 UTC. Maintain the October 21 continuity decision / October 26 verification margin. The verified encrypted snapshot was untouched. Recurring encrypted off-server backups, independent checksum verification, key custody, provider-state recovery, monthly restore practice and expiry continuity are still operational gates. If gates cannot pass in time, a separately approved continuity extension is safer than rushing cutover.

## Evidence and official sources

Machine-readable runs/deployment comparisons: linux-ci-evidence.json. Prior baseline/path inventory: publication-evidence.json. Synthetic browser diagnostic logs and full new-commit screening are retained outside Git under the local linux-publication-2026-10-12 evidence directory.

[Vercel branch exclusions](https://vercel.com/docs/project-configuration/git-configuration), [Render previews](https://render.com/docs/service-previews), [WSL installation](https://learn.microsoft.com/en-us/windows/wsl/install), [Docker Ubuntu installation](https://docs.docker.com/engine/install/ubuntu/).
