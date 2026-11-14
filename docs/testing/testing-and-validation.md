# Testing, results and limitations

All results in this chapter refer to commit 14d0063 (29 October 2026) unless a row states another commit. Features merged after commit 14d0063 (learner learning path, first-time tour and compact chatbot composer) are outside the scope of these results.

## Test strategy

We test EduFusion at three levels: automated suites that run offline on every change, a continuous integration (CI) pipeline that repeats them on GitHub, and dated live runs against the deployed EduFusion services and third-party APIs.

Backend tests use node:test and Supertest for route and contract behavior, and PGlite (an in-process PostgreSQL engine) for SQL integration. They cover credentials and Google sign-in migration, cookie sessions, allowed origins, academic ownership, scenario isolation, chatbot documents and history, deadlines, lecture storage, the Lecture Study queue, visual study notes and the Oral Exam material, model, voice and lifecycle logic. Mocks, injected generators and in-memory transports replace the AI services in these suites.

Frontend tests use Vitest, jsdom and Testing Library. They cover account restoration, route guards, navigation, risk scenarios, loading and error states, lecture workspaces, the Quiz Generator, shared knowledge and the Oral Exam voice, resume and report screens.

The Python Lecture Study suite injects model behavior to test retrieval, language handling and output validation. The deployment-controller suite exercises source and CI trust, archive safety, image pin and state checks, guarded migration and backup, and snapshot recovery offline.

## Automated test results

All automated tests ran offline on 29 October 2026 against isolated PGlite databases with mocked AI services. The combined `npm run check` command (ESLint, backend tests, frontend tests and the production build) passed with exit code 0.

| Suite | Framework | Test files | Tests | Passed | Skipped | Scope |
| --- | --- | --- | --- | --- | --- | --- |
| Backend gateway | node:test, Supertest, PGlite | 37 | 387 | 387 | 0 | Routes, contracts, ownership and SQL integration |
| Frontend | Vitest, jsdom, Testing Library | 28 | 244 | 244 | 0 | Components, pages and API services |
| Lecture Study engine | Python unittest | 1 | 15 | 15 | 0 | Retrieval, language handling and output validation |
| Deployment controller | Python unittest | 5 | 57 | 55 | 2 | Offline release tooling; the 2 skipped tests are Linux-only and the run used Windows |

Migration replay applied all 21 main-domain and 4 learning-domain migration files to fresh PGlite catalogs without errors. Error messages printed during the backend run come from negative tests that expect a failure.

The production dependency audits for the backend and the frontend reported zero findings. The full installation audit reported six findings in frontend development dependencies (three moderate, three high), which the production audit excludes.

## Live functional evaluation

### Quiz Generator end-to-end run (9 October 2026)

We ran the real student application end to end (E2E) on EduFusion commit 74da53c, with the Quiz Generator service at commit d357100 deployed on Render. Two test student accounts signed in through the real login form against a disposable PostgreSQL database. Question generation used live model responses through OpenRouter; identity and AI responses were not mocked.

Eight live workflows generated and displayed 88 questions. Counts are multiple-choice / true-false / essay.

| Case | File | Counts | Questions returned | HTTP status | Time (s) |
| --- | --- | --- | --- | --- | --- |
| English, default counts | english.txt | 5/5/3 | 13 | 200 | 12.61 |
| Arabic, combined | arabic.txt | 2/2/1 | 5 | 200 | 15.12 |
| PDF, multiple-choice | english.pdf | 3/0/0 | 3 | 200 | 19.61 |
| DOCX, true-false | english.docx | 0/4/0 | 4 | 200 | 7.34 |
| PPTX, essay | english.pptx | 0/0/2 | 2 | 200 | 9.35 |
| Maximum, English | english.txt | 10/10/10 | 30 | 200 | 19.47 |
| Maximum, Arabic | arabic.txt | 10/10/10 | 30 | 200 | 32.11 |
| Exact 4 MiB file | english-4mb.txt | 1/0/0 | 1 | 200 | 72.7 |

Every response returned the requested number of questions in each section. Arabic questions rendered right to left. Results stayed usable at 390, 768 and 1,440 pixels wide without horizontal page overflow.

![Quiz Generator results for an Arabic document in the live run](../security/quiz-e2e-2026-10-09/arabic-combined.png)

