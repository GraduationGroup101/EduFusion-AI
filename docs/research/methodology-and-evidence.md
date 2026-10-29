# Research methodology evaluation and reproducibility

## Evidence method

This document uses implementation inspection, configuration/migration analysis and offline regression execution. Current source has priority over historical descriptions. The baseline is 14d0063ec6696f6f83d692abda06131ffc3abf28, refreshed from GitHub main and inspected on 29 October 2026. Static verification, offline execution, dated operational observations and external-service assumptions are labeled separately.

No complete scientific protocol, dataset card, consent process, train/validation/test split, external model artifact, comparative benchmark or statistical educational outcome analysis is established by the inspected gateway repository. Academic demo columns do not prove that a specific research dataset was imported under an approved license. Historical operations reports are engineering acceptance evidence rather than controlled educational experiments.

## Result to evidence mapping

| Reported result | Evidence type and source | Permitted conclusion |
| --- | --- | --- |
| npm run check exited zero on 29 October 2026 | Current lint, backend regression, frontend test and build execution | The available local check suite passes at the inspected source baseline |
| 244 frontend tests in 28 files passed | Current Vitest output | Tested simulated UI/service behavior passes; not a real browser/provider outcome |
| 387 backend tests passed | Current node:test output | Offline application and SQL/provider-fake contracts pass |
| 15 Lecture Study Python tests passed | Current unittest output | Injected engine/retrieval/validation cases pass; no model download or real inference |
| 57 controller Python tests ran with two skips | Current unittest output | 55 tests passed on Windows; Linux-only controls remain unexecuted here |
| 21 main and four learning migrations replayed | Current isolated PGlite catalog extraction | Fresh migration SQL is executable in that engine; live schema/privileges differ by environment |
| Historical quiz real-E2E report | docs/security/QUIZ_REAL_E2E_VERIFICATION.md | Dated provider/browser observation at its own baseline only |
| Historical backend staging acceptance | docs/operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md | Dated release/recovery acceptance; not current health or new acceptance |

No predictive accuracy, precision, recall, F1, ROC-AUC, calibration score, speech error rate, answer-grounding score or student learning gain is reported as a measured achievement here.

## Proposed future evaluation protocol

The following protocol is a recommendation and has not been run. First define the intended decision and the consequence of error. Obtain lawful, representative, versioned data and document provenance and permission. Freeze external model/provider versions, prompts, preprocessing and feature contracts where the providers support that control. Keep evaluation examples separate from development tuning.

For EduPredict, obtain the external model artifact and dataset documentation before choosing outcome labels and split strategy. Assess discrimination and calibration together, subgroup performance and temporal leakage, with uncertainty intervals and a justified intervention threshold. Avoid treating a risk probability as certainty about an individual student.

For chatbot and lecture workflows, create English/Arabic tasks with source-backed reference answers, unsupported-question cases and adversarial document text. Human reviewers should independently assess correctness, citation support, omissions, unsafe disclosure and pedagogical usefulness. Measure retrieval separately from generation so a supported citation ID is not mistaken for semantic support.

For oral practice, compare independent expert scores against deterministic aggregates and model criterion judgments. Include dialect/accent and microphone conditions, repeated sessions, partial completion and interrupted transport. Report inter-rater agreement, score stability, unassessed-answer rate, incomplete coverage and STT error separately. Student satisfaction and learning gains require a separate study design and appropriate review.

For engineering performance, use authorized local or staging fixtures with no personal records, controlled provider fakes, concurrency/latency distributions and declared resource limits. Report costs only from measured billing evidence. A timeout budget is not a latency measurement.

## Reproducibility record

Retain baseline commit, runtime versions, lockfiles, exact commands, sanitized results, migration filenames, configuration variable names and provider/model versions where known. Keep secrets and student datasets outside version control. Offline tests are repeatable because fakes replace paid dependencies; external provider availability and model evolution can still prevent identical real answers.

Documentation frameworks are used for organization and assessment rather than certification. Diataxis separates tutorials, how-to guidance, reference and explanation. arc42 informs architecture coverage; C4 informs context/container/component views. ASVS 5.0, WCAG 2.2, NIST AI RMF and model-card practice inform gaps and future evaluation.

Evidence: [backend/test/platform.test.js](../../backend/test/platform.test.js), [services/lecture-study/test_engine.py](../../services/lecture-study/test_engine.py), [.github/workflows/ci.yml](../../.github/workflows/ci.yml), [docs/security/QUIZ_REAL_E2E_VERIFICATION.md](../security/QUIZ_REAL_E2E_VERIFICATION.md), [docs/operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md](../operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md).

[Documentation index](../README.md)
