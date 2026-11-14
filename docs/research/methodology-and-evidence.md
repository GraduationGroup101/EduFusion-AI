# Project methodology

This chapter describes how the team built EduFusion: the development approach, the two project iterations, the pull request and continuous integration (CI) workflow, the staging pipeline and the technology choices. It closes with the planned educational evaluation and a short reproducibility note.

## Development approach

We followed an iterative and incremental approach. Each AI capability started as an independent service in its own repository, so it could be developed, tested and deployed on its own schedule. The EduFusion gateway repository then integrated the services behind one web application with shared accounts, sessions and ownership rules. Each iteration added or hardened a module, verified it with automated tests and released it to a hosted environment before the next one began.

The work ran across the two graduation project courses. Graduation Project 1 (GP1) produced the individual services, a first integrated platform and the project report. Graduation Project 2 (GP2) turned that platform into a hardened, tested product with new learning modules and a guarded release pipeline.

The project uses five repositories in the GraduationGroup101 GitHub organization:

| Repository | Content | First commit |
| --- | --- | --- |
| AI-Student-Predicting- | EduPredict prediction service and model training | 3 December 2025 |
| LectureScribe-AI | LectureScribe transcription and visual study notes service | 29 March 2026 |
| question-generator-ai | Quiz Generator document question service | 31 May 2026 |
| EduFusion-AI | Gateway, web frontend, Lecture Study engine, Oral Exam and release controller | 3 June 2026 |
| EduFusion-Chatbot | Multi-tenant university and document RAG chatbot service | 14 October 2026 |

## Iterations

### Graduation Project 1 (to July 2026)

GP1 focused on building each AI service and proving that the services could work together. EduPredict development began first. The team tried AI-generated synthetic student data, which overfit, then the UCI Student Performance dataset, which predicts final grades but lacks engagement data. It finally selected OULAD, which supports early prediction from assessment and learning-environment activity, and trained a temporal LightGBM model on it.