The same run checked failure handling. A file above 4 MiB returned 413. Counts of 11, -1 or 1.5 returned 400 before any call to the Quiz Generator service. A malformed PDF returned 422 with the extraction error shown in the page. The service rate limit returned 429, and the page displayed it. A controlled relay that held the request open produced 504 after 170.7 seconds, matching the 170-second gateway deadline. A Render cold start of about 30 seconds led us to raise the gateway health budget to 60 seconds.

This run predates the difficulty slider (commit c37daae, 29 October 2026). It exercised question counts, file types and languages but no difficulty level. Difficulty and language validation at commit 14d0063 is covered by the automated backend and frontend suites only.

### Oral Exam live sessions (1 and 2 October 2026)

Each row is one disposable live session against the deployed Oral Exam with third-party speech and model APIs. The gateway computes the score from the saved per-answer assessments, and we recomputed each score independently.

| Date | Commit | Score | Coverage | Finding and follow-up |
| --- | --- | --- | --- | --- |
| 1 October 2026 | 5ecc19c | 75/100 | 4 of 5 core concepts, 7 assessed answers, 3 follow-ups, no bonus | Reconnect replayed the stored acknowledgement, and repeated text-to-speech (TTS) failures on the fifth question closed the session. Commit 60dc839 added a text-and-microphone fallback. A report saved before migration 011 kept its original 91/100. |
| 1 October 2026 | 60dc839 | 93.2/100 (core 91, bonus +2.2) | 5 of 5 core concepts, 8 assessed answers, 3 bonus questions | Feedback expected techniques absent from the supplied notes. Migration 012 added source-grounded grading criteria. |
| 2 October 2026 | f8dfd0f | 96/100 | 5 of 5 core concepts, 1 follow-up, 1 bonus, 7 assessed and 0 unassessed answers | Closing and detailed feedback succeeded. One Groq HTTP 400 `json_validate_failed` response recovered on retry. |

## Manual release checks

Before a release, we recommend these manual checks with sanitized fixtures: the same-origin cookie lifecycle, the configured Google callback, denial of access to another owner's data, current and stale scenario behavior, the signed lecture callback, worker crash and reclaim, Oral Exam reconnect and deterministic report persistence. The two Linux-only controller tests run on Linux before a release.

When an API or ownership boundary changes, add positive and negative contract tests, then update the endpoint reference and the traceability matrix. A successful build does not replace authentication and database integration tests. The test file inventory appendix lists every test file.

## Limitations and threats to validity

- **Prediction accuracy.** We did not evaluate EduPredict's accuracy, calibration or fairness with EduFusion students. The tests check how the gateway requests, caches and isolates predictions, not whether the predictions are correct.
- **Generated content quality.** Experts did not grade generated questions, visual study notes, chatbot answers or Oral Exam feedback at scale. The quiz run checked counts, format and language, not factual correctness. Generated content can contain errors, and students should check it against the source.
- **Quiz difficulty.** The live quiz run predates the difficulty slider. We have not measured how strongly generated questions differ between Easy, Medium and Hard.
- **Visual study notes.** The automated tests use a mocked LectureScribe service. We have not measured the accuracy of slide detection, speech-to-slide alignment or the per-slide explanations.
- **Oral Exam sample size.** Each live Oral Exam result is a single session. The sessions show that the workflow completes end to end, not how reliably it scores across students.
- **Service availability.** The EduFusion services run on free hosting tiers, and third-party APIs (OpenRouter, Groq, ElevenLabs) limit free capacity. Health checks report that a service responds, not that model capacity is available.
- **Accessibility.** We have not carried out a formal Web Content Accessibility Guidelines (WCAG) audit. Responsive layout was checked only at the three widths of the quiz run.
- **Browser and hardware coverage.** The jsdom tests do not exercise microphone permissions, audio hardware or mobile networks. We ran no load test.
- **Educational impact.** We have not run a usability study or measured learning gains.

Sources: [backend scripts](../../backend/package.json), [frontend scripts](../../frontend/package.json), [CI workflow](../../.github/workflows/ci.yml), [platform tests](../../backend/test/platform.test.js), [chatbot reliability tests](../../backend/test/chatbotReliability.test.js), [Lecture Study tests](../../services/lecture-study/test_engine.py), [release controller tests](../../deploy/staging-cicd/test_guarded_release.py), [quiz end-to-end report](../security/QUIZ_REAL_E2E_VERIFICATION.md), [Oral Exam evaluation report](../reviews/oral-exam-evaluation-2026-10-01.md).

[Documentation index](../README.md)
