# Test execution evidence and limits

> **Historical readiness review at the recorded revisions.** Preserve its findings and NO-GO evidence; it does not establish today's deployment state. [Current architecture](../current-architecture.md) supersedes the old Witness/local-model requirements with the owner's hosted-API/PostgreSQL replacement decision, while explicitly retaining the incomplete/unmerged status. This update grants no launch approval.

Source under review is EduFusion `01c72e212ad70b779f73b78b59b9642c3aec3c9b`
and provider `42ac7011e1baa2645df15361765fd377d0c0a999`. Documentation commits
change neither executable application code nor test assertions. Final review-PR
checks must also be green at its exact final head; the PR body records that head
and run IDs. A green EduFusion job does not erase the provider failure below.

## Fresh local observations (2026-11-09)

| Command / scope | Observed result | Interpretation |
| --- | --- | --- |
| `npm run check` | Lint completed; backend observed 408 tests, 353 passed, 55 failed, zero skipped; chain stopped before frontend/build. | Host WebAssembly/array-buffer allocations and paging-file failures prevented multiple PGlite hooks. Not a passing run or demonstrated product defect. Full Linux CI is required. |
| `python -m unittest discover -s services/lecture-study -p 'test_*.py'` | 20 passed | Mocked Python admission/engine suite; no real inference. |
| `python -m unittest discover -s deploy/staging-cicd -p 'test_*.py'` | 75 run; 3 failures, 2 errors, 2 skipped | Low free disk produced `lecture_snapshot_insufficient_space` before expected archive paths. Record failed host run; Linux CI must supply complete evidence. No controller was run against a deployment. |
| Provider: `python -m pytest -q tests/test_beta_video.py tests/test_canonical_transition.py` | 27 passed, 14 failed, 2 skipped | Global host FastAPI/Starlette/httpx differ from provider's pinned CI requirements; TestClient rejected `client`. PostgreSQL cases lacked local TEST_DATABASE_URL. No global packages were changed to mask this. |
| `node docs/readiness/probes/client-isolation.cjs` | Executed in installed Chrome; all four observations in OBSERVATIONS.json | Confirmed unsafe client behavior S-01. Exit zero means probe ran, **not** that isolation passed. No HTTP API/provider request. |
| Git base/head ancestry checks | All 14 primary and both provider edges are ancestors | Read-only git inspection; exact graph in metadata JSON. |

Local logs are intentionally not committed wholesale: they include machine paths
and repetitive diagnostics and are not needed to expose credentials or user data.
Their SHA-256 values, command results and the synthetic observation are preserved
in OBSERVATIONS.json. No failing test was weakened, removed, skipped or rewritten.

## Provider fresh CI — FAIL

[Run 42388944648, fresh test job 129387581091](https://github.com/GraduationGroup101/LectureScribe-AI/actions/runs/42388944648/job/129387581091)
was rerun at the pinned provider commit using pinned CI requirements and
PostgreSQL 18, not the host Python installation.

- PDF language regression step: **15 passed, 10 subtests passed**.
- Complete test step: **802 passed, 1 failed, 3 skipped, 209 subtests passed**.
- Failure: canonical-transition UI poll dereferences a document that has not yet
  loaded. Exact error and source rationale are recorded as S-05. This requires a
  separate provider test repair, not a paid call or a production rollout.
- Latest CI container-image smoke job **129387585496** passed. It only builds and
  runs a Docker container on the GitHub runner; it is not staging deployment or
  migration approval.

Three explicit suite skips remain:

1. `tests/test_visual_notes_phase5.py:182`: real L01/L08 artifacts are not in git.
2. `tests/test_visual_notes_phase5_review.py:929`: optional pdfminer.six unavailable.
3. `tests/test_visual_notes_v2_regression.py:43`: a real video artifact directory is
   absent. No real participant artifact was fetched to satisfy these checks.

Historical first-attempt provider success (803 passed, 3 skipped) is historical,
not replacement evidence for the fresh failure. The failing run must remain visible.

## EduFusion complete CI

Historical accepted base [run 42681058602](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/42681058602)
is associated with #79, not a fresh run on this documentation branch.

The new Draft PR triggers the unchanged `.github/workflows/ci.yml`:

| Job | What it actually verifies |
| --- | --- |
| `verify` | Lockfile install, lint, full backend/frontend unit/integration tests, frontend production build, Python Study/controller tests and production dependency audits. |
| `beta-postgres` | All 13 Beta integration files against PGlite and PostgreSQL 18. Disposable random database per suite; Study has a second independent Learning Database. No remote DSN or participant data. |
| `beta-browser` | All 37 Chromium tests, real React with intercepted API fixtures, four Arabic/English and 360/1280 combinations per major UI group, axe/keyboard, refresh/concurrency, account switches, archives, suppression and recovery. |

Fresh [run 42690565964](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/42690565964)
passed all three jobs for documentation head
`c74225d1f6e1e89074ee1441aab3d5ec301c5080`:

| Job | Actual result |
| --- | --- |
| [verify / 129408893688](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/42690565964/job/129408893688) | Lint; **640 backend tests**, **359 frontend tests / 40 files**, production build, **20 Python Study + 75 controller tests**, all passed; both production npm audits zero vulnerabilities. |
| [beta-postgres / 129408893308](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/42690565964/job/129408893308) | **498 passed, zero failed/skipped**, including separate primary/Learning PostgreSQL databases. |
| [beta-browser / 129408894250](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/42690565964/job/129408894250) | **37 passed**, full existing browser suite, no retries or quarantines. |

GitHub checks use synthetic PR merge snapshot
`c63377a9db2484116c42753c8baa59cb3d05e1cc`. Its tree
`ea211218a11bc61f1f0cdb7cea41bac230696d16` was verified identical to the
documentation head's tree. This is a CI test snapshot, not a merge into a branch.
The subsequent evidence-only commit must pass its own three checks as recorded in
the final [Draft PR #80](https://github.com/GraduationGroup101/EduFusion-AI/pull/80)
body/checks. No final result is inferred before those checks complete.

Additional local production `npm audit --omit=dev --audit-level=high --json` runs
for backend and frontend both returned zero vulnerabilities. Git push separately
reported default-branch Dependabot alerts (6 high, 11 moderate, 1 low); these are
not a version-specific assessment of the stacked head. Their complete disposition,
Python dependencies and container/system CVE inventory were not independently
certified in this review. Do not treat the two npm production audits as a complete
supply-chain security certification or change unrelated dependencies in this audit.

## What these runs do not establish

No single complete browser→real Express→separate Python Study worker→mocked
provider environment has been assembled. Browser API fixtures and backend route
tests are separate evidence. No real OAuth, SMTP, paid output, microphone latency,
provider invoice, restricted production credential, restore/deletion replay,
independent witness service or external audit anchor was tested. Physical mobile,
screen-reader, Firefox/WebKit and independent language review remain untested.
Those gaps are explicit rows in ACCEPTANCE_MATRIX.md, not silently passed.