LectureScribe and the Quiz Generator followed in March and May 2026. The gateway repository started on 3 June 2026. Within a week it had administrator and student registration, a first chatbot integration, document question generation with file upload, and LectureScribe integration (PR #1, 7 June 2026). On 11 July 2026 the team prepared the integrated platform for hosted production on Render. The GP1 report was written in the Project-Report repository between 27 June and 5 July 2026. In this period most gateway changes went directly to the main branch.

### Graduation Project 2 (September to October 2026)

GP2 work started on 10 September 2026 and reached the documented baseline, commit 14d0063, on 29 October 2026. In this period 194 commits and 57 merged pull requests reached the gateway repository.

| Dates (2026) | Main work | Pull requests |
| --- | --- | --- |
| 10–28 Sep | Chatbot integration, refreshed interface, credential and student-data protection, CI, Lecture Study integration, UI and UX refinement | #2–#9 |
| 28 Sep–4 Oct | Oral Exam with timed voice sessions, EduPredict what-if scenarios, new LectureScribe service with transcript cache, chatbot answers from academic records | #10–#36 |
| 9–10 Oct | Security foundation for academic data and service boundaries, verified Quiz Generator integration | #38 |
| 18–25 Oct | Server-side cookie sessions and Google sign-in, containerized staging deployment, guarded CI-gated release controller, backend staging acceptance | #39–#48, #50–#52 |
| 26–29 Oct | Legal pages, visual study notes, student-ID and email-verified sign-up, public learner accounts, Quiz Generator difficulty, question language, practice view and Arabic interface | #53–#58, #60, #62 |

Each block began with a working feature, followed by fixes found through tests, live runs and walkthroughs. For example, in the week after the first Oral Exam release on 28 September, further commits added material upload, connection recovery, grounded questions and deterministic scoring.

## Development workflow

### Pull requests and review

In GP2 every feature or fix was developed on its own branch and merged into main through a GitHub pull request. Commit messages mostly follow the Conventional Commits style (feat, fix, docs, test, refactor). A second member reviewed and formally approved early GP2 pull requests such as #2, #10, #14 and #22, and many later pull requests were merged by a member other than their author. Review was a team convention; the GitHub plan for the private repositories does not enforce branch protection.

### Continuous integration

GitHub Actions runs CI on every pull request and on every push to main, with read-only repository access. The verify job installs the root, backend and frontend dependencies from their lockfiles and runs `npm run check`. That command runs ESLint, the backend tests (node:test), the frontend tests (Vitest) and the production build. The job then runs the Python unit tests of the Lecture Study engine and the release controller, and audits production dependencies for high-severity vulnerabilities. Tests replace paid AI services with fakes, so CI runs without provider keys and gives the same result on every run. The [testing chapter](../testing/testing-and-validation.md) reports the test results and the live end-to-end runs.

### Staging pipeline

From October 2026 the team deployed containerized services to a staging host managed with Dokploy. A release controller on that host checks main once a minute. It promotes a commit only after push-event CI has passed for that exact commit, and it checks the branch again before activation. It builds each image from a bounded source archive and accepts a release only after three consecutive healthy smoke checks. If activation fails, it restores the previous image. Service-specific adapters back up and test the backend database before migrations and drain LectureScribe jobs before snapshotting its storage. The [deployment chapter](../operations/deployment-and-runbooks.md) describes the pipeline in detail.

## Tools and technology stack

| Layer | Technology | Why we chose it |
| --- | --- | --- |
| Web frontend | React 18, Vite, Tailwind CSS, React Router, Recharts | Components suit the many tool pages; Vite gives fast builds; Recharts draws risk and score charts |
| API gateway | Node.js 22, Express 4, Zod | One JavaScript service holds sessions, ownership checks and service keys; Zod validates requests and model JSON |
| Real-time voice | WebSocket (ws) | Streams Oral Exam audio and clock updates in both directions |
| Database | PostgreSQL; PGlite in tests | Relational academic records with versioned SQL migrations; PGlite replays the migrations in tests without a server |
| AI services | Python, FastAPI | Python has the strongest machine learning ecosystem; FastAPI exposes models as small HTTP services |
| Risk prediction | LightGBM, with PyCaret for early model comparison | Fast and accurate on tabular student data, and handles missing values natively |
| Transcription | Faster-Whisper | Handles Arabic lectures with English technical terms at practical speed |
| Language models | Groq and OpenRouter APIs; Ollama with a local Qwen model for Lecture Study | Hosted models avoid the need for local GPUs; the local model keeps lecture processing private |
| Retrieval | Qdrant vector store with BM25 ranking; multilingual-e5-small embeddings in Lecture Study | Combines meaning-based and keyword search for Arabic and English text |
| Voice | ElevenLabs real-time speech-to-text and text-to-speech | Low-latency speech in both Arabic and English |
| Hosting and delivery | Render, Vercel, Docker, Dokploy, GitHub Actions | Managed hosting for early releases; containers and a guarded controller for staging; CI on every change |

## Team organization

The five team members worked jointly across the modules. They coordinated their work through the organization's repositories, branches and pull requests.

## Planned educational evaluation

The automated tests show that EduFusion behaves as designed. They do not show that it improves learning. The team plans the following studies to measure educational effect. Before collecting any student data, the team will obtain institutional ethics approval, informed consent and a data-processing agreement, and offer an accessible alternative for students who do not take part. Primary outcomes, assignment, exclusions, analysis and missing-data handling will be registered in advance, and sample sizes will come from a power or precision analysis. Engineering work before approval uses de-identified fixtures only.

| Study | Comparator and primary measurement | Additional checks |
| --- | --- | --- |
| Risk understanding and planning | Evidence display alone versus the what-if workflow; correct interpretation and planning-task performance | Distinction between actual and hypothetical results, stale-data handling, calibration by subgroup |
| Lecture navigation and practice | Video and transcript alone versus the study tools; time and accuracy in locating an explanation | Source correctness, accessibility, delayed knowledge test, usage logs |
| Visual study notes accuracy | Expert review of generated notes against the lecture video; share of slides matched to the correct explanation | Letter-to-passage alignment, factual errors per lecture, missing slides, quality of review questions |
| University assistance | Existing information channels versus the Academic Chatbot; verified task completion and staff time | Citation support, privacy failures, differences between Arabic and English |
| Question authoring | Human-written items versus generation plus full review; minutes per accepted item | Blinded expert quality ratings, correction and rejection rates, psychometric evidence if used in assessment |
| Quiz difficulty calibration | Items generated at Easy, Medium and Hard from the same documents; difficulty index (share of correct answers) per level | Discrimination index per level, expert rating of the intended cognitive level, consistency across Arabic and English |
| Oral practice | Expert human grading with the same rubric; agreement between expert and EduFusion scores | Transcription errors, incomplete coverage, reconnection behavior, stability across repeated sessions, fairness across dialects and microphones |

For EduPredict, the team will also assess discrimination and calibration together, check subgroup performance and temporal leakage, and justify any intervention threshold. A risk probability supports an advisor's judgment; it is not a verdict on an individual student. For the chatbot and lecture tools, reviewers will judge correctness, citation support, omissions and usefulness on Arabic and English tasks that include unanswerable questions and adversarial document text. Retrieval will be measured separately from generation.

Retention and attainment need longer follow-up and a suitable intervention design. Cost reports will include voice, model calls, retries, setup, review, hosting and support, measured from billing records. Each analysis will report uncertainty and adverse outcomes alongside benefits.

## Reproducibility

The documented baseline is commit 14d0063 of 29 October 2026. Lockfiles pin all JavaScript dependencies, and `npm run check` with the two Python test commands reproduces the CI result locally. Secrets and student data stay outside version control. Offline tests are repeatable because fakes replace paid services; live answers from hosted models can still change as providers update their models.

Sources: [CI workflow](../../.github/workflows/ci.yml), [root scripts](../../package.json), [backend dependencies](../../backend/package.json), [frontend dependencies](../../frontend/package.json), [release controller](../../deploy/staging-cicd/guarded_release.py), [staging controller notes](../../deploy/staging-cicd/README.md), [platform tests](../../backend/test/platform.test.js), [Lecture Study tests](../../services/lecture-study/test_engine.py).

[Documentation index](../README.md)
