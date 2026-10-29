# Testing strategy execution and known limitations

## Suite organization

Backend tests use node:test and Supertest for route/contract behavior and isolated PGlite for SQL/query integration. Tests cover credentials and Google migration, cookie sessions, origins, academic ownership, scenario isolation, canonical chatbot documents/history, deadlines, lecture storage, learning queue and oral ingestion/model/voice/lifecycle behavior. Providers are replaced by mocks, injected generators or in-memory transports in these suites.

Frontend tests use Vitest, jsdom and Testing Library. They cover account restoration, route guards, navigation, risk scenarios, loading/errors, lecture workspaces, question generation, shared knowledge and oral voice/resume/report UI. Simulated browser components do not prove permission prompts, microphone hardware, mobile network behavior or actual provider audio quality.

The Python learning suite injects model behavior to test retrieval, language handling and output validation. Deployment-controller tests exercise source/CI trust, archive safety, pin/state checks, guarded migration/backup and snapshot recovery behavior offline. Linux filesystem permission checks are skipped on this Windows execution environment.

## Current execution record

| Command | Result on 29 October 2026 | Scope |
| --- | --- | --- |
| npm run check | Passed, exit 0 | ESLint, backend regression/integration, frontend tests and production build |
| Frontend stage of check | 28 files, 244 tests passed | jsdom/component/service tests |
| Python unittest services/lecture-study | 15 tests passed | Injected engine tests |
| Python unittest deploy/staging-cicd | 57 run, 55 passed, two skipped | Offline release tooling; Linux-only checks pending |
| Isolated migration replay | 21 main and four learning files passed | Fresh PGlite catalogs, no external database |

The refreshed JavaScript check ran in the isolated documentation worktree after installing committed lockfiles. No tracked application file changed. The refreshed backend run captured 387 passing tests with zero failures. Mock failures printed by expected negative tests are not live provider incidents.

## Boundaries and remaining manual checks

No new paid AI request, production query, staging deployment or real-browser authenticated user journey was run for this audit. Existing real-provider reports are dated historical evidence. Production-only dependency audits passed for backend and frontend with zero findings. The installation audit reported six frontend development-tool findings (three moderate, three high), retained as an upstream tooling limitation. There is no new load/soak measurement, formal accessibility review or educational correctness study.

Before a release, authorized testers should use sanitized fixtures to verify the same-origin cookie lifecycle, configured Google callback, cross-owner denial, current/stale scenario behavior, signed lecture callback, worker crash/reclaim, oral reconnect and deterministic report persistence. Real provider checks require explicit environment and spending authorization. Linux-only controller tests must pass on Linux before their platform-specific controls are accepted.

## Test inventory maintenance

The complete file inventory appears in the test appendix. Select tests from implementation behavior rather than file names alone. When an API or ownership boundary changes, add positive and negative contract cases, update the endpoint inventory and revise the evidence matrix. A successful render/build is not a replacement for auth and database integration checks.

Evidence: [backend/package.json](../../backend/package.json), [frontend/package.json](../../frontend/package.json), [.github/workflows/ci.yml](../../.github/workflows/ci.yml), [backend/test/platform.test.js](../../backend/test/platform.test.js), [backend/test/chatbotReliability.test.js](../../backend/test/chatbotReliability.test.js), [services/lecture-study/test_engine.py](../../services/lecture-study/test_engine.py), [deploy/staging-cicd/test_guarded_release.py](../../deploy/staging-cicd/test_guarded_release.py).

[Documentation index](../README.md)
