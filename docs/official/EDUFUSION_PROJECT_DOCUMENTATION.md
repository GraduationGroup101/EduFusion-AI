# EduFusion AI Complete Project Documentation

Version 1.1
Prepared 29 October 2026
Baseline 14d0063ec6696f6f83d692abda06131ffc3abf28

## Document control

This official report describes EduFusion AI as implemented at the recorded source baseline. It supports technical evaluation, academic review, onboarding and maintenance. The principal conclusion is that the platform implements integrated educational workflows with tested gateway ownership and persistence boundaries; external model quality, live deployment state and educational effectiveness require separate evidence.

| Field | Value |
| --- | --- |
| Version | 1.1 |
| Preparation date | 29 October 2026 |
| Source baseline | 14d0063ec6696f6f83d692abda06131ffc3abf28 |
| Repository | GraduationGroup101/EduFusion-AI |
| Documentation branch | docs/edufusion-comprehensive-documentation |
| Status | Prepared for project owner and technical review |
| Classification | Internal technical documentation; sharing classification requires project-owner approval |
| Project ownership | Repository organization GraduationGroup101; individual authorship and academic institution not verified |
| Revision | 1.1 Comprehensive report aligned with current upstream learner, email verification, visual notes and quiz updates; initial 1.0 draft superseded |

## Executive summary

EduFusion AI combines academic risk prediction, university and academic assistance, lecture transcription and study, document question generation and adaptive oral practice. Students use their own academic enrollments; administrators inspect aggregate risk, control academic clocks and manage shared knowledge. The current Google onboarding flow creates a public learner without academic records. Optional email-verified student-ID registration creates a student enrollment. Dedicated advisor dashboards are not implemented.

A React frontend communicates with an Express gateway through same-origin HTTP and an Oral Exam WebSocket. PostgreSQL stores academic and gateway state; a separate learning database and leased worker support local Python retrieval and generation. External providers supply predictive inference, university chatbot behavior, transcription, independent quiz generation, language-model reasoning and voice processing. Local code owns validation, state, access boundaries and substantial learning/oral orchestration.

The documentation records current offline test outcomes, full route and migration inventories, schema constraints, architecture and runtime diagrams, user guidance and operational procedures. It does not equate mock-provider tests or historical staging acceptance with present provider availability or scientific validation. The focused literature review verifies five external university cases and compares their methods and limitations with the implemented modules. Published outcomes remain separate from EduFusion engineering results and proposed evaluation. No application, database schema, credential, deployment target or model behavior was changed for documentation.

## Contents

- [1 Project overview and scope](#1-project-overview-and-scope)
- [2 Requirements and use cases](#2-requirements-and-use-cases)
- [3 Architecture and technology](#3-architecture-and-technology)
- [4 Architecture decisions reconstructed from code](#4-architecture-decisions-reconstructed-from-code)
- [5 Data architecture ownership and lifecycle](#5-data-architecture-ownership-and-lifecycle)
- [6 HTTP API authentication and contracts](#6-http-api-authentication-and-contracts)
- [7 Registration and learner access reference](#7-registration-and-learner-access-reference)
- [8 Oral Exam WebSocket reference](#8-oral-exam-websocket-reference)
- [9 EduPredict academic risk integration](#9-edupredict-academic-risk-integration)
- [10 LectureScribe and document question generation](#10-lecturescribe-and-document-question-generation)
- [11 Visual study notes integration](#11-visual-study-notes-integration)
- [12 Chatbot academic and document assistance](#12-chatbot-academic-and-document-assistance)
- [13 Lecture Study local retrieval and practice](#13-lecture-study-local-retrieval-and-practice)
- [14 Oral Exam adaptive voice practice and scoring](#14-oral-exam-adaptive-voice-practice-and-scoring)
- [15 Security privacy and threat assessment](#15-security-privacy-and-threat-assessment)
- [16 Frontend routing state and accessibility](#16-frontend-routing-state-and-accessibility)
- [17 Deployment operations and recovery](#17-deployment-operations-and-recovery)
- [18 Literature Review Related Work and Educational Impact](#18-literature-review-related-work-and-educational-impact)
- [19 Research methodology evaluation and reproducibility](#19-research-methodology-evaluation-and-reproducibility)
- [20 Developer onboarding and safe local setup](#20-developer-onboarding-and-safe-local-setup)
- [21 Institutional student user guide](#21-institutional-student-user-guide)
- [22 Independent learner guide](#22-independent-learner-guide)
- [23 Administrator and advisor user guide](#23-administrator-and-advisor-user-guide)
- [24 Arabic user guide](#24-arabic-user-guide)
- [25 Testing strategy execution and known limitations](#25-testing-strategy-execution-and-known-limitations)
- [26 Contribution documentation maintenance and release review](#26-contribution-documentation-maintenance-and-release-review)
- [27 Runtime interaction sequences](#27-runtime-interaction-sequences)
- [28 Complete schema dictionary](#28-complete-schema-dictionary)
- [29 Complete migration inventory](#29-complete-migration-inventory)
- [30 Complete HTTP endpoint inventory](#30-complete-http-endpoint-inventory)
- [31 Configuration variable reference](#31-configuration-variable-reference)
- [32 Complete test file inventory](#32-complete-test-file-inventory)
- [33 Documentation discrepancies and evidence gaps](#33-documentation-discrepancies-and-evidence-gaps)
- [34 Repository inventory and audit baseline](#34-repository-inventory-and-audit-baseline)
- [35 Implementation traceability matrix](#35-implementation-traceability-matrix)
- [36 Glossary and evidence terminology](#36-glossary-and-evidence-terminology)

## 1 Project overview and scope

EduFusion AI integrates educational assistance and academic analytics behind an authenticated web workspace. It addresses the practical difficulty of moving between academic records, risk indicators, lecture transcripts, practice questions and oral revision. This is an engineering objective inferred from the implemented workflows; the repository does not establish the prevalence of these difficulties through a published user study.

The application contains a React browser interface, an Express gateway, PostgreSQL persistence, a Node worker and a Python Lecture Study engine. EduPredict, the university chatbot and LectureScribe are separately hosted integrations. Quiz generation has a separate provider contract. Oral Exam orchestration, grounding, progression, grading aggregation and transport are implemented in this repository and call external language and speech providers.

### Objectives and implemented boundaries

| Objective | Implemented behavior | Evidence status |
| --- | --- | --- |
| Make academic risk understandable | Student prediction, evidence views, isolated what-if plans and admin risk lists | Source verified; provider model not inspected |
| Reuse educational content | Owned lecture jobs, durable transcript cache, study memberships and local processing queue | Source verified; no live provider run in this audit |
| Support practice | Document quizzes, grounded lecture chat and quizzes, timed oral examination | Contracts and offline tests; educational effectiveness unverified |
| Protect access | Revocable cookie sessions, owner-scoped data and backend role checks | Source and regression tests |
| Operate releases cautiously | Guarded staging controller and protected migration adapters | Configuration and offline tests; current host state unverified |

The application is a learning aid. Risk outputs and generated assessments require qualified human interpretation. They are not validated institutional decisions or proof of learning outcomes. No accuracy, certification, uptime guarantee or production readiness conclusion follows from the presence of an interface or a passing mock-provider test.

### Stakeholders and roles

Students sign in with a student identifier and PIN or a linked Google identity. Their academic access derives from authenticated enrollment queries. Administrators have aggregate dashboard, clock, at-risk student and shared-knowledge management routes. An advisor value exists in app_users and can authenticate; dedicated advisor dashboards are not implemented in App.jsx, and admin endpoints reject advisors. Common authenticated tools may be usable by advisors subject to their individual ownership rules.

Independent learners are application accounts with role learner and a learner_profiles row. Google completion creates this profile without a students row or enrollment. Learners sign in with Google only; password login, password creation and unlinking the only Google identity are rejected. Their owner key uses the application-account namespace. Institutional students remain in students with owned enrollments and student-only prediction access. Optional student-ID/PIN signup is a separate email-verified workflow.

### Scope exclusions and recommendations

Model training for external EduPredict, university chatbot retrieval internals, transcription internals and independent quiz-provider internals are outside this checkout. Production infrastructure and records were not accessed. Payment systems, formal institutional identity verification, educational trials are not established here. Independent learner access is implemented; empirical educational evaluation and expanded advisor workflows remain recommendations, not an approved roadmap.

Evidence: [S001](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx), [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js), [S003](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/queries.js), [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js).

## 2 Requirements and use cases

All requirements below are reverse engineered acceptance statements from the implementation. They are not a signed institutional requirements baseline. Existing tests are behavioral evidence; they do not establish service-level objectives for a live environment.

| ID | Functional requirement | Access and acceptance boundary |
| --- | --- | --- |
| FR-001 | Authenticate existing accounts | Staff password or student PIN; inactive accounts rejected after credential verification |
| FR-002 | Manage Google identity | Feature-gated Google learner signup and existing-account linking; learners cannot unlink their sole identity |
| FR-003 | Revoke sessions | Current, other owned session and all-device sign-out; no cross-owner revocation |
| FR-004 | Show actual academic prediction | Student's owned enrollment; current-day cache or read-only upstream inference |
| FR-005 | Evaluate hypothetical evidence | Save per-enrollment scenario; stale/invalid evidence rejected; never apply to academic records |
| FR-006 | Administer academic time | Admin-only idempotent tick/reset; provider regeneration may return a warning after a committed change |
| FR-007 | Answer academic and general questions | Academic queries handled within gateway records; general queries routed through configured chatbot contract |
| FR-008 | Transcribe a lecture | Canonical single HTTPS YouTube video; own entitlement; compatible durable transcript reuse |
| FR-009 | Generate document questions | Nonempty supported upload at most 4 MiB; 0–10 questions per supported type, at least one overall |
| FR-010 | Study a lecture | Separate learning store, worker jobs, grounded chat, quizzes, attempts and recommendations |
| FR-011 | Conduct oral practice | Prepare source, start fixed ten-minute deadline, cookie-authenticated WebSocket, durable turns and final feedback |
| FR-012 | Manage shared knowledge | Canonical chatbot mode; admin writes and authenticated reads |

| ID | Quality requirement inferred from code | Limit of evidence |
| --- | --- | --- |
| NFR-001 | Enforce account and owner boundaries server-side | Offline negative-access tests; no penetration certification |
| NFR-002 | Bound request sizes and waits | JSON 128 KiB; module-specific upload and provider budgets; no measured throughput objective |
| NFR-003 | Persist state across browser reconnects | Session, scenario, lecture and oral state in PostgreSQL; deployment durability depends on host backups |
| NFR-004 | Offer English and Arabic UI | Translation dictionaries and direction handling; no WCAG conformance audit |
| NFR-005 | Preserve academic truth during simulations | Separate scenario JSON and conflict checks; external model internals unverified |
| NFR-006 | Require reviewed release provenance | Exact-SHA successful push CI and immutable image checks; policy installation remains operational evidence |
| NFR-007 | Make documentation reproducible | Pinned baseline, generated inventories and reproducible export script |

### Additional implemented requirements

- FR-013 Public learner accounts must have no academic records or prediction privileges; per-learner and shared daily budgets apply to costly tools.
- FR-014 Optional student-ID signup must verify email before consuming the profile/registration transaction.
- FR-015 Visual study notes proxy owned provider requests, reader assets and PDF outputs on the application origin.
- FR-016 Document questions accept difficulty and language preferences and expose a browser practice view when parsing succeeds.

### Use cases

UC-01 Student sign-in: enter student identifier and PIN on /login. The server validates credentials, checks active status and creates a session. The workspace requests /auth/me before showing protected content. Invalid credentials return 401; database or account-service failure is a distinct unavailable state. A restored session must not be treated as signed out merely because its lookup timed out.

UC-02 Google registration: enabled signup verifies Google identity, holds a pending profile and creates an application-account learner plus learner profile and identity in one transaction. It creates no academic enrollment. Existing linked students still sign in through their existing identity. Optional student registration separately proves email ownership with a six-digit code before creating a student/enrollment through a narrow database function.

UC-03 What-if plan: a student selects an enrollment, inspects actual evidence, saves simulated changes and requests a hypothetical prediction. The service verifies ownership and evidence freshness, calls the external scenario endpoint and writes the result only if scenario revision and academic evidence remain current. The student can adopt a personal plan or delete the scenario. The retained /actual URL returns 403.

UC-04 Lecture practice: submit a video, poll its saved job, open stored transcript, then use lecture chat, quizzes or Oral Exam. Reusing shared content still creates or checks an account entitlement. Removing a study membership removes access and personal artifacts while retaining the fact that the source was saved.

UC-05 Admin operation: inspect risk lists and current clocks; send an idempotency key for clock changes. A successful clock update followed by failed regeneration remains a committed clock operation with warnings. Repeating that key must not advance time twice.

UC-06 Oral Exam recovery: after start, connect with sessionId and optionally a browser connection capability plus a strictly newer attempt number. A new lease fences old writes. Reconnect continues the original deadline and stored progression; it does not restart ten minutes. End the exam before requesting report retry.

Evidence: [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js), [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js), [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js), [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js), [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js), [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js).

## 3 Architecture and technology

### Context and solution strategy

The browser is a presentation client. It calls the gateway API rather than receiving provider keys or database access. Cookies require a same-origin deployment of the frontend and /api. Google identity uses a server callback. The gateway routes requests into database queries, local processing modules and authenticated provider integrations. Logical ownership is preserved even where lecture content is physically shared.

![System context](../diagrams/system-context.svg)

The system context shows logical dependencies rather than live hosting inventory. Arrows represent browser interaction, HTTPS integration or database access. External service implementation belongs to its own codebase and is not inferred from names or historic architecture descriptions.

### Containers and database boundaries

![Container architecture](../diagrams/containers.svg)

The main PostgreSQL connection combines gateway-owned state and consumed academic tables. Lecture Study uses LEARNING_DATABASE_URL through a separate pool. Its owner_key and enrollment_id values reference main-domain identity logically; PostgreSQL does not enforce foreign keys across these connections. Transcript tools over saved LectureScribe jobs and the queued Lecture Study workspace are distinct processing paths.

The Node lecture worker acquires leased jobs from the learning store and communicates with engine.py by JSON lines over standard input/output. That engine calls a configurable Ollama-compatible endpoint and optionally a sentence-transformers encoder. No general-purpose Python HTTP microservice is implemented here. Optional local models may require a download and significant CPU/memory; they were not fetched in this audit.

### Components and cross-cutting behavior

![Gateway component architecture](../diagrams/components.svg)

Express registers auth, dashboard, chatbot, admin, student, question-generator, lecture-scribe, lecture-study, oral-exam and service warm-up routers. Global middleware applies configured CORS, response security headers, bounded JSON and cookie-write origin checks. Authentication resolves the session and active account on each HTTP request. Role checks and owner-scoped stores then narrow access. requestUpstream manages bounded provider work and sanitized errors; chatbot additionally has an overall deadline and cancellation signal.

Oral Exam attaches its WebSocket server to the long-running HTTP server in index.js. A serverless import of app.js does not by itself provide a persistent WebSocket server or periodic oral-session sweep. Hosts must support upgrade forwarding and the lifetime of active sockets.

### Actual stack

| Layer | Baseline dependency declarations | Responsibility |
| --- | --- | --- |
| Runtime | Root Node ^22.13.0 or >=24.0.0 | Gateway, tooling and worker |
| Frontend | React ^18.2.0, Router ^7.18.4, Vite ^8.3.1 | Routed lazy-loaded workspace |
| Presentation | Tailwind ^3.3.6, Framer Motion ^10.16.5, Recharts ^3.10.1, Lucide | Layout, motion, charts and icons |
| Transport | Axios ^1.20.0; Express ^4.22.3; ws ^8.22.0 | Browser HTTP, gateway and oral socket |
| Persistence | pg ^8.11.3 and PostgreSQL | Main and learning pools |
| Validation and identity | Zod ^4.6.5, bcryptjs ^3.0.3, google-auth-library ^10.9.1 | Structured outputs, credentials and OAuth |
| Testing | node:test, Supertest, PGlite, Vitest and Testing Library | Offline regression and component tests |
| Learning engine | Python; sentence-transformers >=3.4,<6 | Chunking, retrieval and model generation |

These are package manifest ranges, not a statement that every runtime currently uses the newest compatible version. Lockfiles determine reproducible JavaScript installation. jsonwebtoken remains a dependency for bounded legacy exchange and server-to-server signed chatbot identity; it is not the browser protected-API authentication mechanism.

### Constraints and quality tradeoffs

Provider latency dominates some interactions. Prediction and chat allow long waits; document generation permits 170 seconds. Such paths require host timeouts consistent with the application budgets. Cold starts and provider quotas remain visible failure modes. Durable caching reduces transcription dependence after successful storage but cannot reconstruct missing work that was never stored.

Owner-scoped rows simplify isolation without per-user databases. Shared transcripts save repeated work, which makes entitlement checks essential. PostgreSQL lease tokens fence old oral and worker operations; they do not guarantee network availability. Read retries are explicitly separate from arbitrary write retries because a lost acknowledgement may follow a committed write.

Evidence: [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js), [S011](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/index.js), [S012](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/index.js), [S013](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/database.js), [S014](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/lectureStudyWorker.js), [S015](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py), [S016](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/package.json), [S017](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/package.json), [S018](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/package.json).

## 4 Architecture decisions reconstructed from code

These records explain decisions visible in the implementation. They are reconstructed descriptions, not evidence of a historic team approval meeting.

### ADR 001 Same origin server sessions

Status: implemented. A random browser cookie token resolves to a revocable database session. The database stores its SHA-256 digest. This enables server-side revocation and avoids exposing the current credential to JavaScript. It requires a same-origin frontend/API proxy, secure production cookies and session-table availability. The bounded legacy-token exchange exists only to migrate earlier sessions.

### ADR 002 Separate hypothetical academic state

Status: implemented. Scenarios live in edufusion_student_scenarios, with revision/evidence checks. Actual evidence remains in academic tables and actual inference uses a read-only upstream GET. A legacy scenario-application table remains in the schema, but current student-facing apply requests fail closed. Schema presence must not be interpreted as active permission.

### ADR 003 Durable content with scoped entitlements

Status: implemented. Transcripts may be shared for compatible video/language/mode requests, while saved-job rows and owner keys govern access. This reduces redundant work and preserves text after provider loss. Entitlement and cache reuse checks must remain coupled.

### ADR 004 Separate learning persistence and worker

Status: implemented and optional. Learning jobs and content use a separately configured PostgreSQL database. A Node worker leases work and delegates model processing over JSONL to Python. Main-database identities are checked at the gateway boundary; no cross-database foreign key is assumed.

### ADR 005 Fence oral connections with database leases

Status: implemented. Browser capability attempts and rotating lease tokens prevent a delayed connection from overwriting newer progression. The original stored expiry remains authoritative across resumes. Operational hosting must preserve WebSocket upgrades and permit a continuing process.

### ADR 006 Guard staging promotion by source provenance

Status: controller implemented; deployment installation is separate evidence. A polling controller requires successful push-event CI for the selected SHA, builds an immutable candidate, revalidates the ref and verifies health before accepting it. Database and storage compatibility require explicit adapters; image rollback alone is insufficient.

Evidence: [S019](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/session.js), [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js), [S020](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js), [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js), [S021](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py).

## 5 Data architecture ownership and lifecycle

### Domains and source of truth

The main connection contains academic records consumed by the gateway and gateway-owned application state. 001_core.sql bootstraps a fresh development database with the columns this application consumes. Existing deployments may use an imported academic schema with additional columns and different identifier types; CREATE TABLE IF NOT EXISTS does not reconcile every pre-existing definition. 017_auth_runtime_compatibility.sql explicitly widens three application-account references to BIGINT for this case. A fresh replay is not proof of the live catalog.

The separately configured learning database contains study content, memberships, jobs, chunks, messages, quizzes, attempts, daily usage and worker heartbeats. Its enrollment_id is an application-level reference only. No foreign-key line in the diagrams crosses the database boundary.

![Academic database relationships](../diagrams/academic-erd.svg)

![Gateway database relationships](../diagrams/gateway-erd.svg)

![Learning database relationships](../diagrams/learning-erd.svg)

Relationship figures show declared constraints in the fresh migration catalog. owner_key is a namespaced textual identifier, not an SQL foreign key. A transcript job ID similarly provides a logical connection between saved entitlements, cache rows and quizzes without a declared database relationship. The full dictionary and constraint appendix retain all columns, primary keys, unique constraints, checks and indexes produced by the replay.

### Ownership and isolation

| Data | Authority and isolation rule |
| --- | --- |
| learner_profiles | Main application-account profile; FK app_user_id; no academic enrollment |
| email_verifications | Hashed browser-flow/code, counted attempts, verification/consumption and expiry |
| students and enrollments | Main academic identity and enrollment; queries use authenticated student ID |
| predictions | Actual enrollment/day result; current selection matches academic clock day |
| edufusion_student_scenarios | Composite student/enrollment key, JSON revision and evidence snapshots |
| edufusion_chat_history | Composite owner_key/session_id; reserved lecture namespace separated |
| edufusion_lecture_jobs | Composite owner_key/job_id entitlement; admins may inspect all saved jobs |
| edufusion_lecture_transcripts | Shared job/kind content; route checks entitlement before reading |
| edufusion_oral_exam_sessions | Exactly one student or application account; owner expression check and one active session per owner |
| study_members | Composite owner_key/lecture_id, optional logical enrollment and removed_at membership history |
| study_messages and attempts | Owner, lecture and version scoping; quiz/job references remain in learning database |

### Transaction behavior

The main query helper retries declared safe reads after recognized transient connection failures. It does not automatically replay writes. transaction checks out one pool client and wraps the callback with BEGIN, COMMIT or ROLLBACK. Migration runners sort complete filenames lexicographically, take a transaction advisory lock and record each filename in a migration ledger. Duplicate numeric prefixes 007 and 012 are intentional distinct filenames; never collapse them into one migration or assume missing 009/014 files are an error.

Google completion creates a learner application account/profile, consumes pending OAuth state and links identity in one transaction. Email-verified student signup consumes its verification and links the email identity alongside new student/enrollment creation. Migrations 019 and 021 define narrow SECURITY DEFINER registration functions with a fixed search_path, no PUBLIC execute and conditional runtime execute grants; they do not grant arbitrary academic inserts or modify existing students. Session creation follows the relevant transaction. Clock command keys prevent repeated changes. Scenario prediction uses before/after evidence checks and a conditional revision update to avoid attaching a delayed result to replaced evidence.

Worker claims use FOR UPDATE SKIP LOCKED and rotating leases. Completion is checked against the lease and active membership. An interrupted job can be reclaimed without trusting an old worker's later response. Oral session writes use a comparable token fence and persist assessment before recovering a malformed next-question proposal.

### Migration procedure and recovery boundary

For an authorized disposable local database, use npm run migrate --prefix backend. For an authorized separate learning database use npm run migrate:learning --prefix backend. Review the filenames in the migration appendix before an existing-environment upgrade. The migration ledger is edufusion_schema_migrations for main and study_schema_migrations for learning. These runner-created tables are separate from the 36 tables created directly by SQL migration files.

No live database or migration was used in this documentation task. The isolated replay constructs fresh catalogs without application records. Operational migrations require the existing protected backup, isolated restore and compatibility process in the staging runbook; do not use a documentation validation command as authorization to upgrade a host.

### Retention and deletion

Legacy general chat expires after 24 hours and is bounded by owner/session/message limits in appStore.js. Lecture chat can be marked persistent; a generic 24-hour statement does not apply to every conversation. Canonical chatbot history is owned by the external service and must be assessed under its contract. Transcript caches preserve completed text and do not expose a universal automatic deletion deadline.

Lecture Study message reads select up to 500 messages from the last 90 days; worker context takes the most recent five exchanges. Read-window filtering is not proof that every older row has been physically erased. Removing a lecture membership deletes that owner's attempts, quizzes, messages and jobs and sets removed_at; shared content and membership history may remain. Cleanup scripts implement additional policies; schedules and actual deletion execution must be confirmed per environment.

Oral session deletion cascades to turns through a declared foreign key. Source text, transcripts, rubric evidence and evaluations are sensitive study data. Raw speech is forwarded through the voice transport; long-term audio recording is not established by the repository. Provider retention remains outside the local schema. Backups can retain removed data; a formal privacy retention schedule and verified erasure process are not evidenced.

Evidence: [S012](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/index.js), [S003](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/queries.js), [S022](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/appStore.js), [S023](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarios.js), [S024](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/clocks.js), [S025](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/store.js), [S026](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrate.js), [S027](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrateLearning.js), [S028](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/cleanupLearning.js).

## 6 HTTP API authentication and contracts

### Gateway conventions

The API is mounted at /api. Browser requests should use a same-origin relative base. The API appendix inventories every registered HTTP method/path, including dynamically registered chatbot shared-document methods and deprecated fail-closed compatibility routes. Oral real-time traffic is a separate WebSocket protocol. Providers have their own upstream paths; those are not automatically public EduFusion endpoints.

Current protected routes authenticate an httpOnly cookie. Production uses __Host-ef_session; non-secure development uses ef_session. There is no current bearer-token requirement for protected APIs. Cookie-authenticated writes must include X-Requested-With and an accepted origin or same host when Origin is present. Global safe methods are GET, HEAD and OPTIONS. Google start/completion require a custom header even before a session exists. Callback authentication for LectureScribe is a signed provider notice, not a user cookie.

Browser sessions idle out after 12 hours; persistent sessions have seven-day sliding inactivity and both have a 30-day absolute cap. Sliding updates are throttled to five-minute intervals. The active user and session are resolved on each HTTP request. Session cookies carry no account role. The bounded /auth/legacy-session exchange validates previously issued legacy tokens and creates a cookie; it does not restore bearer authentication to protected routes.

### Principal request contracts

| Operation | Accepted input and important constraint | Success semantics |
| --- | --- | --- |
| POST /auth/login | username, password, optional boolean remember | user object and cookie; no returned token |
| POST /auth/google/start | intent login/signup/link, optional safe returnTo | URL to navigate; flow cookie |
| POST /auth/google/complete-signup | display_name, education_level, optional age_band/gender; verified pending Google identity | 201 learner; no academic records |
| POST /auth/signup/email and /auth/signup/verify | Email/lang, then six-digit code bound to signup cookie | Enabled PIN-signup verification flow |
| POST /auth/register-student | Verified email flow plus validated academic profile and PIN | 201 student/enrollment through scoped registration function |
| POST /auth/change-credential | new_secret, current_secret unless recent Google verification | Updates own PIN/password; revokes other sessions |
| GET or POST /student/prediction | Optional code_module and code_presentation query | GET may use current-day cache; POST bypasses cache but upstream inference remains GET |
| PUT /student/scenarios/{enrollment_id} | Scenario inputs/activity accepted by saveScenario validation | Saved isolated JSON and revision; no academic mutation |
| GET /student/scenarios/{enrollment_id}/prediction | Owned saved scenario | Hypothetical result; 409 for stale, invalid or conflicting evidence |
| POST /chatbot/chat | question at most 2000 characters; optional session_id at most 100, mode and document_ids in canonical mode | Nonempty answer or typed failure; academic and general scopes separated |
| POST /lecture-scribe/jobs | youtube_url, clean boolean, language auto/ar/en | 200 compatible stored reuse or 202 accepted/shared work |
| GET /lecture-scribe/jobs/{jobId}/transcript | kind raw or cleaned | Plain UTF-8 text, optional Content-Language |
| POST /question-generator/generate | Multipart file, num_mcq, num_tf, num_essay | Provider JSON result; upload 4 MiB maximum |
| POST /lecture-study/lectures | Validated YouTube source plus optional owned enrollment; Idempotency-Key | 200 ready replay or 202 preparation job |
| POST /oral-exam/sessions | language en/ar and source union; Idempotency-Key 8–100 word/hyphen characters | 201 session; source is text, owned transcript or ready study lecture |

Request bodies and success envelopes vary between modules. The OpenAPI file provides the complete operation inventory, selected explicit schemas and evidence links, with intentionally unconstrained provider JSON where a stable full response contract is not verified. It must not be used to infer a uniform response DTO. Existing api-contracts.md and oral-exam.md contain additional maintained details; executable validators take precedence when they disagree.

### Limits and error handling

Global JSON parsing is capped at 128 KiB. Quiz generation accepts PDF, DOCX, TXT and PPTX files, limits each count to 0–10 and requires at least one question. Its gateway reads a small multipart allowance above the 4 MiB file bound. Oral material extraction has its own supported formats, parser/ZIP limits and worker isolation; do not apply the quiz upload contract to it. Canonical chatbot document upload uses application/octet-stream with a plain filename query and a 2 MiB raw body limit.

Common statuses include 400 invalid request, 401 absent/expired credentials, 403 role/CSRF rejection, 404 unknown or inaccessible owned resource, 409 incompatible state or evidence conflict, 413 size limit, 429 budget exhaustion and 502/503/504 provider, dependency or timeout failures. Not every route uses every status. Some legacy dashboard handlers return 500. Preserve message/code details and Retry-After where supplied rather than mapping all errors to a sign-in problem.

Chatbot failures have string error, code and retryability metadata with a request identifier. A gateway deadline covers authentication, persistence and provider work; a provider timeout does not mean the account should be discarded. /chatbot/health makes a nonmutating readiness request and reports real_ai_verified=false in canonical mode. /api/health is process liveness; /api/ready checks database and migration prerequisites. Neither proves model correctness or availability of every module.

### Idempotency and compatibility

Clock commands, learning queue requests, quiz attempts and oral preparation have explicit request keys where implemented. Reuse the same key for a network retry of the same operation; do not use one key for different payloads. The student /prediction-data/{enrollment_id} PUT alias saves an isolated scenario. /scenarios/{enrollment_id}/actual is deliberately rejected. POST /auth/register-student is feature-gated and requires an unconsumed verified email flow; it is no longer a permanently closed compatibility route. These are API behavior, not absent implementations to silently omit.

Evidence: [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js), [S029](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/csrf.js), [S019](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/session.js), [S030](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/legacySession.js), [S031](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js), [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js), [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js), [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js), [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js).

## 7 Registration and learner access reference

Public Google signup and institutional student-ID signup are separate feature-gated flows. Both are off unless enabled in configuration. Existing linked students can continue Google sign-in without becoming learners.

### Public Google learner

POST /auth/google/start records a login/signup/link intent, hashed flow state, nonce and PKCE verifier. Callback validates the one-use browser-bound flow and verified provider identity. An unlinked signup becomes pending; /auth/google/pending exposes verified name/email. POST complete-signup accepts display_name and education_level (school, secondary, university, postgraduate, self_learner), with optional age_band and gender. The transaction calls edufusion_register_learner, inserts a learner profile, consumes OAuth state and links Google. It creates no students/enrollments rows. A learner has a deliberately nonmatching password hash and cannot set a password or unlink its sole Google identity. Signup has short-window and daily per-network limits.

### Email verified student signup

When PIN_SIGNUP_ENABLED and mail delivery are available, POST /auth/signup/email accepts email and optional ar/en lang. A random six-digit code expires after ten minutes. A hashed browser flow and code digest are stored in email_verifications. Responses conceal whether an email identity already exists. Resend requires sixty seconds, alongside network/address rate limits. POST /auth/signup/verify atomically counts up to five guesses before comparing the code; verification opens a thirty-minute profile window. GET /auth/signup/pending exposes the verified email only for the current flow.

POST /auth/register-student requires that unconsumed verified flow plus validated student identifier, name, PIN, course and academic profile. edufusion_register_student creates only a new student and first enrollment, while the caller transaction consumes verification and links the email identity. Conflicts do not overwrite existing accounts. The function fixes search_path and revokes PUBLIC execute, conditionally granting only the narrow capability to the runtime. Proof of mailbox ownership does not independently establish institutional eligibility.

### Access and budgets

Learners are application accounts with user: owner keys and no academic enrollment. Student/admin prediction routes and academic-assistant scope checks deny them academic records. The learner EduPredict page is informational. Common learning tools preserve ordinary owner checks. limits.js stores per-learner and shared daily limits in PostgreSQL: AI 40/2000, lectures 3/100, oral exams 3/100 and uploads 20/1000 by default. The corresponding environment options can override these values. A daily window is a rate-limiter window, not a promise of reset at local midnight. Students/staff skip learner-specific daily budgets while general burst checks still apply.

Production email uses Nodemailer SMTP with file/URL access disabled. Development without SMTP can log codes; no actual email was sent during documentation validation.

Evidence: [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js), [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js), [S034](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js), [S003](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/queries.js), [S035](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/mailer.js), [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js), [S037](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/019_student_registration.sql), [S038](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/020_email_verification.sql), [S039](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/021_public_learners.sql).

## 8 Oral Exam WebSocket reference

### Establishment and identity

The exact upgrade URL is /api/oral-exam/realtime. It accepts the session cookie sent by the browser. Query tokens are not required. The upgrade checks feature configuration, Origin against the configured origins or same Host, exact URL and a 100-client limit. The server then requires a JSON hello within ten seconds, authenticates the cookie and resolves ownership of the named active exam. A successful HTTP upgrade alone does not establish an authenticated oral session.

Client hello fields are type='hello', sessionId UUID and optional connectionKey UUID plus connectionAttempt integer from 1 to 2147483647. Supplying a capability requires its monotonic attempt counter. An atomic claim rotates the lease token. A previous local socket is closed with 4001; writes from old processes are fenced by the database token. A busy claim can close with 4429. Reconnection preserves expires_at, current question, stored answer and assessment.

### Message contract

| Direction | Type or frame | Essential fields and meaning |
| --- | --- | --- |
| Client to server | hello JSON | sessionId, optional connectionKey/connectionAttempt |
| Client to server | Binary audio | Signed 16-bit PCM 16 kHz; even byte count; at most 6400 bytes accepted per frame while listening |
| Client to server | played JSON | sequence acknowledges current question playback; closing playback also accepts played |
| Client to server | playback_failed JSON | sequence; fall back to readable question and microphone |
| Client to server | end JSON | Requests completion with student_ended reason |
| Server to client | welcome JSON | session and connectionId after claim |
| Server to client | state JSON | state such as thinking, speaking, listening, connecting_audio, closing, ended or error |
| Server to client | question JSON | question, sequence, kind, remark, transition |
| Server to client | audio JSON | Base64 encoded MP3; sequence or kind='closing' |
| Server to client | clock JSON | expires_at and server_now, sent during lease heartbeat |
| Server to client | audio_unavailable JSON | sequence; persisted text remains the question |
| Server to client | error JSON | message, retryable and retry_after_ms where supplied |
| Server to client | closing JSON | text before final closure |
| Server to client | ended JSON | Final public session view |

The server maxPayload is 12000 bytes and compressed messages are disabled. Per-second incoming traffic above 100000 bytes closes with 4508. A send buffer above 3 MiB closes with 4503. Ping/lease renewal runs every five seconds; no pong for more than thirty seconds terminates the socket. These are implemented bounds, not measured latency targets.

### Lifecycle and close semantics

The exam deadline is fixed at ten minutes after start. Playback may wait up to sixty seconds before text fallback. Voice transcription uses ElevenLabs realtime STT and forwards final text to the examiner; interim text is kept ephemeral. TTS failure permits a text question while microphone transcription continues. A recoverable provider error preserves progress; persistent generation errors may stay connected and explicitly failed to avoid futile reconnection loops.

Normal completion closes with 1000. Other server meanings include 4001 resumed connection, 4400 repeated handshake, 4403 unavailable session/authentication failure, 4408 initial timeout, 4409 conflicting ownership, 4429 busy lease, 4500 connection/provider failure, 4503 slow client and 4508 excessive audio rate. Code 4401 has a conditional authentication-expiry timer, but the default cookie identity resolver does not return an expiry timestamp; continuous HTTP-style cookie revalidation during an established socket is not demonstrated. Do not promise that logout instantly terminates every established oral socket.

A five-second process sweep expires disconnected sessions and retries pending evaluations while enabled. Browser and server reconnect behavior must be evaluated together with proxy lifetime, mobile network changes and provider quotas. Stored sessions and old reports can be queried by HTTP after the transport ends.

Evidence: [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js), [S040](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/voice.js), [S041](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/store.js), [S042](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/hooks/useOralExamVoice.js), [S043](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/oralExamResume.js).

## 9 EduPredict academic risk integration

### Purpose inputs and outputs

EduPredict presents risk estimates for an authenticated student's academic enrollment and supports administrators reviewing current risk. Gateway queries consume course presentations, academic clocks, assessments, student assessments, VLE events, enrollments and prediction rows. Module/presentation parameters select an enrollment within the student's own query results. Names or arbitrary body student IDs do not override this boundary.

The actual result can contain risk_probability, risk_level, at_risk, threshold_used, recommended_action, explanation, model_confidence and data_completeness as supplied or stored. These names do not establish calibration, accuracy or a validated confidence interpretation. Current cached predictions match the enrollment's academic clock day and select the newest created_at.

### Actual workflow

GET /student/prediction checks enrollment and current-day cache, then calls the external student's prediction endpoint if needed. POST bypasses the gateway cache but still uses an upstream GET. The gateway does not select the external persistence route for a student refresh. Provider authentication is constructed server-side. Failures are categorized and logged with a request identifier without returning provider credential errors as successful predictions.

Admin paths can request an arbitrary student prediction, list current at-risk students and run a bounded demo batch. Only admin has those gateway permissions. Clock changes commit separately from batch regeneration, so a model outage returns warnings after a successful clock update.

### What-if workflow and isolation

A scenario stores simulated activity and assessment inputs, the course day, evidence snapshot and revision in edufusion_student_scenarios. The gateway compares saved state with current evidence and classifies it as current, needs_reevaluation, stale or invalid. Stale course day and invalid referenced assessments prevent evaluation. Evaluation calls the external /students/{id}/scenario-prediction integration and verifies the local evidence again before conditionally attaching the hypothetical result to the same revision.

The provider is expected to apply simulation to a copy of raw evidence and use its normal feature pipeline, as described by the integration contract. The provider implementation, features, model weights and training were not inspected here. Current gateway student routes do not write simulated scores or VLE events into academic source tables. The retained scenario applications table is historical schema; its existence does not authorize a current student apply operation.

### Ownership evaluation and limitations

This repository owns identity selection, current cache lookup, scenario validation, state persistence and result presentation. The prediction model, feature engineering, training set, splits, calibration and predictive metrics are external and not verified from available evidence. Demographic columns in a development schema do not prove a documented dataset provenance or an approved fairness policy.

Regression tests exercise ownership, scenario isolation, stale evidence, conflict handling and read-only upstream behavior. They measure engineering contracts, not real-world predictive performance. Before institutional use, obtain a versioned model card, dataset authorization, subgroup error analysis, calibration results and an intervention policy. These are proposed validation requirements rather than completed project achievements.

Evidence: [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js), [S003](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/queries.js), [S023](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarios.js), [S044](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarioActual.js), [S045](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js), [S046](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/StudentPredictionPage.jsx).

## 10 LectureScribe and document question generation

### LectureScribe purpose and pipeline

LectureScribe converts a single supported YouTube video into raw and optionally cleaned text. The gateway accepts HTTPS URLs only from an allowlist of YouTube hosts, extracts one video identifier and submits a canonical watch URL. Language is auto, ar or en; clean is boolean. Playlists and arbitrary host fetching are outside the accepted contract.

The gateway first seeks compatible durable text by video, requested language, processing mode and known format provenance. It can attach a new owner entitlement to reused content or join an in-flight job. Compatibility prevents a historical translated/unknown-format result from being presented as a fresh native-language transcription. A reused job is still scoped to the caller's saved entitlement.

New work is sent to the external provider with a gateway credential and callback URL when configured. The browser polls gateway saved-job routes. A signed timestamp/job/status callback triggers synchronous persistence of completed text, and syncLectureJobs.js offers a separate recovery path for unwatched jobs. A failed transcript fetch must not be acknowledged as a durably stored completion. Provider job eviction does not remove text already stored by EduFusion.

### LectureScribe outputs ownership and limits

Saved jobs expose status, progress, mode, title, language and available transcript kinds. Transcript reads return text/plain. Non-admin access requires an entitlement; admins can inspect the saved library. Ownership is not inferred from the provider's former global job listing. The external transcription and cleaning implementations, their current speech models and accuracy are not verified from this checkout.

Risks include incorrect transcript words, speaker ambiguity, translated historical material, unavailable videos, provider loss before persistence, permission to process supplied content and provider retention. No word-error rate or multilingual accuracy conclusion is established. Gateway library/reliability tests verify canonicalization, compatible reuse, owned access, callbacks and persistence through mocked provider states.

### Question Generator purpose and pipeline

Document question generation accepts a nonempty PDF, DOCX, TXT or PPTX file, at most 4 MiB, through a multipart request. num_mcq, num_tf and num_essay are integers from zero to ten with a positive combined count. The gateway validates the container request and forwards it to the configured quiz service with server-side provider authentication. The request budget is 170 seconds.

The gateway validates optional difficulty easy/medium/hard and output language auto/ar/en, forwards them and adds a parsed quiz on a successful supported response. The practice UI scores objective items locally and displays essay model answers; unsupported text formatting falls back to the original question text. The gateway relays the remaining provider JSON. A fully versioned provider response schema and provider-side extraction/model internals are not established by this source. Document-based generation must not be described as local model training. Its visible UI supports selecting counts and reviewing generated results; output usability does not prove factual or pedagogical validity.

### Saved transcript tools are a distinct path

lectureTools/index.js provides grounded chat and practice questions over stored transcript text. Canonical mode calls configured chatbot and quiz services. Its alternate provider path uses Groq-compatible model transport. The context budget is 60000 characters; long transcript selections use lexical relevance rather than claiming full-document context. Per-owner quizzes are stored separately. These tools differ from the queued local Lecture Study engine documented next.

Generated questions can contain wrong answers, weak distractors or unsupported premises. Counts, parsing and citation validation are functional checks, not human-reviewed academic quality. Source material must be treated as untrusted data. Provider-mocked tests and historical real-provider screenshots must be reported with their own dates and scope.

Evidence: [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js), [S020](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js), [S047](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/syncLectureJobs.js), [S031](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js), [S048](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureTools/index.js), [S049](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureLibrary.test.js), [S050](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureReliability.test.js), [S051](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Placeholders.jsx).

## 11 Visual study notes integration

Visual study notes are a separate LectureScribe-owned processing path exposed through /api/lecture-scribe/visual. The gateway authenticates the user, validates a single supported YouTube source and derives opaque provider identity headers server-side. A user can list, create, cancel or retry their own provider requests, open a completed lecture as a note job, and access the reader, note JSON, approved assets and PDFs.

The upstream service owns note extraction, slide analysis, lettered annotations, takeaways, questions, assembly, storage and PDF rendering. Those algorithms and model identities are not implemented or inspected in this repository. The gateway relays their contracts rather than claiming its local Lecture Study engine generated the visual material.

The reader HTML and allowlisted static files are served on the application origin under the visual prefix. The gateway rewrites approved frontend links and inserts the reader base metadata. File paths are allowlisted and reject traversal; job/request identifiers use fixed 32-character hexadecimal validation. The regex static route represents an allowlisted remainder path, not a general arbitrary-file proxy.

Provider calls normally have a 30-second budget. Note JSON permits a 16 MiB response, approved assets up to 8 MiB and PDF downloads up to 48 MiB with a 170-second budget. A missing upstream health route reports the feature disabled; readiness also reports worker/PDF availability. Learner lecture/AI budgets apply to the relevant creation/retry/open actions.

Visual explanations and slide interpretations can be wrong or incomplete. Provider worker availability, visual grounding accuracy, accessibility of the upstream reader and copyright/consent for supplied material require separate assessment. Offline route/component tests establish proxy and UI contracts, not OCR/vision quality or learning gain.

[S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js), [S053](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx), [S054](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js).

## 12 Chatbot academic and document assistance

### Routing and knowledge boundaries

The chatbot accepts a bounded question and conversation session identifier. Academic questions about a student's own standing are intercepted by academicAssistant and answered from authorized gateway records. A student's request for another student's records must fail the academic boundary. General university assistance is sent to the configured external chatbot. The general provider must not receive private academic exchanges from the local history scope.

Canonical identity mode uses a signed server-side identity exchange and a service-owned workspace. A conversation identifier is derived from the namespaced owner and local session ID. Document mode can include validated document UUIDs; upload, deletion, original-content download and lecture import go through gateway routes and the scoped external service. User interfaces do not choose arbitrary external owner identities.

### Private and shared knowledge

Private documents are uploaded as bounded binary bodies with a plain filename. Import from a lecture requires the caller's saved-job entitlement and uses already stored text, rather than triggering transcription or copying another database. Shared documents are readable to authenticated users where configured, while management is admin-only. Downloads carry a restrictive content security policy and attachment semantics.

The external service owns canonical non-academic conversation history, retrieval storage and revocation. Such answers are not duplicated into legacy local chat history. In legacy integration mode, the gateway scopes conversation IDs, sends only appropriate general history and persists completed exchanges locally. General chat rejects reserved lecture: session IDs to prevent cross-workspace history operations.

### Reliability and failure behavior

The chatbot has an overall 80000 ms deadline, including local authentication and storage; the health path has an 8000 ms budget. Cancellation aborts upstream work and prevents a subsequent provider operation from starting after the caller has gone away. Empty or malformed successful responses are typed invalid-provider failures, not empty successful answers. Retryability and Retry-After help the UI distinguish busy, timeout, identity and configuration failures.

Health is nonmutating readiness and does not initialize a workspace or invoke paid AI. Canonical health explicitly reports real_ai_verified=false. A ready dependency is not an answer-quality metric. The latest baseline commit hardens these failure mappings and browser recovery, which makes older reviews incomplete descriptions of the current contract.

### Models data and evaluation

The external university chatbot's current retrieval corpus, vector store contents, ranking, model, prompt and dataset provenance are not verified from available source. Local academic-assistant code can use a model-backed route/answer path and fallback factual formatting; inspect its provider configuration rather than naming the university chatbot's model from that code. No external architecture diagram here claims a MongoDB or Qdrant connection from the gateway; those stores appear in historical/operational descriptions of a separate deployment.

Tests cover canonical identity, document ownership, safe history scoping, unreachable dependencies, invalid responses, request deadlines and UI recovery. These do not measure academic answer correctness. Proposed evaluation should compare supported answers with source-grounded references, test refusal and cross-owner boundaries, and evaluate Arabic and English separately. Student records, uploaded documents and prompts may be sensitive; external retention and deletion evidence remains a deployment-specific gap.

Evidence: [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js), [S055](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/academicAssistant/index.js), [S056](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotIdentity.js), [S057](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatScope.js), [S058](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotErrors.js), [S059](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotAuthDeadline.test.js), [S060](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotCanonicalRoutes.test.js), [S061](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/hooks/useChatbotConnection.js).

## 13 Lecture Study local retrieval and practice

### Inputs and preparation

Lecture Study is an optional workflow enabled by its feature flag and separate learning database. It accepts a validated lecture source or imports an owned LectureScribe job. Optional enrollment linkage is checked against the authenticated student's main database enrollment. Browser-supplied transcript text and arbitrary provider URLs are not trusted as import provenance.

A source_key deduplicates prepared content, while study_members scopes access. The queue records prepare, chat or quiz jobs with an owner request key. The worker acquires eligible jobs under a database lock, refreshes its lease and starts Python through JSONL standard I/O. It can recover stored transcripts before asking the external transcription service. Model or provider failure produces a failed/retryable job state rather than silently labeling work ready.

### Processing and retrieval

engine.py uses qwen2.5:7b-instruct by default at a configurable Ollama-compatible endpoint. The configuration is a default, not proof of the model installed on a host. With embeddings enabled, intfloat/multilingual-e5-small runs on CPU with normalized 384-dimensional embeddings and trust_remote_code=false. Queries and passages receive their appropriate prefixes. An explicit lexical mode is available; it does not justify claiming semantic retrieval.

Preparation chunks the transcript into at most 500 chunks, records stable chunk IDs and sections, produces section summaries and concepts, and validates citations. Chat combines lexical retrieval with compatible embeddings when present. It includes a bounded evidence selection of roughly 6000 characters and recent conversation context. Empty evidence can produce a no-evidence answer instead of invented citations. Generated JSON is checked again in Node before completion is stored.

The engine uses transcript language, or a script-based auto heuristic, and generates English or Arabic output. A heuristic based on script distribution is not a validated language-identification model. Prompt instructions treat evidence as quoted untrusted data, which reduces but does not eliminate prompt-injection and hallucination risk.

### Outputs and practice

Prepared lectures provide transcript, summary, sections, concepts and chunks. Chat returns an answer, citation identifiers and retrieval mode. Quizzes contain mcq, tf or essay items with prompts, choices where appropriate, answers, explanations, concepts and citations. Node validation checks requested counts, duplicate prompts, answer types, MCQ distinct choices and essay rubric presence.

Attempts are owner-scoped and idempotent. Recommendation routes aggregate objective feedback; a weak concept requires at least three graded observations and a correct fraction below 0.6. Linked current academic prediction data can be displayed as context. The response explicitly says academic_records_changed=false. This is a deterministic study recommendation rule, not a trained personalization model or evidence of improved outcomes.

### Operational constraints and evaluation

Jobs have lease tokens, automatic attempt limits and a separate retry budget. Daily usage is retained in study_usage so removing visible work does not reset the ledger. Content preparation can be long-running; worker heartbeat and stage changes are the useful readiness indicators. The engine's generation call allows a 240-second HTTP timeout; the queue and lease design must be considered alongside that budget.

The Python tests inject generation/embedding behavior and exercise normalization, retrieval and validation without downloading models. Gateway tests cover queue behavior, ownership, attempts, usage and membership. Real Ollama performance, embedding download integrity in an installed environment, retrieval recall and educational correctness were not measured in this audit. Hardware sizing, current local model availability and provider costs remain unverified.

Evidence: [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js), [S025](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/store.js), [S062](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/contracts.js), [S014](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/lectureStudyWorker.js), [S015](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py), [S063](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py).

## 14 Oral Exam adaptive voice practice and scoring

### Material and preparation

Oral Exam is locally orchestrated practice over a ready owned study lecture, an entitled transcript or pasted normalized text from 100 to 90000 characters with a title. Document extraction runs through a bounded ingestion worker before session creation; the extraction route returns normalized text for review and does not itself persist an exam. Source resolution and private context construction happen server-side.

Feature readiness requires ORAL_EXAM_ENABLED and the configured language-model key, ElevenLabs key and both Arabic and English voice identifiers. The model transport defaults to OpenRouter with openai/gpt-oss-120b and permits a validated base/model override. The default is a configuration fact, not proof of the effective provider or model on a deployment. Other modules also expose a Groq transport; do not confuse it with the oral-exam default.

### Interaction and adaptive control

Starting creates a fixed ten-minute stored deadline. A prepared first question can be generated while instructions are read, before active voice interaction. The socket claims an owner-scoped lease and sends persisted questions, audio and clock updates. ElevenLabs STT uses scribe_v2_realtime with pcm_16000 audio and VAD commit. Speech generation uses eleven_flash_v2_5 and MP3 output. Audio/provider internals remain external.

The examiner classifies answers and conversational controls such as repeat, clarify, dont_know and unclear. Control exchanges remain attached to the current question without being scored as new answers. Allowances and progression prevent unlimited clarification loops. Core, follow-up and bonus questions are tracked separately. A malformed next proposal can be recovered after saving the accepted assessment; reconnect must not re-grade a saved answer simply because its next question failed.

### Grounding and grading

Structured outputs are validated with Zod-derived schemas. New grounded questions select evidence-backed criteria and citation IDs from the server context. Assessment validation checks evidence scope and rebuilds stored assessments; cited identifiers are a provenance check, not a proof that the model's semantic judgment is correct. Grounding versions preserve compatibility with earlier sessions.

The final core report is computed in grading.js. Understanding and accuracy each weigh 35%, completeness 20% and communication 10%. For a concept with follow-ups, the initial assessment contributes 60% and the mean follow-up assessment 40%; otherwise the initial assessment stands alone. Concept scores are averaged. Valid answered turns only contribute, and incomplete coverage and unassessed answers are reported explicitly. Required concepts default to five, bounded from one to eight by configuration.

An optional bonus uses the best completed bonus assessment only, requires all core concepts completed and is capped at five points; the final score is capped at 100. A model-generated narrative does not replace the deterministic aggregate. Core results and narrative evaluation have separate states so provider failure can leave useful saved evidence and retryable feedback.

### Data and limits

Sessions store source metadata, private material context, language, status, timestamps, leases, interruptions and evaluations; turns store questions, transcripts, assessments, exchanges and rubric references. Upload bytes are not stored by the extraction endpoint. The code does not establish a provider-side deletion or zero-retention guarantee for submitted text or audio.

The realtime protocol has bounded frames, traffic, reconnect fencing and heartbeat checks described in the separate WebSocket reference. The sweep depends on a running enabled process. TTS failure can fall back to displayed question text while STT remains available. A provider quota is shared across accounts; changing accounts does not increase the provider allocation.

### Evidence and educational limits

Tests cover material extraction, deterministic grading, grounding validation, conversation controls, leases, resume, model failures, quota handling and voice contracts with fakes. Historical browser/mobile reports provide dated observations only. No controlled human-grader agreement, speech recognition error study, accent fairness evaluation, construct validity or student learning gain result is established. Scores are practice feedback and should not be treated as validated academic marks.

Evidence: [S064](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/material.js), [S065](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/ingest/index.js), [S066](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/examiner.js), [S067](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/modelProvider.js), [S068](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/grounding.js), [S069](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/grading.js), [S040](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/voice.js), [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js), [S070](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrading.test.js).

## 15 Security privacy and threat assessment

### Trust boundaries and safeguards

The principal boundaries are browser to gateway, gateway to main database, gateway/worker to learning database, gateway to external AI/identity providers, WebSocket to voice/model providers and release-controller to build/runtime infrastructure. Client-side route protection improves navigation; authorization still belongs to the gateway. Model output and uploaded source material remain untrusted.

Sessions store only token digests, enforce active accounts, idle/absolute expiry and explicit revocation. Cookie options are httpOnly, SameSite=Lax, path=/ and Secure in production by default. New sign-in revokes a carried old token to limit fixation. Credential comparison uses bcryptjs and explicit PIN provenance. Legacy values are conditionally upgraded so concurrent resets are not overwritten. Account status is disclosed after credential verification rather than through an unauthenticated account enumeration response.

Google uses state, nonce, PKCE, an httpOnly flow cookie and single-use stage transitions. Identities match stable provider subject, not email alone. The server validates configured domains and verified email where required. These mechanisms establish provider identity; they do not by themselves verify institutional enrollment entitlement or provide multi-factor authentication guarantees.

### Assessment matrix

ASVS 5.0 is used as a review reference by category; no requirement-level certification is claimed. Source inspection and offline tests are distinct from live configuration verification.

| Control category | Implementation and tests | Status and remaining risk |
| --- | --- | --- |
| Session management | session.js; authMigration and protectedAuthMigration tests | Implemented and offline-tested; live proxy/cookie settings unverified |
| Authentication | studentPin.js, auth.js, googleOAuth.js; googleAuth tests | Credential and OAuth controls; no formal institutional enrollment proof |
| CSRF and origins | csrf.js, corsOrigins.js; cors/auth tests | Cookie writes require custom header/origin; trusted-origin configuration must be reviewed |
| Authorization | requireRole and owner-scoped stores; platform, lecture, canonical chatbot tests | Negative cases covered; advisor capability remains narrower than historical claims |
| Data isolation | enrollment checks, owner keys, memberships, lease fencing | Application enforcement; cross-database keys are not SQL constraints |
| Upload processing | bounded multipart, signature checks, ZIP and worker limits; oralExamMaterial tests | No OCR; parser flaws and untrusted text remain risks |
| Rate limiting | PostgreSQL login/account counters and AI limiter | Login counter store is fail-open on outage; remaining credential checks still run |
| Provider credentials | server-side provider headers and signing file configuration; providerAuth tests | Secrets not sent to browser; rotation and provider retention unverified |
| Database connection | verified TLS by default, CA configuration; dbConnection tests | Live grants and TLS endpoints not queried in this audit |
| WebSocket | Origin validation, cookie hello, frame/rate limits, lease claims | Established default cookie socket does not continuously revalidate revocation |
| Logging and errors | safe account stages, request IDs, typed chatbot errors | Generic legacy logs need operational redaction review; no blanket PII-free claim |
| Backup and release | protected adapters and offline controller tests | Live key custody, recovery success and current deployment state unverified |

### Lightweight threat model

| Threat | Assets and boundary | Implemented mitigation | Residual concern |
| --- | --- | --- | --- |
| Forged cross-site write | Browser cookie to gateway | SameSite cookie, custom header, origin checks | Proxy/trusted origin configuration must remain accurate |
| Cross-owner read | Enrollments, lecture jobs, documents, reports | Authenticated ownership, namespaced keys, non-disclosing 404s | Future routes must preserve checks before shared-cache access |
| Stale process write | Oral turns and queued jobs | Rotating lease token and revision comparisons | Failure/recovery still depends on persistent store availability |
| Prompt injection | Documents/transcripts into model | Evidence-as-data instructions, bounded context, structured/citation validation | Model can still produce incorrect or manipulated meaning |
| Resource exhaustion | Upload parsers, sockets, model quota | Size/time/frame/traffic/count bounds and rate limits | Multi-instance budgeting and provider capacity need runtime measurement |
| Release substitution | Source archive to deployed image | Exact-SHA CI, archive validation, immutable provenance, ref recheck | Compromised trusted repository/CI or host remains outside these controls |
| Sensitive-data retention | Local persistence to providers/backups | Scope separation and deletion operations | Complete cross-provider retention and erasure policy not established |

### Public account and email controls

Learners use Google only and cannot acquire a password or unlink their sole identity. Per-owner and shared daily PostgreSQL budgets limit AI requests, lectures, oral exams and uploads; student/staff accounts skip these learner-specific daily limits. Student signup requires a browser-bound hashed six-digit code, ten-minute code expiry, five counted guesses and one-minute resend spacing. Email possession is not independent proof of institutional eligibility. Production mail uses configured SMTP; development without SMTP can print verification codes, so development logs are sensitive. The public Privacy Policy and Terms pages state project policy but do not establish audited compliance or provider retention behavior.

### Privacy and data protection

The system handles student identifiers, names, credential hashes, academic behavior, risk results, questions, documents, transcript text and oral-answer transcripts. Keep such data out of public documentation, screenshots and diagnostic samples. This report contains no student records or environment secret values. Main and learning database backups, canonical chatbot storage and provider-side retention must be considered together.

A student can delete supported personal artifacts and revoke sessions. That does not establish erasure from shared content, retained memberships, backups or external processors. No verified data residency agreement, consent policy, privacy impact assessment, retention approval or subject-rights workflow was found in the inspected implementation. GDPR, ISO 27001 and SOC 2 compliance are not claimed.

### Outstanding security questions

Confirm effective database privileges for the installed runtime; 017 grants only selected auth/credential rights when a named role exists and is not a universal least-privilege provisioning policy. Confirm same-origin TLS and forwarded Host behavior, canonical signing-key rotation, backup encryption/key custody, provider deletion guarantees and live websocket revocation expectations. These are documentation findings; no application security behavior was changed in this task.

Evidence: [S019](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/session.js), [S071](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/studentPin.js), [S072](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/googleOAuth.js), [S029](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/csrf.js), [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js), [S073](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/rateLimitStore.js), [S074](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/providerAuth.js), [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js), [S075](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/017_auth_runtime_compatibility.sql).

## 16 Frontend routing state and accessibility

### Application composition

main.jsx mounts the React application. App.jsx composes LanguageProvider, AuthProvider, BrowserRouter, lazy-loaded pages, Suspense and a global toast surface. DashboardLayout keeps the workspace shell while individual pages load. Reusable components include Brand, BrandedLoader, PageHeader, StatusBadge, EmptyState, ConfirmDialog, MarkdownText, ErrorBoundary and the lecture/oral workspaces.

The approved visual identity is the transparent image artwork in frontend/public/brand. Brand.jsx explicitly uses those crops rather than recreating typography. This report cover uses the same approved mark and wordmark. Screenshot evidence remains in historical review directories; no fictional screenshots were created for this document.

### Routes and role boundaries

| Route | View and access |
| --- | --- |
| / | Public landing page |
| /login and /register | Public account entry; registration depends on Google feature settings |
| /auth/google/complete | Public learner profile completion after Google verification |
| /register/student | Email-verified student academic-profile completion |
| /privacy and /terms | Public bilingual legal information pages |
| /dashboard/edupredict | Learner-only institutional information page; no prediction permission |
| /dashboard | Authenticated workspace home |
| /dashboard/chatbot | Authenticated university/academic/document assistant |
| /dashboard/my-prediction | Student-only actual evidence and scenario workspace |
| /dashboard/admin/at-risk | Admin-only risk inspection |
| /dashboard/admin/clock | Admin-only academic clocks |
| /dashboard/admin/chatbot-files | Admin-only shared knowledge |
| /dashboard/ai-tool | Admin-only AIToolPage; inspect page behavior before treating its name as a separate model |
| /dashboard/question-gen | Authenticated document question generation |
| /dashboard/lecturescribe | Authenticated lecture library and study tools |
| /dashboard/youtube/* | Legacy redirect preserving query/hash to LectureScribe |
| /dashboard/oral-exam | Authenticated voice practice |
| /dashboard/account | Authenticated sessions, credentials and linked identity |

Unknown workspace paths return to /dashboard; other unknown paths return to the public home. Sidebar visibility is role-specific but does not replace backend guards. LearnerHome provides a learner workspace and EduPredictInstitutions is informational; student prediction routes reject learners. New quiz components offer language/difficulty selection, structured practice and an original-text fallback. VisualNotesSection embeds the proxied upstream reader. An advisor account does not gain admin routes because it is staff. A role string in a SQL check does not prove a complete role-specific product journey.

### Authentication and state

AuthContext restores /auth/me before protected pages render. The user is held in memory. A BroadcastChannel synchronizes authentication transitions between tabs. A bounded migration path exchanges a legacy localStorage token only after an unauthenticated session lookup; legacy keys are removed after cookie-session success. An outage during restore creates a retry state rather than a false sign-out.

Axios defaults to relative /api and X-Requested-With. A 401 normally clears local account state and remembers a safe same-app return path; callers can suppress redirects when handling account bootstrap or login themselves. Chatbot service methods explicitly keep the same-origin /api base. Frontend timeouts are module-specific and must be reconciled with gateway/proxy budgets.

Module state is held through React hooks and service helpers rather than an assumed global Redux store. Scenario helpers distinguish actual and hypothetical results. Lecture workspaces use job state/polling; the oral voice hook and resume helpers coordinate microphone, audio playback, reconnect capability and saved sessions. Cleanup on account changes is required because retained browser state is not authorization.

### Language responsive behavior and accessibility

English and Arabic dictionaries are implemented. LanguageProvider persists a language preference and falls back to browser language; useLanguage returns rtl for Arabic. Generated content language is a separate provider/module setting. The Arabic user guide retains API identifiers unchanged.

CSS and component tests cover responsive layouts and selected motion/focus/loading states. Semantic controls, labels, focus behavior, keyboard navigation, reduced motion, contrast, screen-reader announcements and Arabic reading order need a complete manual accessibility review. Test names and responsive screenshots alone do not establish WCAG 2.2 compliance. Microphone permissions and audible output also need accessible fallback review in a working browser environment.

Evidence: [S076](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/main.jsx), [S001](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx), [S077](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/context/AuthContext.jsx), [S078](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/api.js), [S079](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/layout/Sidebar.jsx), [S080](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/index.jsx), [S042](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/hooks/useOralExamVoice.js), [S081](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/Brand.jsx).

## 17 Deployment operations and recovery

### Environment model

Local development uses the Vite frontend on port 3000 and Express on port 5000, with /api proxying through the frontend. The backend Dockerfile is committed. This branch has no frontend/nginx.conf; the root README historically refers to a Dokploy-branch asset. Same-origin reverse-proxy behavior is a hosting requirement, not proof that this exact branch contains its complete frontend proxy configuration.

Vercel import support and provider Render defaults/workflows remain in the repository. They do not establish that every component is currently hosted there. The guarded staging controller is committed under deploy/staging-cicd, with a disabled review policy template. Historical staging acceptance records provide dated evidence for specific releases, not a current health statement. Production topology and runtime settings were not inspected.

![Deployment configuration boundary](../diagrams/deployment.svg)

### CI and guarded staging promotion

CI runs on pull requests and pushes to main with read-only repository contents permission. It installs root/backend/frontend lockfiles, runs npm run check, executes the Lecture Study and deployment-controller Python tests, then audits production dependencies at high severity. A successful check is an engineering gate; it does not call real AI or prove educational correctness.

The external installed controller is designed to poll canonical refs each minute. It accepts only successful push-event CI for the exact SHA/repository/branch/workflow, rechecks the ref before activation and builds a bounded source archive with traversal/link protections. One global nonblocking lock serializes promotion. Immutable image provenance, expected service specification, task convergence and three consecutive healthy smoke samples govern acceptance.

Backend's protected migration adapter requires reviewed encrypted backup, isolated restore, compatibility checks and reviewed additive auth migrations before image activation. LectureScribe's cold-snapshot adapter requires a verified drain contract, no active volume writers and isolated old/new readers. Chatbot activation is limited to its application container and checks that its associated stores remain unchanged. Those external store implementations are not part of this gateway repository.

The committed review policy is disabled and must not be represented as the installed live policy. A failed attempted SHA is retained for operator review rather than retried indefinitely. An accepted SHA is rechecked for drift without automatic rebuild or re-pin. Saved Dokploy image metadata is distinct from a native Dokploy build history entry.

### Startup and health checklist

1. Use the supported Node runtime and install from committed lockfiles in an authorized development checkout.
2. Populate a private backend environment file from .env.example; review required database, origin and optional provider variables by name, not copied production values.
3. Apply migrations only to the intended authorized development database. Keep learning migrations on the learning connection.
4. Start the backend and frontend. If using Lecture Study, enable its feature, prepare its separate database, install the Python requirements in an isolated environment and start worker:lectures with access to the intended local model.
5. Check /api/health for process liveness and /api/ready for main database/migration prerequisites. Check module status routes for feature readiness; Lecture Study worker heartbeat is separate from main readiness.
6. Test account and owner flows in a disposable fixture environment. Do not use warm-up or health as evidence that a paid generation request succeeds.

Student-ID signup additionally needs PIN_SIGNUP_ENABLED plus SMTP delivery, or the explicit development-only mail fallback. Review migrations 019–021 before enabling registration/learners. Visual-note provider state is separate from the ordinary transcript cache; its same-origin reader and PDF relay require upstream readiness. Public /privacy and /terms pages describe policy but are not compliance evidence.

### Monitoring and common failures

| Symptom | Check and interpretation |
| --- | --- |
| Student login 503 while staff login works | Student credential columns and migration ledger; do not bypass provenance validation |
| Browser signs in but subsequent request is unauthenticated | Same-origin /api, Secure cookie, Host forwarding and return origin |
| Google unavailable or expired | Feature flags, matched client settings, exact callback origin and short-lived flow state |
| Main ready but Lecture Study unavailable | LEARNING_DATABASE_URL, feature enablement, learning migrations, heartbeat and model process |
| Lecture provider loses a completed job | Check durable gateway transcript first; inaccessible owned source remains an error |
| Prediction shows no current result | Enrollment, course clock day and external read-only inference; do not relabel a hypothetical cache as actual |
| Chatbot ready but a real answer fails | Typed request code, timeout, identity config or quota; readiness explicitly excludes real AI verification |
| Oral reconnect conflict | Browser attempt counter, lease status and original deadline; never reset time to bypass conflict |
| Clock warning after update | Clock transaction succeeded; rerun permitted regeneration without duplicating the tick |

Log request identifiers, safe stages, revision and known provider codes. Avoid logging tokens, full exception bodies, document text or student records. DB_LOG_QUERIES and module diagnostics require private operational review. No metrics backend, alert coverage, on-call schedule, recovery-time objective or recovery-point objective is established solely by these scripts.

### Backup recovery and incidents

Existing runbooks describe PostgreSQL backup/restore, separate learning backup commands, protected main migrations and staging rollback. Backups must include every relevant store and key dependency; a main dump alone cannot recover learning content or external chatbot documents. Isolated restore and reader checks are required before treating a backup as usable. Test restores must not connect to production providers.

When a release fails, retain the prior immutable image, receipts and private configuration baseline. Do not drop new tables, restore plaintext PIN assumptions or overwrite current content with an old snapshot merely to roll back code. The controller refuses drift to a third image and incompatible reader state. A migration rollback is not guaranteed by image rollback. For suspected data exposure, revoke affected access, preserve sanitized evidence, identify processors and use the institution's approved notification process; a formal incident organization is not defined here.

These instructions describe procedures for authorized operators. No deployment, live migration, backup, provider call or host inspection was performed by this documentation task.

Evidence: [S082](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/.github/workflows/ci.yml), [S083](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/Dockerfile), [S084](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/vite.config.js), [S085](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/README.md), [S021](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py), [S086](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/backend_migrations.py), [S087](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/BACKEND_STAGING_MIGRATIONS.md), [S088](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md), [S089](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/backupLearning.js).

## 18 Literature Review Related Work and Educational Impact

### Purpose and evidence boundaries

This focused review examines all five university cases in the supplied EduFusion hackathon impact brief. It uses the brief as a discovery aid, then checks the cited original publications or institutional reports. Source verification was performed on 29 October 2026. This is a purposive related-work review, not an exhaustive systematic review or meta-analysis: no comprehensive database search, preregistered inclusion protocol or pooled effect estimate was performed.

Three evidence categories are kept separate. Published external findings describe other systems and populations. Verified EduFusion implementation describes source and offline engineering checks at the recorded commit. Proposed EduFusion evaluation describes work not yet performed. No external effect size, satisfaction percentage, cost figure or agreement statistic is an EduFusion measurement or an expected deployment outcome.

### Educational problems and causal pathways

The project addresses a sequence of practical needs: identifying academic difficulty, accessing recorded material, obtaining timely guidance, creating practice opportunities and explaining knowledge through dialogue. The plausible pathway is tool availability, appropriate use, useful learning or support action, and eventual educational outcome. Implementation establishes the first step only. A causal claim about retention or attainment also requires evidence that users received the intended intervention, a defensible comparator, measured outcomes and control of alternative explanations.

The five cases support investigation of these pathways, but they do not form a common experiment. A reported before-and-after retention change is not equivalent to a randomized enrollment effect. Survey recommendation is not attainment, item-writing speed is not learning gain, and agreement between models is not independent grading validity. Outcomes therefore remain separate rather than combined into a universal educational impact score.

### Case one StudentAnalyse at Czech Technical University

**Published evidence.** The Open University reports that CTU's Faculty of Mechanical Engineering used StudentAnalyse with tutor interventions in 2015/16–2018/19. Its historical average first-year dropout/failure rate of 37% was compared with 19% after implementation: an 18 percentage-point difference. The institution attributes 422 additional continuing students and CZK 27.9 million in funding income to the deployment. This is an institutional impact account, including a vice-dean's confirmation, rather than randomized evidence isolating prediction from advising or cohort changes [L1].

The linked updated KMi manuscript describes model development using 994 students in 2013/14, verification using 917 in 2014/15 and subsequent tutor intervention cohorts. Its credit/progression context explains why academic milestones mattered [L2]. The impact report's longer deployment window must not be confused with the manuscript's four-year analysis. [L1](https://computing-research.open.ac.uk/impact-cases/using-predictive-learning-analytics-to-improve-student-retention/), [L2](https://oro.open.ac.uk/58597/1/5FS-pub-final.pdf).

**Comparison with EduFusion.** EduPredict similarly exposes academic evidence and risk to support human interpretation. EduFusion's student what-if plan additionally separates simulated evidence from institutional records. The gateway has admin risk lists, but a complete advisor case-management/intervention delivery workflow and recorded retention outcomes are not established. The CTU model, milestone rules and data are not the verified internals of EduPredict. The engineering contribution to investigate is whether isolated scenarios and explicit evidence freshness help students plan without corrupting academic truth; its educational value remains a testable hypothesis.

### Case two ClassTranscribe at the University of Illinois

**Published evidence.** Angrave et al. (2020) describe three engineering-course cases using searchable captioned video, transcripts and video-moment links. The CS course had 271 students and changed its instructional delivery. Lowest-quartile performance was reported 3.3 percentile points above earlier semesters. Separate surveys reported 77% exam-preparation usefulness among 206 responses and 96% recommending reuse among 239. These denominators are not the CS cohort size. Historical comparisons, changed teaching format and self-selected use limit causal attribution; perceived usefulness is not a measured learning gain [L3]. [Publisher record](https://peer.asee.org/34796), [institutional full text](https://publish.illinois.edu/ilearngroup/files/2020/05/ASEE-2020-ClassTranscribe.pdf).

**Comparison with EduFusion.** LectureScribe supplies durable transcript access and lecture-specific practice; the queued Lecture Study engine adds summaries, chunk retrieval and citations. This is a meaningful content-access analogy. It does not establish feature parity with ClassTranscribe's accessible player, course-wide search, timestamp deep links, instructor analytics or documented disability access. A transcript endpoint alone does not prove that any of those interfaces exists. EduFusion should test locating a specified explanation, source navigation, transcription errors and task completion with diverse learners, separately from later retention or examination outcomes.

### Case three Pounce at Georgia State University

**Published evidence.** Page and Gehlbach's 2017 article reports a 2016 randomized field trial of personalized admissions SMS, task-linked reminders, answers and staff escalation. Among 7,489 admitted students, assignment was stratified by prior commitment to GSU; the committed subgroup numbered 1,948. Its on-time GSU enrollment effect was +3.3 percentage points, with standard error 0.016 in Table 6. Relative to the subgroup control enrollment of 84.6%, this is approximately 21.4% lower non-enrollment, not a 21-point gain. Effects for uncommitted admits were essentially zero. The intervention combines outreach and support; it does not isolate a generic chat interface or establish later degree completion [L4]. [Original article](https://journals.sagepub.com/doi/full/10.1177/2332858417749220).

**Comparison with EduFusion.** EduFusion offers reactive university/document questions and protected academic answers. The inspected code does not implement Pounce's admissions task records, personalized outbound SMS campaign or documented staff handoff workflow. Google signup is public learner account creation, not an enrollment-support intervention of the studied kind. The closest contribution to evaluate is trustworthy, owner-scoped access to academic information; a future outreach study would first need an implemented delivery and escalation workflow. Claims about reducing university administration workload require timed staff measurements, not extrapolation from another chatbot.

### Case four AI assisted questions at the University of British Columbia

**Published evidence.** Al-Najafi et al. (2026) report a participant-blinded, single-center randomized trial conducted on 8–9 December 2024. It randomized 258 first-year medical students, 127/131 by arm, to 112-item formative open-resource exams built by two teams of senior students using identical objectives. ChatGPT generated and Gemini validated AI-assisted items. Mean preparation time was 4.2 versus 19.6 minutes per item; the rounded-means reduction is 78.6%, approximately 79%. Student-written items had higher discrimination, 0.25 versus 0.19; non-significant perception differences do not establish equivalence. Retrospective registration, a student-author comparator and the low-stakes setting constrain inference; neither perceived preparedness nor high-stakes validity was improved by assumption [L5]. [Original article](https://link.springer.com/article/10.1186/s12909-026-09671-0).

**Comparison with EduFusion.** EduFusion generates questions from documents or saved lecture evidence, validates supported counts and stores practice artifacts in the relevant workflow. This does not reproduce the trial's curriculum-matched, human-supervised development protocol, two-model validation or medical exam design. The 79% figure cannot be applied to the gateway's response time or an instructor's end-to-end authoring work. An appropriate evaluation should log source preparation, generation, review, correction and rejected items, then assess usable-item yield and item quality against a declared human comparator. Different question types and languages need their own evaluation.

### Case five Viva at NYU Stern

**Published evidence.** Ipeirotis and Rizakos report two undergraduate cohorts, 36 students in Fall 2025 and 37 in Spring 2026. Voice interviews were graded by a three-model council with deliberation and human-audit rules. Perfect agreement pooled across five rubric dimensions rose from 29% to 74% in Fall and 49% to 86% in Spring. These are dimension-level model-agreement rates, not percentages of correctly graded students. Under-one-dollar marginal grading excludes the voice subscription, authoring and human review; the Spring grading cost is estimated. Formal blinded expert validation remained future work. The inspected version is arXiv v3, dated 26 July 2026; its record identifies a Communications of the ACM publication [L6]. [Versioned manuscript](https://arxiv.org/html/2603.18221v3).

**Comparison with EduFusion.** Both systems use spoken follow-up and transcript-based assessment, but EduFusion uses a ten-minute practice session with source-grounded criteria, persisted leases and deterministic score aggregation. It does not implement the reported three-model deliberative council. Its transport resilience tests and arithmetic grading tests do not measure agreement with experts. No comparable per-exam billing evidence or student cohort exists in this audit. A defensible contribution to investigate is reproducible practice feedback under interruption, with separate tests of semantic grading validity, audio transcription errors and equitable interaction in English and Arabic.

### Verification of the supplied brief

| Case | Primary evidence checked | Qualification applied to the brief |
| --- | --- | --- |
| StudentAnalyse | University impact account and updated KMi manuscript | Institutional attribution and intervention package; manuscript and longer impact windows distinguished |
| ClassTranscribe | Publisher record and Illinois-hosted paper | Survey denominators separated from course cohort; historic comparison kept distinct from causal effect |
| Pounce | Original AERA Open article, methods and outcome tables | Committed subgroup and absolute versus relative change retained |
| AI question generation | Original BMC Medical Education article, methods, feasibility and limitations | Publication date separated from intervention date; comparator and review costs stated |
| Viva | Versioned full manuscript and arXiv publication metadata | Cohort-specific dimension agreement, limited validity evidence and marginal cost scope preserved |

The supplied document was reviewed as research material. Its presentation labels do not make all five cases randomized experiments. Some DOI resolver endpoints were inaccessible; publisher, institution or author-manuscript alternatives supplied the original evidence. The separately published ACM version was not independently read, so the detailed Viva extraction is pinned to v3.

### Defensible gaps and candidate contributions

These are gaps in the evidence available for this EduFusion implementation, not claims that no other researcher has addressed them. The five selected cases are insufficient to establish global novelty. A broader systematic search and a prior-art review would be required before describing any feature as a first or unique contribution.

The platform offers an opportunity to study integration across risk explanation, content-based practice and voice revision while preserving account and data boundaries. That integration is implemented at the engineering level; its contribution to learning remains unmeasured. Candidate questions include whether students distinguish hypothetical from actual predictions, whether grounded citations help them correct misconceptions, and whether interruption-resilient oral sessions preserve both usable feedback and confidence in the process.

A second gap concerns applicability to the actual user setting. EduFusion has Arabic/English support, but no bilingual controlled learning study, dialect fairness evidence or full accessibility assessment is established. Separate analyses should consider proficiency, transcription quality, reading direction, assistive technology and access to audio equipment without assuming that a language toggle resolves those issues.

A third gap is the relationship between technical reliability and educational validity. Owner isolation, structured JSON and correct score arithmetic are necessary safeguards, yet they cannot prove correct content, calibrated risk or valid oral assessment. Evaluation should retain these layers as separate outcomes so an improved error rate is not relabeled a learning gain.

### Proposed EduFusion educational evaluation

Before collecting student data, obtain appropriate institutional review, consent, data-processing agreements and an accessible participation alternative. Register primary outcomes, assignment, exclusions, analysis and missing-data handling in advance. Choose sample size through a justified power or precision analysis; none is invented here. Use authorized de-identified fixtures for preliminary engineering work.

| Proposed study | Comparator and primary measurement | Additional validity checks |
| --- | --- | --- |
| Risk understanding and planning | Existing evidence display versus scenario-assisted workflow; correct interpretation and planning-task performance | Verify actual/hypothetical distinction, stale-data handling, subgroup calibration only with external model evidence |
| Lecture navigation and practice | Video/transcript baseline versus supported study tools; time and accuracy locating an explanation | Source correctness, accessibility, delayed knowledge measure and use logs |
| University assistance | Existing information access versus the implemented reactive assistant; verified task completion and staff time | Answer support, escalation design if added, privacy failures and language differences |
| Question authoring | Declared human-author process versus source-based generation plus full review; minutes per accepted item | Blinded expert quality, correction/rejection rate and psychometric evidence if used in assessment |
| Oral practice | Declared human-rubric or standard-practice comparator; blinded expert agreement and feedback quality | Transcription error, incomplete coverage, reconnect behavior, repeated-session stability and subgroup fairness |

Retention and attainment need longer follow-up and an intervention design appropriate to those endpoints. Operational costs should include voice, model calls, retries, setup, review, hosting and support. Analyze uncertainty and adverse outcomes alongside benefits. Until these studies exist, EduFusion can be described as an implemented platform with tested engineering behavior and literature-motivated evaluation questions; educational impact remains proposed.

### Academic references

[L1] The Open University. (n.d.). Using predictive learning analytics to improve student retention. Computing Research institutional impact case. [Source](https://computing-research.open.ac.uk/impact-cases/using-predictive-learning-analytics-to-improve-student-retention/). Accessed 29 October 2026.

[L2] Zdrahal, Z., Hlosta, M., & Kuzilek, J. (2016; updated institutional manuscript). Analysing performance of first year engineering students. Data Literacy for Learning Analytics Workshop, LAK 2016. The hosted KMi update includes later intervention evidence; its independent revision date is not established. [Manuscript](https://oro.open.ac.uk/58597/1/5FS-pub-final.pdf).

[L3] Angrave, L., Jensen, K., Zhang, Z., Mahipal, C., Mussulman, D., Schmitz, C. D., Baird, R. T., Liu, H., Sui, R., Wu, M. S., & Kooper, R. (2020). Improving student accessibility, equity, course performance, and lab skills: How introduction of ClassTranscribe is changing engineering education at the University of Illinois. 2020 ASEE Virtual Annual Conference Content Access. [doi:10.18260/1-2--34796](https://doi.org/10.18260/1-2--34796).

[L4] Page, L. C., & Gehlbach, H. (2017). How an artificially intelligent virtual assistant helps students navigate the road to college. AERA Open, 3(4), 1–12. [doi:10.1177/2332858417749220](https://doi.org/10.1177/2332858417749220).

[L5] Al-Najafi, D., Krause, K. D., Wang, Y., Zuo, Q. K., Koblanski, M. E., Leong, C. J., Schmidt, E., Faran, M., Verma, V., Vyas, R., Campbell, M., Hwang, J., Deng, J., & Palepu, A. (2026). Psychometric performance and student perceptions of AI- versus student-generated multiple-choice questions: A single-center randomized controlled trial. BMC Medical Education, 26, Article 1376. [doi:10.1186/s12909-026-09671-0](https://doi.org/10.1186/s12909-026-09671-0).

[L6] Ipeirotis, P., & Rizakos, K. (2026). Scalable and personalized oral assessments using voice AI. arXiv:2603.18221v3. Author manuscript associated with Communications of the ACM, [doi:10.1145/3831714](https://doi.org/10.1145/3831714). [Versioned source](https://arxiv.org/abs/2603.18221v3).

Implementation comparison evidence: [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js), [S023](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarios.js), [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js), [S020](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js), [S015](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py), [S048](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureTools/index.js), [S069](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/grading.js), [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js).

## 19 Research methodology evaluation and reproducibility

### Evidence method

This document uses implementation inspection, configuration/migration analysis and offline regression execution. Current source has priority over historical descriptions. The baseline is 14d0063ec6696f6f83d692abda06131ffc3abf28, refreshed from GitHub main and inspected on 29 October 2026. Static verification, offline execution, dated operational observations and external-service assumptions are labeled separately.

No complete scientific protocol, dataset card, consent process, train/validation/test split, external model artifact, comparative benchmark or statistical educational outcome analysis is established by the inspected gateway repository. Academic demo columns do not prove that a specific research dataset was imported under an approved license. Historical operations reports are engineering acceptance evidence rather than controlled educational experiments.

### Result to evidence mapping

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

### Proposed future evaluation protocol

The following protocol is a recommendation and has not been run. First define the intended decision and the consequence of error. Obtain lawful, representative, versioned data and document provenance and permission. Freeze external model/provider versions, prompts, preprocessing and feature contracts where the providers support that control. Keep evaluation examples separate from development tuning.

For EduPredict, obtain the external model artifact and dataset documentation before choosing outcome labels and split strategy. Assess discrimination and calibration together, subgroup performance and temporal leakage, with uncertainty intervals and a justified intervention threshold. Avoid treating a risk probability as certainty about an individual student.

For chatbot and lecture workflows, create English/Arabic tasks with source-backed reference answers, unsupported-question cases and adversarial document text. Human reviewers should independently assess correctness, citation support, omissions, unsafe disclosure and pedagogical usefulness. Measure retrieval separately from generation so a supported citation ID is not mistaken for semantic support.

For oral practice, compare independent expert scores against deterministic aggregates and model criterion judgments. Include dialect/accent and microphone conditions, repeated sessions, partial completion and interrupted transport. Report inter-rater agreement, score stability, unassessed-answer rate, incomplete coverage and STT error separately. Student satisfaction and learning gains require a separate study design and appropriate review.

For engineering performance, use authorized local or staging fixtures with no personal records, controlled provider fakes, concurrency/latency distributions and declared resource limits. Report costs only from measured billing evidence. A timeout budget is not a latency measurement.

### Reproducibility record

Retain baseline commit, runtime versions, lockfiles, exact commands, sanitized results, migration filenames, configuration variable names and provider/model versions where known. Keep secrets and student datasets outside version control. Offline tests are repeatable because fakes replace paid dependencies; external provider availability and model evolution can still prevent identical real answers.

Documentation frameworks are used for organization and assessment rather than certification. Diataxis separates tutorials, how-to guidance, reference and explanation. arc42 informs architecture coverage; C4 informs context/container/component views. ASVS 5.0, WCAG 2.2, NIST AI RMF and model-card practice inform gaps and future evaluation.

Evidence: [S045](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js), [S063](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py), [S082](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/.github/workflows/ci.yml), [S090](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/QUIZ_REAL_E2E_VERIFICATION.md), [S091](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md).

## 20 Developer onboarding and safe local setup

### Prerequisites

Use Node 22.13 or later within the root supported ranges and a separate authorized PostgreSQL development instance. Install the dependencies from all three committed lockfiles with npm run install:all. The root requirement is slightly stricter than backend/frontend's declared Node 22.12 minimum; use the root requirement for the complete checkout.

Copy backend/.env.example to a private backend/.env. Set DATABASE_URL for the development instance. For a local database without TLS, explicitly use DB_SSL=false; remote connections verify certificates and can accept a private CA through DB_SSL_CA. Configure FRONTEND_URL for the development UI. Keep external keys absent when running offline tests. Never copy production values into an example file or test fixture.

### First local run

1. Apply the main migrations with npm run migrate --prefix backend only after confirming the development target.
2. Optionally seed demo data with a locally chosen DEMO_ADMIN_PASSWORD and npm run seed --prefix backend. No default password is committed; seed is blocked in production.
3. Start npm run dev:backend and npm run dev:frontend in separate terminals.
4. Open http://localhost:3000. Vite proxies /api and WebSocket upgrades to the local gateway. Use the frontend origin for browser sign-in.
5. Check /api/health and /api/ready through the same origin. Exercise a disposable account before enabling external modules.

To enable Google, configure the client pair, APP_ORIGIN, optional allowed domains and exact /api/auth/google/callback URI in the authorized provider project. Public signup is separately controlled. To enable Lecture Study, configure the separate learning database, apply migrate:learning, install its requirements in an isolated Python environment, configure the local model and start npm run worker:lectures --prefix backend. Avoid generation requests until their provider use is authorized.

### Repository navigation

Start at frontend/src/App.jsx and services/api.js for browser flows; backend/src/app.js registers HTTP routers and backend/src/index.js attaches long-running transport. Follow route validation into stores and queries. Main migrations and learning migrations have independent runners. Tests sit with their respective runtime domains. deploy/staging-cicd contains offline-testable release tooling, not an invitation to operate an installed controller from a developer laptop.

### Verification commands

Run npm run check for lint, backend tests, frontend tests and production build. Run python -m unittest discover -s services/lecture-study -p "test_*.py" and the analogous deploy/staging-cicd command. Existing JavaScript integration tests use isolated PGlite and mocked providers. Avoid cleanup, migrate, seed, backup, keep-alive and live verification scripts in an environment whose target is unknown.

### Common setup errors

A missing migration can leave health green and ready red. A direct browser call to a different-site gateway can fail cookie authentication even when CORS appears permissive. Learning status requires its own connection and heartbeat. Optional tool-disabled responses do not mean the complete gateway is unavailable. Unavailable provider keys should produce a controlled module failure, not a reason to hardcode keys or weaken authentication.

Evidence: [S016](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/package.json), [S092](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/.env.example), [S093](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/seed.js), [S026](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrate.js), [S027](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrateLearning.js), [S084](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/vite.config.js), [S011](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/index.js).

## 21 Institutional student user guide

### Access prerequisites

An institutional student needs an active student account and PIN, or an already linked Google identity. When PIN_SIGNUP_ENABLED and mail delivery are available, student-ID registration verifies an email and creates a student with an available course enrollment. Public Google signup creates an independent learner instead; see the separate learner guide.

### Sign in and account management

Open /login on the EduFusion frontend, enter your student identifier and PIN and choose Remember me only on an appropriate device. If Google is already linked, choose Google sign-in. A Google account is not matched to an existing student by email alone. For optional student-ID registration, request a code, enter the six-digit email code within ten minutes, then complete the academic profile and PIN within the verified flow window. Requests for a new code must wait a minute; the flow permits at most five guesses. Public Google signup does not create a student enrollment. A declined, expired or unlinked Google flow returns a specific message; restart from the correct account page.

In Account, inspect sessions, sign out another owned device, sign out everywhere or change your PIN. A current credential is normally required; a recent verified Google sign-in can satisfy the reset proof. New student PINs require at least six characters and at most 72 UTF-8 bytes. Keep the PIN private and sign out after use. Account disablement and network unavailability require different operator assistance.

### Understand actual risk and try a plan

Open My prediction and select an enrollment. Read actual academic evidence and the displayed course day before interpreting risk. Refresh requests a current actual prediction; it does not create simulated grades. If no owned enrollment is available, the page cannot provide an academic prediction simply because the navigation exists.

Create a what-if scenario with activity/score/timing presets or supported custom inputs. Save it, then evaluate the hypothetical result. It remains separate from actual academic history. If the course day moved or evidence changed, rebuild the scenario. Adopt it as a personal learning plan or delete it when finished. There is no supported student action to apply simulated results to institutional grades.

### Study and practice

For a lecture, submit one HTTPS YouTube video in LectureScribe, choose supported language/processing and wait for the job. Open the saved transcript; durable text can remain available when the provider is offline. Lecture-specific chat and quizzes depend on their enabled processing path. Lecture Study preparation can take longer and exposes a job stage; avoid creating repeated jobs to bypass a reported limit.

For Question Generator, select a supported document within 4 MiB and at least one requested question, with at most ten per type. Choose easy, medium or hard difficulty and auto, Arabic or English output language. When the returned question text parses, answer MCQ/true-false items in place; objective scores are computed in the browser. Essay comparison uses the model answer and is not an automatically validated essay grade. The original text remains available when parsing fails. Review generated questions and answers against the source. For Chatbot, ask a focused question, select available document scope if applicable and inspect the answer's evidence. Do not submit another person's private records.

For Oral Exam, select owned ready material, paste notes or extract supported document text, review that text, choose English/Arabic and start. Allow microphone permission on a secure supported browser. The timer continues during reconnect. Read the displayed question if speech playback fails. End the session and wait for feedback; report generation can be retried after the exam ends. A practice score is not an institutional mark.

### Errors and limits

Sign in again after an expired session. Retry an unavailable dependency when the interface offers it; changing accounts does not reset a shared provider quota. A 404 for a private resource can mean missing entitlement. Source text errors can propagate into generated questions and oral scoring. Contact an authorized administrator for enrollment/account issues; no support address or guaranteed response time is invented here.

Evidence: [S094](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Auth.jsx), [S095](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/AccountPage.jsx), [S046](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/StudentPredictionPage.jsx), [S096](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/LectureScribePage.jsx), [S097](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/OralExamPage.jsx), [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js).

## 22 Independent learner guide

Public learners use Google signup when enabled. Start from /register, select Google, complete consent and enter your display name and education level. Age band and gender are optional. This creates an application account and learner profile; it creates no student record, course enrollment, grades or academic prediction history.

Sign in with the same Google identity. Learner accounts are Google-only: password login, credential creation and unlinking the sole Google identity are rejected. You can inspect/revoke sessions and sign out from Account. Existing institutional students should sign in to their existing account instead of creating a new learner and expecting its academic records to transfer.

Use the available chatbot, lecture library, visual notes, question generator, Lecture Study and Oral Exam workflows. Each still checks your own content entitlement and feature readiness. Select quiz difficulty and output language, answer objective practice items and compare essay responses with the model answer. Generated answers require review against the original source.

EduPredict in the learner navigation is an institutional information page. It does not authorize risk predictions or another student's academic data. The backend rejects learner access to student/admin academic routes. An optional course link in Lecture Study can only refer to an authenticated student's enrollment, not a learner-selected academic identifier.

Costly tools apply both per-learner and shared daily budgets stored in PostgreSQL. Defaults are 40 AI requests, three lecture operations, three oral exams and 20 uploads per learner; shared defaults are 2000, 100, 100 and 1000 respectively. Environment configuration can change these values. A shared-capacity response can occur before you reach your personal allowance. Retry after the indicated window rather than switching accounts to bypass limits.

For LectureScribe, submit one supported YouTube video and wait for preparation. Visual notes may show a separate request, reader and PDF depending on provider readiness. For Oral Exam, review the material, allow the microphone and remember that reconnect does not restart the ten-minute timer. These are practice tools, not certified academic grading or proof of educational improvement.

[S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js), [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js), [S001](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx).

## 23 Administrator and advisor user guide

### Administrator prerequisites and navigation

Use an active app_users account with admin role and an assigned private password or linked Google identity. Sign in through the same /login page; do not use database hashes as passwords. The admin workspace exposes risk views, academic clocks and shared chatbot files in addition to common authenticated tools. Password updates require at least twelve characters and at most 72 UTF-8 bytes unless the account flow explicitly rejects an unsupported role.

Review At-risk students using the available risk/at-risk filters and bounded list limit. Results reflect current academic clock days and saved prediction data. Inspect an individual prediction when authorized, keeping student information private. A missing or outdated result is a dependency/data freshness issue, not permission to change academic evidence through a scenario.

### Academic clock operations

Inspect the selected module/presentation and current day. Choose tick or reset, confirm the intended scope and use the interface's request key. Global commands affect all selected course clocks. A repeated request must retain the same key to avoid duplicate action. After a successful clock update, a regeneration warning means the clock changed even if predictions could not refresh. Do not keep ticking merely to retry generation.

Batch demo prediction is an admin operation with a bounded limit and configured provider admin credential. It can cause external work and should be run only under the institution's operational authorization. The documentation task did not invoke it.

### Shared content and lecture oversight

Shared chatbot document management is available only in canonical identity mode. Use supported uploads and plain filenames, review the document before sharing, and keep personal student material out of shared knowledge. Admins can inspect saved lecture content and memberships where the relevant module is enabled. Visibility into historical removed memberships must not be confused with active student access.

### Advisor capability boundary

An advisor can authenticate because the database role value and application-account path support it. This baseline has no dedicated advisor route hierarchy. Admin-only dashboards, clock commands and shared-file writes reject advisor accounts. Common owner-scoped tools are governed by their backend rules. An advisor-specific case-management or intervention workflow is not verified from available evidence.

To request additional advisor functions, record explicit access requirements, update both backend and frontend guards, add negative tests and revise the role matrix. This is future engineering guidance, not an authorization to change roles or permissions in the current documentation work.

Evidence: [S001](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx), [S079](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/layout/Sidebar.jsx), [S098](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js), [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js), [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js), [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js).

## 24 Arabic user guide

### دليل الطالب

يتطلب الدخول حساب طالب مفعّلًا ورقم الطالب ورمز PIN، أو حساب Google مرتبطًا مسبقًا. عند إتاحة التسجيل عبر Google، ينشئ هذا الإصدار حساب متعلّم مستقلًا دون سجل طالب أو تسجيل أكاديمي. يتطلب إنشاء حساب طالب، عند تفعيله، التحقق من البريد برمز من ستة أرقام ثم إكمال البيانات الأكاديمية. لا تستخدم رقم طالب آخر لإنشاء حساب.

افتح صفحة تسجيل الدخول وأدخل بياناتك. استخدم خيار تذكّرني على جهاز مناسب فقط. إذا انتهت الجلسة، سجّل الدخول مجددًا. إذا ظهرت رسالة تعذّر الخدمة، أعد المحاولة عند توفرها؛ لا تعني الرسالة بالضرورة أن كلمة المرور خاطئة. من صفحة الحساب يمكنك مراجعة الجلسات وتسجيل الخروج من الأجهزة الأخرى وتغيير رمز PIN أو ربط Google وفق الخيارات المتاحة.

### المتعلّم المستقل

يسجل المتعلّم المستقل دخوله باستخدام Google فقط. يمكنه استخدام أدوات التعلم المتاحة ضمن حصصه اليومية وحصة عامة مشتركة. لا يملك صلاحية الاطلاع على سجلات الطلاب أو تنبؤاتهم؛ صفحة EduPredict التعريفية لا تمنحه هذه الصلاحيات. لا يمكنه تعيين كلمة مرور أو إزالة Google إذا كان وسيلته الوحيدة للدخول.

### التنبؤ والخطة الافتراضية

افتح صفحة التنبؤ واختر المقرر المسجل باسمك. راجع يوم المقرر والبيانات الأكاديمية الفعلية قبل تفسير النتيجة. التنبؤ مؤشر مساعد يحتاج إلى فهم بشري، ولا يمثل حكمًا نهائيًا على الطالب.

لإنشاء خطة افتراضية، حدّد التغييرات المدعومة في النشاط أو الدرجات ثم احفظ السيناريو واطلب تقييمه. تبقى النتيجة الافتراضية منفصلة عن السجل الأكاديمي. إذا تغير يوم المقرر أو بياناته، حدّث السيناريو. اعتماد الخطة لا يغيّر الدرجات أو سجلات النشاط الفعلية.

### المحاضرات والأسئلة والمحادثة

في LectureScribe أرسل رابط فيديو YouTube واحدًا عبر HTTPS واختر اللغة والنمط المتاحين. انتظر اكتمال المهمة ثم راجع النص المحفوظ. أدوات الدراسة والأسئلة والمحادثة تعتمد على تفعيل الخدمات وقد تحتاج إلى وقت للمعالجة. راجع الإجابات بمقارنتها بالمصدر ولا تعتبر وجود مرجع آلي دليلًا كافيًا على صحة المعنى.

في مولّد الأسئلة اختر ملفًا مدعومًا لا يتجاوز 4 MiB وحدّد سؤالًا واحدًا على الأقل، وبحد أقصى عشرة أسئلة لكل نوع. لا ترسل سجلات خاصة بأشخاص آخرين إلى المحادثة أو إلى ملفات المعرفة المشتركة.

### الامتحان الشفهي

اختر مادة جاهزة تملك حق الوصول إليها، أو ألصق نصًا أو استخرج النص من مستند مدعوم ثم راجعه. اختر العربية أو الإنجليزية واسمح للمتصفح باستخدام الميكروفون. بعد بدء الامتحان يستمر المؤقت حتى عند انقطاع الاتصال. أعد الاتصال لمتابعة التقدم المحفوظ؛ لا تبدأ حسابًا جديدًا لتجاوز حصة المزوّد.

إذا تعذّر تشغيل الصوت، اقرأ السؤال المعروض. أنهِ الامتحان وانتظر التقرير، ويمكن إعادة طلب الملاحظات بعد النهاية إذا أتاح النظام ذلك. الدرجة ملاحظات تدريبية وليست علامة أكاديمية معتمدة.

### الإدارة والإرشاد

يستطيع المدير المصرّح له مراجعة الطلاب المعرّضين للخطر والساعات الأكاديمية والملفات المشتركة. عند تغيير الساعة، قد يُحفظ التغيير وتظهر رسالة تحذير بسبب تعذّر إعادة التنبؤ؛ لا تكرر تغيير اليوم لمجرد إعادة المحاولة. دور advisor موجود للدخول، لكن صفحات المدير ليست متاحة له ولا توجد في هذا الإصدار لوحة إرشاد مستقلة موثقة.

Evidence: [S099](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/ar.js), [S080](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/index.jsx), [S001](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx).

## 25 Testing strategy execution and known limitations

### Suite organization

Backend tests use node:test and Supertest for route/contract behavior and isolated PGlite for SQL/query integration. Tests cover credentials and Google migration, cookie sessions, origins, academic ownership, scenario isolation, canonical chatbot documents/history, deadlines, lecture storage, learning queue and oral ingestion/model/voice/lifecycle behavior. Providers are replaced by mocks, injected generators or in-memory transports in these suites.

Frontend tests use Vitest, jsdom and Testing Library. They cover account restoration, route guards, navigation, risk scenarios, loading/errors, lecture workspaces, question generation, shared knowledge and oral voice/resume/report UI. Simulated browser components do not prove permission prompts, microphone hardware, mobile network behavior or actual provider audio quality.

The Python learning suite injects model behavior to test retrieval, language handling and output validation. Deployment-controller tests exercise source/CI trust, archive safety, pin/state checks, guarded migration/backup and snapshot recovery behavior offline. Linux filesystem permission checks are skipped on this Windows execution environment.

### Current execution record

| Command | Result on 29 October 2026 | Scope |
| --- | --- | --- |
| npm run check | Passed, exit 0 | ESLint, backend regression/integration, frontend tests and production build |
| Frontend stage of check | 28 files, 244 tests passed | jsdom/component/service tests |
| Python unittest services/lecture-study | 15 tests passed | Injected engine tests |
| Python unittest deploy/staging-cicd | 57 run, 55 passed, two skipped | Offline release tooling; Linux-only checks pending |
| Isolated migration replay | 21 main and four learning files passed | Fresh PGlite catalogs, no external database |

The refreshed JavaScript check ran in the isolated documentation worktree after installing committed lockfiles. No tracked application file changed. The refreshed backend run captured 387 passing tests with zero failures. Mock failures printed by expected negative tests are not live provider incidents.

### Boundaries and remaining manual checks

No new paid AI request, production query, staging deployment or real-browser authenticated user journey was run for this audit. Existing real-provider reports are dated historical evidence. Production-only dependency audits passed for backend and frontend with zero findings. The installation audit reported six frontend development-tool findings (three moderate, three high), retained as an upstream tooling limitation. There is no new load/soak measurement, formal accessibility review or educational correctness study.

Before a release, authorized testers should use sanitized fixtures to verify the same-origin cookie lifecycle, configured Google callback, cross-owner denial, current/stale scenario behavior, signed lecture callback, worker crash/reclaim, oral reconnect and deterministic report persistence. Real provider checks require explicit environment and spending authorization. Linux-only controller tests must pass on Linux before their platform-specific controls are accepted.

### Test inventory maintenance

The complete file inventory appears in the test appendix. Select tests from implementation behavior rather than file names alone. When an API or ownership boundary changes, add positive and negative contract cases, update the endpoint inventory and revise the evidence matrix. A successful render/build is not a replacement for auth and database integration checks.

Evidence: [S017](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/package.json), [S018](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/package.json), [S082](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/.github/workflows/ci.yml), [S045](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js), [S100](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotReliability.test.js), [S063](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py), [S101](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_guarded_release.py).

## 26 Contribution documentation maintenance and release review

### Source model

The focused Markdown chapters are maintained source. scripts/documentation/build_documentation.py assembles the complete official Markdown and creates the editable DOCX from that assembled text. The assembled Markdown is the authoritative source for both exported formats and contains the full technical appendices. Do not edit generated exports or the assembled report independently of their chapter sources. Its source manifest records inclusion order so an omitted chapter cannot silently become an executive summary export.

The baseline snapshot inventories reference the inspected commit. Regenerate them when implementation changes and record a new version/date/baseline. Preserve dated historical reviews as evidence; add a correction or successor record rather than rewriting their results.

### Change impact map

| Change | Documentation to review |
| --- | --- |
| Route, payload, status or middleware | API inventory, OpenAPI, auth/WebSocket reference, use cases and tests |
| SQL migration or ownership rule | Catalog snapshot, schema dictionary, constraints/indexes, ERDs, lifecycle and recovery |
| Provider or AI pipeline | Module card, workflow diagrams, configuration names, external ownership, evaluation limits |
| Role or signup | Product role matrix, user guides in English/Arabic, frontend routing and security |
| Deployment or backup | Environment reference, deployment/runbooks, controller sequence and operational evidence |
| Security control | Threat matrix, implementation/test links, limits and required manual checks |
| Test or reported outcome | Test inventory, execution date, validation report and result evidence mapping |

### Pull request review checklist

- Identify source baseline, document version and preparation date.
- Check every capability against executable code and distinguish static from runtime verification.
- Include all new routes, migration files and ownership rules; inspect dynamic registrations.
- Keep proposed evaluation and roadmap items separate from measured outcomes.
- Check internal links, diagram rendering, OpenAPI structure and chapter assembly.
- Render the full DOCX and PDF and inspect every page, including table continuation and Arabic text.
- Confirm exported text includes every chapter and appendix; record file hashes and page count.
- Exclude secrets, student records and private host details from documents and samples.
- Keep generated DOCX/PDF and QA files untracked; commit Markdown, diagram source, validation scripts and source manifest only.
- Do not alter deployment gates as part of documentation validation.

### Workflow and release process

Use a focused branch and documentation-only commits. Review changes against main with git diff --stat and an allowlist. Push the branch and open a draft documentation pull request when repository permissions permit. A documentation PR must not be merged or deployed by this task. Regenerating a PDF is a local artifact operation and does not approve a platform release.

Use existing ESLint and test conventions when documenting code. This task adds no production formatting/refactoring policy. New ADRs should state context, decision, consequences, status and evidence. Reconstructed decisions must remain explicitly labeled so inferred rationale is not presented as team approval.

### Export instructions

Use the bundled Python environment with python-docx and the supplied builder. On this Windows environment, Microsoft Word updates the table of contents and exports the complete DOCX to PDF; the canonical LibreOffice renderer was also checked for availability. Render final PDF pages with Poppler for visual review. Keep exact filenames in output/documentation and retain validation results separately. Tooling changes must remain isolated from runtime/deployment configuration.

Evidence: [S016](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/package.json), [S082](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/.github/workflows/ci.yml), [S102](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/scripts/configure-branch-protection.ps1).

## 27 Runtime interaction sequences

### Google sign in and registration

Linked identities sign in directly. Unlinked Google signup requires enabled registration and creates an independent learner profile; login does not match email to an existing student. Student-ID signup separately verifies email.

![Google sign in and registration](../diagrams/seq-google.svg)

Evidence: [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js).

### Institutional student sign in

Invalid credentials return 401; unavailable account storage returns a separate service failure.

![Institutional student sign in](../diagrams/seq-student-login.svg)

Evidence: [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js).

### Actual academic prediction

POST refresh bypasses the gateway cache while still selecting read-only upstream inference. The browser never selects an arbitrary student owner.

![Actual academic prediction](../diagrams/seq-actual.svg)

Evidence: [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js).

### Hypothetical scenario evaluation

Stale or invalid evidence stops evaluation; no student path applies simulated values to academic source records.

![Hypothetical scenario evaluation](../diagrams/seq-scenario.svg)

Evidence: [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js).

### Lecture transcription and persistence

The callback is asynchronous relative to submission; its acknowledgement waits for durable transcript persistence.

![Lecture transcription and persistence](../diagrams/seq-transcript.svg)

Evidence: [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js).

### Lecture Study queue and retrieval

The Node worker talks JSONL to Python and the configured model. Main-domain enrollment validation precedes optional linking; no database FK crosses domains.

![Lecture Study queue and retrieval](../diagrams/seq-study.svg)

Evidence: [S014](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/lectureStudyWorker.js).

### Chatbot question routing

Canonical non-academic history stays with the external service. Academic/private history is excluded from the legacy general provider payload.

![Chatbot question routing](../diagrams/seq-chatbot.svg)

Evidence: [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js).

### Document question generation

Generation is synchronous under a 170-second gateway budget; provider extraction and model internals are external.

![Document question generation](../diagrams/seq-quiz.svg)

Evidence: [S031](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js).

### Oral preparation voice and evaluation

External speech/model calls do not own the gateway lease. The original deadline and stored assessment survive reconnect.

![Oral preparation voice and evaluation](../diagrams/seq-oral.svg)

Evidence: [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js).

### Guarded staging release

This diagram describes committed controller behavior. It does not establish that the disabled review policy is installed or any current deployment is healthy.

![Guarded staging release](../diagrams/seq-release.svg)

Evidence: [S021](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py).

## 28 Complete schema dictionary

Generated from fresh isolated replay of all baseline SQL files. This is not the full imported live schema. NOT NULL appears as required in column tables.

### Main database

#### academic_clocks

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('academic_clocks_id_seq'::regclass) |
| course_presentation_id | integer | required |
| current_day | integer | required; 0 |
| max_day | integer | required |
| last_tick_at | timestamp with time zone | nullable |
| updated_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id)
- UNIQUE (course_presentation_id)
- PRIMARY KEY (id)

#### app_users

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('app_users_id_seq'::regclass) |
| username | text | required |
| password_hash | text | required |
| role | text | required |
| is_active | boolean | required; true |
| created_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (id)
- CHECK ((role = ANY (ARRAY['admin'::text, 'advisor'::text, 'student'::text, 'learner'::text])))
- UNIQUE (username)

#### assessments

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_assessment | integer | required |
| course_presentation_id | integer | required |
| assessment_type | text | required |
| date | integer | nullable |
| weight | numeric | nullable |

Constraints:

- FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id)
- PRIMARY KEY (id_assessment)

#### auth_identities

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('auth_identities_id_seq'::regclass) |
| provider | text | required |
| provider_subject | text | required |
| email | text | nullable |
| email_verified | boolean | required; false |
| student_id | integer | nullable |
| app_user_id | bigint | nullable |
| created_at | timestamp with time zone | required; now() |
| last_login_at | timestamp with time zone | nullable |

Constraints:

- FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE
- CHECK (((student_id IS NULL) <> (app_user_id IS NULL)))
- PRIMARY KEY (id)
- CHECK ((provider = ANY (ARRAY['google'::text, 'email'::text])))
- UNIQUE (provider, provider_subject)
- FOREIGN KEY (student_id) REFERENCES students(id_student) ON DELETE CASCADE

Additional indexes:

- CREATE UNIQUE INDEX auth_identities_app_user_provider_idx ON public.auth_identities USING btree (provider, app_user_id) WHERE (app_user_id IS NOT NULL)
- CREATE UNIQUE INDEX auth_identities_student_provider_idx ON public.auth_identities USING btree (provider, student_id) WHERE (student_id IS NOT NULL)

#### auth_legacy_cutover

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| singleton | boolean | required; true |
| issued_before | timestamp with time zone | required; (now() + '00:15:00'::interval) |

Constraints:

- PRIMARY KEY (singleton)
- CHECK (singleton)

#### auth_legacy_exchanges

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| token_hash | text | required |
| expires_at | timestamp with time zone | required |

Constraints:

- PRIMARY KEY (token_hash)

#### auth_rate_limits

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| key | text | required |
| hits | integer | required |
| reset_at | timestamp with time zone | required |

Constraints:

- PRIMARY KEY (key)

#### auth_sessions

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required; gen_random_uuid() |
| token_hash | text | required |
| student_id | integer | nullable |
| app_user_id | bigint | nullable |
| persistent | boolean | required; false |
| auth_method | text | required; 'password'::text |
| user_agent | text | nullable |
| created_at | timestamp with time zone | required; now() |
| last_seen_at | timestamp with time zone | required; now() |
| idle_expires_at | timestamp with time zone | required |
| absolute_expires_at | timestamp with time zone | required |
| revoked_at | timestamp with time zone | nullable |

Constraints:

- FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE
- CHECK ((auth_method = ANY (ARRAY['password'::text, 'google'::text])))
- CHECK (((student_id IS NULL) <> (app_user_id IS NULL)))
- PRIMARY KEY (id)
- FOREIGN KEY (student_id) REFERENCES students(id_student) ON DELETE CASCADE
- UNIQUE (token_hash)

Additional indexes:

- CREATE INDEX auth_sessions_app_user_idx ON public.auth_sessions USING btree (app_user_id) WHERE (revoked_at IS NULL)
- CREATE INDEX auth_sessions_student_idx ON public.auth_sessions USING btree (student_id) WHERE (revoked_at IS NULL)

#### course_presentations

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('course_presentations_id_seq'::regclass) |
| code_module | text | required |
| code_presentation | text | required |
| module_presentation_length | integer | required |

Constraints:

- UNIQUE (code_module, code_presentation)
- PRIMARY KEY (id)

#### edufusion_chat_history

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| session_id | text | required |
| messages | jsonb | required; '[]'::jsonb |
| expires_at | timestamp with time zone | required |
| updated_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (owner_key, session_id)

Additional indexes:

- CREATE INDEX edufusion_chat_expiry_idx ON public.edufusion_chat_history USING btree (expires_at)

#### edufusion_clock_commands

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| request_key | text | required |
| command | jsonb | required |
| result | jsonb | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (owner_key, request_key)

#### edufusion_lecture_jobs

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| job_id | text | required |
| job | jsonb | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (owner_key, job_id)

Additional indexes:

- CREATE INDEX edufusion_lecture_jobs_job_idx ON public.edufusion_lecture_jobs USING btree (job_id)
- CREATE INDEX edufusion_lecture_jobs_saved_idx ON public.edufusion_lecture_jobs USING btree (created_at DESC)

#### edufusion_lecture_quizzes

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| job_id | text | required |
| language | text | required |
| questions | jsonb | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (id)

Additional indexes:

- CREATE INDEX edufusion_lecture_quizzes_owner_idx ON public.edufusion_lecture_quizzes USING btree (owner_key, job_id, created_at DESC)

#### edufusion_lecture_transcripts

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| job_id | text | required |
| kind | text | required |
| video_id | text | nullable |
| title | text | nullable |
| content | text | required |
| updated_at | timestamp with time zone | required; now() |
| language | text | nullable |
| mode | text | nullable |
| detected_language | text | nullable |
| format_version | text | nullable |
| youtube_url | text | nullable |

Constraints:

- CHECK ((kind = ANY (ARRAY['raw'::text, 'cleaned'::text])))
- PRIMARY KEY (job_id, kind)

Additional indexes:

- CREATE INDEX edufusion_lecture_transcripts_reuse_idx ON public.edufusion_lecture_transcripts USING btree (video_id, format_version, mode, updated_at DESC)
- CREATE INDEX edufusion_lecture_transcripts_video_idx ON public.edufusion_lecture_transcripts USING btree (video_id, updated_at DESC)

#### edufusion_oral_exam_sessions

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| id_student | integer | nullable |
| user_id | integer | nullable |
| request_key | text | required |
| source | jsonb | required |
| material_title | text | required |
| context | jsonb | required |
| language | text | required |
| status | text | required; 'ready'::text |
| started_at | timestamp with time zone | nullable |
| expires_at | timestamp with time zone | nullable |
| ended_at | timestamp with time zone | nullable |
| termination_reason | text | nullable |
| evaluation | jsonb | nullable |
| evaluation_status | text | required; 'pending'::text |
| lease_token | uuid | nullable |
| lease_until | timestamp with time zone | nullable |
| created_at | timestamp with time zone | required; now() |
| updated_at | timestamp with time zone | required; now() |
| lease_client_id | uuid | nullable |
| evaluation_attempts | integer | required; 0 |
| evaluation_error | text | nullable |
| lease_client_attempt | integer | nullable |
| core_evaluation | jsonb | nullable |
| technical_interruptions | jsonb | required; '[]'::jsonb |
| feedback_token | uuid | nullable |
| feedback_until | timestamp with time zone | nullable |

Constraints:

- CHECK (((id_student IS NULL) <> (user_id IS NULL)))
- CHECK ((owner_key =
CASE
    WHEN (id_student IS NOT NULL) THEN ('student:'::text || id_student)
    ELSE ('user:'::text || user_id)
END))
- CHECK ((((started_at IS NULL) AND (expires_at IS NULL)) OR (expires_at = (started_at + '00:10:00'::interval))))
- CHECK (((status <> 'active'::text) OR ((started_at IS NOT NULL) AND (ended_at IS NULL))))
- CHECK (((ended_at IS NULL) OR (started_at IS NULL) OR ((ended_at >= started_at) AND (ended_at <= expires_at))))
- CHECK ((evaluation_status = ANY (ARRAY['pending'::text, 'ready'::text, 'failed'::text])))
- FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE
- CHECK ((language = ANY (ARRAY['en'::text, 'ar'::text])))
- UNIQUE (owner_key, request_key)
- PRIMARY KEY (id)
- CHECK ((status = ANY (ARRAY['ready'::text, 'active'::text, 'completed'::text, 'timed_out'::text, 'aborted'::text, 'failed'::text])))
- FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE

Additional indexes:

- CREATE INDEX edufusion_oral_exam_expiry ON public.edufusion_oral_exam_sessions USING btree (expires_at) WHERE (status = 'active'::text)
- CREATE UNIQUE INDEX edufusion_oral_exam_one_active ON public.edufusion_oral_exam_sessions USING btree (owner_key) WHERE (status = 'active'::text)
- CREATE INDEX edufusion_oral_exam_owner ON public.edufusion_oral_exam_sessions USING btree (owner_key, created_at DESC)

#### edufusion_oral_exam_turns

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| session_id | uuid | required |
| sequence | integer | required |
| question | text | required |
| concept | text | required |
| question_type | text | required |
| difficulty | text | required |
| citations | jsonb | required |
| transcript | text | nullable |
| assessment | jsonb | nullable |
| follow_up_reason | text | nullable |
| created_at | timestamp with time zone | required; now() |
| answered_at | timestamp with time zone | nullable |
| exchanges | jsonb | required; '[]'::jsonb |
| category | text | nullable |
| concept_key | text | nullable |
| parent_sequence | integer | nullable |
| transition | text | nullable |
| grading_criteria | jsonb | nullable |

Constraints:

- CHECK ((category = ANY (ARRAY['core'::text, 'follow_up'::text, 'bonus'::text])))
- CHECK ((difficulty = ANY (ARRAY['foundation'::text, 'application'::text, 'analysis'::text])))
- PRIMARY KEY (id)
- CHECK ((question_type = ANY (ARRAY['initial'::text, 'next_topic'::text, 'follow_up'::text, 'bonus'::text])))
- CHECK ((sequence > 0))
- FOREIGN KEY (session_id) REFERENCES edufusion_oral_exam_sessions(id) ON DELETE CASCADE
- UNIQUE (session_id, sequence)
- CHECK (((grading_criteria IS NULL) OR (jsonb_typeof(grading_criteria) = 'array'::text)))

#### edufusion_scenario_applications

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| revision | uuid | required |
| id_student | integer | required |
| enrollment_id | integer | required |
| applied_at | timestamp with time zone | required; clock_timestamp() |
| before_data | jsonb | required |
| scenario | jsonb | required |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
- FOREIGN KEY (id_student) REFERENCES students(id_student)
- PRIMARY KEY (revision)

#### edufusion_student_scenarios

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_student | integer | required |
| enrollment_id | integer | required |
| data | jsonb | required |
| updated_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE
- FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE
- PRIMARY KEY (id_student, enrollment_id)

#### email_verifications

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_hash | text | required |
| email | text | required |
| code_hash | text | required |
| attempts | integer | required; 0 |
| created_at | timestamp with time zone | required; now() |
| expires_at | timestamp with time zone | required |
| verified_at | timestamp with time zone | nullable |
| consumed_at | timestamp with time zone | nullable |

Constraints:

- PRIMARY KEY (id_hash)

Additional indexes:

- CREATE INDEX email_verifications_email_idx ON public.email_verifications USING btree (email, created_at DESC)
- CREATE INDEX email_verifications_expiry_idx ON public.email_verifications USING btree (expires_at)

#### enrollments

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('enrollments_id_seq'::regclass) |
| id_student | integer | required |
| course_presentation_id | integer | required |
| gender | text | nullable |
| region | text | nullable |
| highest_education | text | nullable |
| imd_band | text | nullable |
| age_band | text | nullable |
| num_of_prev_attempts | integer | required; 0 |
| studied_credits | integer | required; 60 |
| disability | text | nullable |
| final_result | text | required; 'Registered'::text |
| date_registration | integer | nullable |
| date_unregistration | integer | nullable |

Constraints:

- FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id)
- UNIQUE (id_student, course_presentation_id)
- FOREIGN KEY (id_student) REFERENCES students(id_student)
- PRIMARY KEY (id)

Additional indexes:

- CREATE INDEX edufusion_enrollments_student_idx ON public.enrollments USING btree (id_student)

#### learner_profiles

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| app_user_id | bigint | required |
| display_name | text | required |
| email | text | required |
| education_level | text | required |
| age_band | text | nullable |
| gender | text | nullable |
| created_at | timestamp with time zone | required; now() |

Constraints:

- CHECK ((age_band = ANY (ARRAY['under_18'::text, '18_24'::text, '25_34'::text, '35_44'::text, '45_plus'::text])))
- FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE
- CHECK (((length(btrim(display_name)) >= 1) AND (length(btrim(display_name)) <= 200)))
- CHECK ((education_level = ANY (ARRAY['school'::text, 'secondary'::text, 'university'::text, 'postgraduate'::text, 'self_learner'::text])))
- CHECK (((length(email) >= 3) AND (length(email) <= 254)))
- CHECK ((gender = ANY (ARRAY['male'::text, 'female'::text])))
- PRIMARY KEY (app_user_id)

#### oauth_flows

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_hash | text | required |
| state_hash | text | required |
| intent | text | required |
| stage | text | required; 'started'::text |
| code_verifier | text | required |
| nonce | text | required |
| actor_student_id | integer | nullable |
| actor_app_user_id | bigint | nullable |
| return_to | text | nullable |
| pending_profile | jsonb | nullable |
| created_at | timestamp with time zone | required; now() |
| expires_at | timestamp with time zone | required |

Constraints:

- FOREIGN KEY (actor_app_user_id) REFERENCES app_users(id) ON DELETE CASCADE
- FOREIGN KEY (actor_student_id) REFERENCES students(id_student) ON DELETE CASCADE
- CHECK ((intent = ANY (ARRAY['login'::text, 'signup'::text, 'link'::text])))
- PRIMARY KEY (id_hash)
- CHECK ((stage = ANY (ARRAY['started'::text, 'pending_signup'::text, 'done'::text])))

Additional indexes:

- CREATE INDEX oauth_flows_expiry_idx ON public.oauth_flows USING btree (expires_at)

#### predictions

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('predictions_id_seq'::regclass) |
| enrollment_id | integer | required |
| day_of_course | integer | required |
| risk_probability | numeric | required |
| risk_level | text | required |
| at_risk | boolean | required |
| threshold_used | numeric | nullable |
| recommended_action | text | nullable |
| explanation | jsonb | nullable |
| model_confidence | jsonb | nullable |
| data_completeness | jsonb | nullable |
| created_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
- PRIMARY KEY (id)
- CHECK (((risk_probability >= (0)::numeric) AND (risk_probability <= (1)::numeric)))

Additional indexes:

- CREATE INDEX edufusion_predictions_current_idx ON public.predictions USING btree (enrollment_id, day_of_course, created_at DESC)

#### student_assessments

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('student_assessments_id_seq'::regclass) |
| enrollment_id | integer | required |
| id_assessment | integer | required |
| date_submitted | integer | required |
| is_banked | boolean | required; false |
| score | numeric | nullable |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
- FOREIGN KEY (id_assessment) REFERENCES assessments(id_assessment)
- PRIMARY KEY (id)
- CHECK (((score >= (0)::numeric) AND (score <= (100)::numeric)))

Additional indexes:

- CREATE INDEX edufusion_assessments_enrollment_day_idx ON public.student_assessments USING btree (enrollment_id, date_submitted)

#### student_vle_events

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('student_vle_events_id_seq'::regclass) |
| enrollment_id | integer | required |
| id_site | integer | required |
| date | integer | required |
| sum_click | integer | required |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
- FOREIGN KEY (id_site) REFERENCES vle_sites(id_site)
- PRIMARY KEY (id)
- CHECK ((sum_click >= 0))

Additional indexes:

- CREATE INDEX edufusion_vle_enrollment_day_idx ON public.student_vle_events USING btree (enrollment_id, date)

#### students

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_student | integer | required |
| student_name | text | required |
| email | text | nullable |
| pin_hash | text | required |
| created_at | timestamp with time zone | required; now() |
| pin_format | text | required; 'legacy'::text |
| is_active | boolean | required; true |

Constraints:

- PRIMARY KEY (id_student)

#### vle_sites

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_site | integer | required |
| course_presentation_id | integer | required |
| activity_type | text | required |

Constraints:

- FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id)
- PRIMARY KEY (id_site)

### Learning database

#### study_attempts

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| quiz_id | uuid | required |
| lecture_id | uuid | required |
| request_key | text | required |
| answers | jsonb | required |
| feedback | jsonb | required |
| score | integer | nullable |
| total | integer | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- UNIQUE (owner_key, request_key)
- PRIMARY KEY (id)
- FOREIGN KEY (quiz_id) REFERENCES study_quizzes(id)

#### study_chunks

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| lecture_id | uuid | required |
| version | integer | required |
| id | text | required |
| text | text | required |
| section | text | required |
| ordinal | integer | required |
| embedding | ARRAY | nullable |
| embedding_model | text | nullable |

Constraints:

- CHECK (((embedding IS NULL) OR (array_length(embedding, 1) = 384)))
- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id) ON DELETE CASCADE
- PRIMARY KEY (lecture_id, version, id)

#### study_jobs

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| lecture_id | uuid | required |
| version | integer | required |
| kind | text | required |
| request_key | text | required |
| payload | jsonb | required; '{}'::jsonb |
| status | text | required; 'queued'::text |
| stage | text | required; 'queued'::text |
| attempts | integer | required; 0 |
| available_at | timestamp with time zone | required; now() |
| lease_until | timestamp with time zone | nullable |
| lease_token | uuid | nullable |
| result | jsonb | nullable |
| error | text | nullable |
| created_at | timestamp with time zone | required; now() |
| updated_at | timestamp with time zone | required; now() |
| retry_count | integer | required; 0 |

Constraints:

- CHECK ((kind = ANY (ARRAY['prepare'::text, 'chat'::text, 'quiz'::text])))
- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- UNIQUE (owner_key, request_key)
- PRIMARY KEY (id)
- CHECK ((retry_count >= 0))
- CHECK ((status = ANY (ARRAY['queued'::text, 'running'::text, 'completed'::text, 'failed'::text, 'cancelled'::text])))

Additional indexes:

- CREATE INDEX study_jobs_dispatch_idx ON public.study_jobs USING btree (status, available_at, lease_until)
- CREATE INDEX study_jobs_owner_idx ON public.study_jobs USING btree (owner_key, created_at)

#### study_lectures

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| source_key | text | required |
| youtube_url | text | required |
| language | text | required |
| title | text | required |
| version | integer | required; 1 |
| status | text | required; 'queued'::text |
| stage | text | required; 'queued'::text |
| raw_transcript | text | nullable |
| transcript | text | nullable |
| summary | text | nullable |
| sections | jsonb | required; '[]'::jsonb |
| concepts | jsonb | required; '[]'::jsonb |
| provider_job_id | text | nullable |
| error | text | nullable |
| created_at | timestamp with time zone | required; now() |
| updated_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (id)
- UNIQUE (source_key)
- CHECK ((status = ANY (ARRAY['queued'::text, 'processing'::text, 'ready'::text, 'failed'::text])))

#### study_members

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| lecture_id | uuid | required |
| enrollment_id | integer | nullable |
| title | text | nullable |
| created_at | timestamp with time zone | required; now() |
| removed_at | timestamp with time zone | nullable |

Constraints:

- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- PRIMARY KEY (owner_key, lecture_id)

#### study_messages

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| lecture_id | uuid | required |
| version | integer | required |
| job_id | uuid | required |
| question | text | required |
| answer | text | nullable |
| citations | jsonb | required; '[]'::jsonb |
| created_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (job_id) REFERENCES study_jobs(id)
- UNIQUE (job_id)
- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- PRIMARY KEY (id)

Additional indexes:

- CREATE INDEX study_messages_scope_idx ON public.study_messages USING btree (owner_key, lecture_id, version, created_at)

#### study_quizzes

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| lecture_id | uuid | required |
| version | integer | required |
| questions | jsonb | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (id) REFERENCES study_jobs(id)
- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- PRIMARY KEY (id)

#### study_usage

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| day | date | required |
| kind | text | required |
| requests | integer | required |

Constraints:

- CHECK ((kind = ANY (ARRAY['prepare'::text, 'chat'::text, 'quiz'::text])))
- PRIMARY KEY (owner_key, day, kind)
- CHECK ((requests >= 0))

#### study_workers

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | text | required |
| heartbeat_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (id)

## 29 Complete migration inventory

Execution sorts complete filenames in each domain. Registration functions are fixed SECURITY DEFINER capabilities; review migrations 019 and 021 and the ownership chapter for their privilege boundaries.

| Domain | Ordered migration file | Introduced or changed tables and functions |
| --- | --- | --- |
| main | 001_core.sql | app_users, students, course_presentations, academic_clocks, enrollments, vle_sites, student_vle_events, assessments, student_assessments, predictions |
| main | 002_gateway_state.sql | students, edufusion_chat_history, edufusion_lecture_jobs, edufusion_student_scenarios |
| main | 003_clock_commands.sql | edufusion_clock_commands |
| main | 004_pin_format.sql | students |
| main | 005_oral_exam.sql | edufusion_oral_exam_sessions, edufusion_oral_exam_turns |
| main | 006_lecture_tools.sql | edufusion_lecture_transcripts, edufusion_lecture_quizzes |
| main | 007_oral_exam_connection.sql | edufusion_oral_exam_sessions |
| main | 007_oral_exam_conversation.sql | edufusion_oral_exam_turns, edufusion_oral_exam_sessions |
| main | 008_oral_exam_connection_attempt.sql | edufusion_oral_exam_sessions |
| main | 010_scenario_applications.sql | edufusion_scenario_applications |
| main | 011_oral_exam_evaluation.sql | edufusion_oral_exam_sessions, edufusion_oral_exam_turns |
| main | 012_lecture_library.sql | edufusion_lecture_transcripts |
| main | 012_oral_exam_grounding.sql | edufusion_oral_exam_turns |
| main | 013_student_active.sql | students |
| main | 015_auth_sessions.sql | auth_sessions, auth_rate_limits |
| main | 016_auth_identities.sql | auth_identities, oauth_flows |
| main | 017_auth_runtime_compatibility.sql | auth_sessions, auth_identities, oauth_flows |
| main | 018_legacy_session_exchange.sql | auth_legacy_cutover, auth_legacy_exchanges |
| main | 019_student_registration.sql | public.edufusion_register_student |
| main | 020_email_verification.sql | email_verifications, auth_identities |
| main | 021_public_learners.sql | app_users, learner_profiles, public.edufusion_register_learner |
| learning | 001_lecture_study.sql | study_lectures, study_members, study_chunks, study_jobs, study_messages, study_quizzes, study_attempts, study_workers |
| learning | 002_retry_budget.sql | study_jobs |
| learning | 003_usage_ledger.sql | study_usage |
| learning | 004_member_removal.sql | study_members |

Runners also create the main/learning schema migration ledgers. No live migration was run.

## 30 Complete HTTP endpoint inventory

121 HTTP operation patterns. Includes dynamically expanded visual actions/PDF paths and one constrained regex static-asset family; the latter is represented as /front/:file and may match an allowlisted nested path. Feature gates and owner checks apply after the route access minimum.

### admin routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/admin/clock | admin | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 45 |
| POST /api/admin/clock/reset | admin | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 65 |
| POST /api/admin/clock/reset-all | admin | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 63 |
| POST /api/admin/clock/tick | admin | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 64 |
| POST /api/admin/clock/tick-all | admin | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 62 |
| GET /api/admin/predictions/risk-counts | admin | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 30 |
| POST /api/admin/predictions/run-demo | admin | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 33 |
| GET /api/admin/students/:id_student/prediction | admin | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 36 |
| GET /api/admin/students/at-risk | admin | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 21 |

### auth routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/auth/change-credential | authenticated | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 253 |
| GET /api/auth/google/callback | public | [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 129 |
| POST /api/auth/google/complete-signup | public | [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 222 |
| DELETE /api/auth/google/link | authenticated | [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 262 |
| GET /api/auth/google/pending | public | [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 211 |
| POST /api/auth/google/start | public | [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 89 |
| POST /api/auth/legacy-session | public | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 131 |
| POST /api/auth/login | public | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 85 |
| POST /api/auth/logout | authenticated | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 195 |
| POST /api/auth/logout-all | authenticated | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 206 |
| GET /api/auth/me | authenticated | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 177 |
| GET /api/auth/providers | public | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 157 |
| POST /api/auth/register-student | public | [S034](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js) line 175 |
| GET /api/auth/registration-courses | public | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 162 |
| GET /api/auth/sessions | authenticated | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 217 |
| DELETE /api/auth/sessions/:id | authenticated | [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 227 |
| POST /api/auth/signup/email | public | [S034](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js) line 86 |
| GET /api/auth/signup/pending | public | [S034](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js) line 163 |
| POST /api/auth/signup/verify | public | [S034](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js) line 119 |

### chatbot routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/chatbot/chat | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 65 |
| GET /api/chatbot/documents | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 199 |
| POST /api/chatbot/documents | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 244 |
| DELETE /api/chatbot/documents/:id | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 253 |
| GET /api/chatbot/documents/:id/content | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 209 |
| POST /api/chatbot/documents/from-lecture/:jobId | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 258 |
| GET /api/chatbot/health | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 136 |
| DELETE /api/chatbot/history/:session_id | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 181 |
| GET /api/chatbot/history/:session_id | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 159 |
| GET /api/chatbot/shared/documents | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 213 |
| POST /api/chatbot/shared/documents | admin | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 224 |
| DELETE /api/chatbot/shared/documents/:id | admin | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 236 |
| GET /api/chatbot/shared/documents/:id | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 216 |
| PATCH /api/chatbot/shared/documents/:id | admin | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 236 |
| PUT /api/chatbot/shared/documents/:id | admin | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 224 |
| GET /api/chatbot/shared/documents/:id/content | authenticated | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 220 |

### dashboard routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/dashboard/course-stats | admin | [S098](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 68 |
| GET /api/dashboard/predictions/recent | admin | [S098](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 41 |
| GET /api/dashboard/risk-distribution | admin | [S098](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 55 |
| GET /api/dashboard/stats | admin | [S098](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 14 |
| GET /api/dashboard/student-summary | student | [S098](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 27 |

### health routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/health | public | [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) line 30 |

### lecture-scribe routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-scribe/admin/saves | admin | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 163 |
| POST /api/lecture-scribe/callback | provider signature | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 40 |
| GET /api/lecture-scribe/health | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 58 |
| GET /api/lecture-scribe/jobs | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 148 |
| POST /api/lecture-scribe/jobs | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 94 |
| GET /api/lecture-scribe/jobs/:jobId | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 187 |
| DELETE /api/lecture-scribe/jobs/:jobId/chat | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 245 |
| GET /api/lecture-scribe/jobs/:jobId/chat | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 228 |
| POST /api/lecture-scribe/jobs/:jobId/chat | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 232 |
| GET /api/lecture-scribe/jobs/:jobId/quizzes | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 249 |
| POST /api/lecture-scribe/jobs/:jobId/quizzes | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 253 |
| GET /api/lecture-scribe/jobs/:jobId/transcript | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 203 |
| GET /api/lecture-scribe/tools/status | authenticated | [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 62 |

### visual-study-notes routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-scribe/visual/front/:file | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 135 |
| POST /api/lecture-scribe/visual/open | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 109 |
| GET /api/lecture-scribe/visual/reader | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 121 |
| GET /api/lecture-scribe/visual/requests | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 85 |
| POST /api/lecture-scribe/visual/requests | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 90 |
| POST /api/lecture-scribe/visual/requests/:rid/cancel | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 99 |
| POST /api/lecture-scribe/visual/requests/:rid/retry | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 99 |
| GET /api/lecture-scribe/visual/status | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 74 |
| GET /api/lecture-scribe/visual/visual-notes/health | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 145 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 150 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/assets/:name | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 165 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/export.pdf | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 173 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/notes | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 157 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/notes.pdf | authenticated | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 173 |

### lecture-study routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-study/admin/lectures | admin | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 58 |
| GET /api/lecture-study/admin/lectures/:id | admin | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 62 |
| POST /api/lecture-study/import | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 71 |
| GET /api/lecture-study/jobs/:id | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 144 |
| POST /api/lecture-study/jobs/:id/retry | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 145 |
| GET /api/lecture-study/lectures | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 54 |
| POST /api/lecture-study/lectures | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 65 |
| DELETE /api/lecture-study/lectures/:id | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 119 |
| GET /api/lecture-study/lectures/:id | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 117 |
| GET /api/lecture-study/lectures/:id/attempts | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 143 |
| DELETE /api/lecture-study/lectures/:id/messages | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 129 |
| GET /api/lecture-study/lectures/:id/messages | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 122 |
| POST /api/lecture-study/lectures/:id/messages | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 123 |
| GET /api/lecture-study/lectures/:id/quizzes | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 133 |
| POST /api/lecture-study/lectures/:id/quizzes | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 134 |
| GET /api/lecture-study/lectures/:id/recommendations | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 146 |
| GET /api/lecture-study/lectures/:id/transcript | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 118 |
| GET /api/lecture-study/quizzes/:id | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 138 |
| POST /api/lecture-study/quizzes/:id/attempts | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 139 |
| GET /api/lecture-study/status | authenticated | [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 46 |

### oral-exam routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/oral-exam/materials | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 25 |
| POST /api/oral-exam/materials/extract | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 40 |
| GET /api/oral-exam/sessions | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 53 |
| POST /api/oral-exam/sessions | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 54 |
| DELETE /api/oral-exam/sessions/:id | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 67 |
| GET /api/oral-exam/sessions/:id | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 63 |
| POST /api/oral-exam/sessions/:id/end | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 78 |
| POST /api/oral-exam/sessions/:id/evaluation | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 89 |
| POST /api/oral-exam/sessions/:id/start | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 71 |
| GET /api/oral-exam/status | authenticated | [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 23 |

### question-generator routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/question-generator/generate | authenticated | [S031](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js) line 43 |
| GET /api/question-generator/health | authenticated | [S031](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js) line 14 |

### ready routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/ready | public | [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) line 31 |

### services routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/services/warm-up | authenticated | [S103](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/services.js) line 34 |

### student routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/student/prediction | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 174 |
| POST /api/student/prediction | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 176 |
| GET /api/student/prediction-data | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 28 |
| PUT /api/student/prediction-data/:enrollment_id | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 51 |
| DELETE /api/student/scenarios/:enrollment_id | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 61 |
| GET /api/student/scenarios/:enrollment_id | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 52 |
| PUT /api/student/scenarios/:enrollment_id | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 49 |
| POST /api/student/scenarios/:enrollment_id/actual | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 85 |
| PATCH /api/student/scenarios/:enrollment_id/plan | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 71 |
| GET /api/student/scenarios/:enrollment_id/prediction | student | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 89 |

## 31 Configuration variable reference

Variable names only; no private values are included. Required status is conditional on the enabled module. The following combines literal env/process.env reads, Python env names and explicit computed provider/budget fields. Build-time VITE options are distinct from server configuration.

| Variable | Purpose and conditional requirement | Sensitivity | Source |
| --- | --- | --- | --- |
| ADMIN_API_KEY | Admin EduPredict batch credential | private | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) |
| APP_ORIGIN | Public same-origin application callback origin | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| CHATBOT_API_URL | Optional endpoint override; defaults in referenced component | configuration | [S105](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/renderKeepAlive.js) |
| CHATBOT_HEALTH_URL | Component-specific option; review required status and default in referenced source | configuration | [S105](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/renderKeepAlive.js) |
| CHATBOT_IDENTITY_MODE | Component-specific option; review required status and default in referenced source | configuration | [S056](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotIdentity.js) |
| CHATBOT_JWT_AUDIENCE | Component-specific option; review required status and default in referenced source | configuration | [S056](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotIdentity.js) |
| CHATBOT_JWT_ISSUER | Component-specific option; review required status and default in referenced source | configuration | [S056](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotIdentity.js) |
| CHATBOT_SERVICE_KEY | Required secret for relevant provider; at least 32 characters | private | [S074](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/providerAuth.js) |
| CHATBOT_SIGNING_KEY_FILE | Canonical identity signing key file path | private | [S048](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureTools/index.js) |
| DATABASE_URL | Main PostgreSQL connection; required for gateway startup | private | [S105](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/renderKeepAlive.js) |
| DB_LOG_QUERIES | Component-specific option; review required status and default in referenced source | configuration | [S012](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/index.js) |
| DB_QUERY_RETRIES | Component-specific option; review required status and default in referenced source | configuration | [S012](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/index.js) |
| DB_SSL | TLS enablement; false only where intentionally configured | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| DB_SSL_CA | Private database CA trust | private | [S012](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/index.js) |
| DEMO_ADMIN_PASSWORD | Component-specific option; review required status and default in referenced source | private | [S093](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/seed.js) |
| EDUPREDICT_API_URL | Optional endpoint override; defaults in referenced component | configuration | [S105](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/renderKeepAlive.js) |
| EDUPREDICT_HEALTH_URL | Component-specific option; review required status and default in referenced source | configuration | [S105](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/renderKeepAlive.js) |
| EDUPREDICT_SERVICE_KEY | Required secret for relevant provider; at least 32 characters | private | [S074](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/providerAuth.js) |
| ELEVENLABS_API_KEY | Component-specific option; review required status and default in referenced source | private | [S040](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/voice.js) |
| ELEVENLABS_AR_VOICE_ID | Component-specific option; review required status and default in referenced source | configuration | [S040](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/voice.js) |
| ELEVENLABS_EN_VOICE_ID | Component-specific option; review required status and default in referenced source | configuration | [S040](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/voice.js) |
| FRONTEND_URL | Canonical frontend origin | configuration | [S106](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/verifyOralExam.js) |
| FRONTEND_URLS | Additional exact trusted origins | configuration | [S107](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/corsOrigins.js) |
| GOOGLE_ALLOWED_DOMAINS | Optional Google identity policy; paired client ID/secret required when enabled | configuration | [S072](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/googleOAuth.js) |
| GOOGLE_CLIENT_ID | Google OAuth client identity | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| GOOGLE_CLIENT_SECRET | Google OAuth client credential | private | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| GOOGLE_SIGNUP_ENABLED | Optional public Google learner signup gate | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| GROQ_API_KEY | Optional Groq model credential | private | [S055](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/academicAssistant/index.js) |
| JWT_SECRET | Legacy-session cutover verification only; no current bearer API authentication | private | [S106](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/verifyOralExam.js) |
| KEEP_ALIVE_TIMEOUT_MS | Component-specific option; review required status and default in referenced source | configuration | [S105](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/renderKeepAlive.js) |
| LEARNERS_DAILY_AI_REQUESTS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js) |
| LEARNERS_DAILY_LECTURES | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js) |
| LEARNERS_DAILY_ORAL_EXAMS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js) |
| LEARNERS_DAILY_UPLOADS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js) |
| LEARNER_DAILY_AI_REQUESTS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js) |
| LEARNER_DAILY_LECTURES | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js) |
| LEARNER_DAILY_ORAL_EXAMS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js) |
| LEARNER_DAILY_UPLOADS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js) |
| LEARNING_BACKUP_KEY | Component-specific option; review required status and default in referenced source | private | [S089](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/backupLearning.js) |
| LEARNING_DATABASE_URL | Separate optional learning PostgreSQL connection | private | [S013](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/database.js) |
| LEARNING_DB_SSL | Component-specific option; review required status and default in referenced source | configuration | [S013](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/database.js) |
| LEARNING_DB_SSL_CA | Component-specific option; review required status and default in referenced source | private | [S013](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/database.js) |
| LECTURESCRIBE_API_URL | Optional endpoint override; defaults in referenced component | configuration | [S108](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/lectureScribe.js) |
| LECTURESCRIBE_CALLBACK_URL | Component-specific option; review required status and default in referenced source | configuration | [S020](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js) |
| LECTURESCRIBE_GATEWAY_KEY | Provider/callback gateway credential | private | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| LECTURESCRIBE_HEALTH_URL | Component-specific option; review required status and default in referenced source | configuration | [S105](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/renderKeepAlive.js) |
| LECTURE_STUDY_EMBEDDINGS | Enable normalized multilingual E5 embeddings | configuration | [S015](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py) |
| LECTURE_STUDY_ENABLED | Optional queued learning feature | configuration | [S013](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/database.js) |
| LECTURE_STUDY_GPU_LAYERS | Component-specific option; review required status and default in referenced source | configuration | [S015](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py) |
| LECTURE_STUDY_MAX_DB_MB | Component-specific option; review required status and default in referenced source | configuration | [S013](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/database.js) |
| LECTURE_STUDY_MODEL | Ollama model identifier | configuration | [S015](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py) |
| LECTURE_STUDY_OLLAMA_URL | Local generation endpoint | configuration | [S015](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py) |
| LECTURE_STUDY_PYTHON | Worker Python executable | configuration | [S014](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/lectureStudyWorker.js) |
| LECTURE_SYNC_BUDGET_MS | Component-specific option; review required status and default in referenced source | configuration | [S047](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/syncLectureJobs.js) |
| MAIL_FROM | Sender address; required with SMTP_HOST | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| NODE_ENV | Runtime security and development behavior | configuration | [S093](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/seed.js) |
| ORAL_EXAM_API_BASE_URL | Optional validated oral model endpoint | configuration | [S067](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/modelProvider.js) |
| ORAL_EXAM_API_KEY | Oral language provider credential | private | [S109](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/config.js) |
| ORAL_EXAM_APP_TITLE | Component-specific option; review required status and default in referenced source | configuration | [S067](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/modelProvider.js) |
| ORAL_EXAM_APP_URL | Component-specific option; review required status and default in referenced source | configuration | [S067](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/modelProvider.js) |
| ORAL_EXAM_CORE_CONCEPTS | Component-specific option; review required status and default in referenced source | configuration | [S069](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/grading.js) |
| ORAL_EXAM_DIAGNOSTICS | Component-specific option; review required status and default in referenced source | configuration | [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js) |
| ORAL_EXAM_ENABLED | Oral practice feature gate | configuration | [S106](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_LEGACY_CLAIM | Component-specific option; review required status and default in referenced source | configuration | [S106](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_PORT | Component-specific option; review required status and default in referenced source | configuration | [S106](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_REPORTS | Component-specific option; review required status and default in referenced source | configuration | [S106](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_SLOW_ANSWERS | Component-specific option; review required status and default in referenced source | configuration | [S106](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_MODEL | Optional oral model identifier | configuration | [S067](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/modelProvider.js) |
| ORAL_EXAM_PREPARE_FIRST | Component-specific option; review required status and default in referenced source | configuration | [S110](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/opening.js) |
| ORAL_EXAM_PROVIDER_SORT | Component-specific option; review required status and default in referenced source | configuration | [S067](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/modelProvider.js) |
| PIN_SIGNUP_ENABLED | Optional student-ID signup gate; requires available mail delivery | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| PORT | Gateway listen port | configuration | [S011](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/index.js) |
| PREDICTION_SEED_TIMEOUT_MS | Component-specific option; review required status and default in referenced source | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| QUESTION_GENERATOR_API_URL | Optional endpoint override; defaults in referenced component | configuration | [S048](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureTools/index.js) |
| QUESTION_GENERATOR_SERVICE_KEY | Required secret for relevant provider; at least 32 characters | private | [S074](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/providerAuth.js) |
| RENDER | Component-specific option; review required status and default in referenced source | configuration | [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) |
| RENDER_GIT_COMMIT | Component-specific option; review required status and default in referenced source | configuration | [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) |
| SESSION_COOKIE_SECURE | Secure cookie selection; must not disable in production | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| SMTP_HOST | SMTP server; required with MAIL_FROM for production mail | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| SMTP_PASS | Private SMTP credential | private | [S035](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/mailer.js) |
| SMTP_PORT | SMTP port, default 587 | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| SMTP_SECURE | SMTP TLS transport mode, explicit true/false | configuration | [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) |
| SMTP_USER | Optional SMTP authentication user | configuration | [S035](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/mailer.js) |
| TRUST_PROXY | Explicit proxy hop count from 0 to 3 | configuration | [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) |
| VERCEL | Component-specific option; review required status and default in referenced source | configuration | [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) |
| VERCEL_GIT_COMMIT_SHA | Component-specific option; review required status and default in referenced source | configuration | [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) |
| VITE_API_DIAGNOSTICS | Component-specific option; review required status and default in referenced source | configuration | [S111](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/apiDiagnostics.js) |
| VITE_API_URL | Frontend build-time base, normally /api | configuration | [S078](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/api.js) |
| VITE_LECTURE_TOOLS_API_URL | Optional endpoint override; defaults in referenced component | configuration | [S112](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/lectureTools.js) |
| VITE_ORAL_EXAM_API_URL | Optional endpoint override; defaults in referenced component | configuration | [S112](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/lectureTools.js) |
| VITE_ORAL_EXAM_DIAGNOSTICS | Component-specific option; review required status and default in referenced source | configuration | [S113](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/oralExamDiagnostics.js) |
| VITE_SERVICE_WARMUP_ENABLED | Component-specific option; review required status and default in referenced source | configuration | [S114](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/warmup.js) |

## 32 Complete test file inventory

Current baseline test files. Helpers are not counted as additional tests; mock coverage does not establish real-provider correctness.

- [S115](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/academicAssistant.test.js) backend/test/academicAssistant.test.js
- [S116](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/authMigration.test.js) backend/test/authMigration.test.js
- [S117](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatScope.test.js) backend/test/chatScope.test.js
- [S059](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotAuthDeadline.test.js) backend/test/chatbotAuthDeadline.test.js
- [S060](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotCanonicalRoutes.test.js) backend/test/chatbotCanonicalRoutes.test.js
- [S118](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotIdentity.test.js) backend/test/chatbotIdentity.test.js
- [S100](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotReliability.test.js) backend/test/chatbotReliability.test.js
- [S119](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotRoute.test.js) backend/test/chatbotRoute.test.js
- [S120](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/config.test.js) backend/test/config.test.js
- [S121](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/cors.test.js) backend/test/cors.test.js
- [S122](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/dbConnection.test.js) backend/test/dbConnection.test.js
- [S123](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleAuth.test.js) backend/test/googleAuth.test.js
- [S124](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleRegistrationPrivileges.test.js) backend/test/googleRegistrationPrivileges.test.js
- [S049](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureLibrary.test.js) backend/test/lectureLibrary.test.js
- [S050](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureReliability.test.js) backend/test/lectureReliability.test.js
- [S125](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureStudy.test.js) backend/test/lectureStudy.test.js
- [S126](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureTools.test.js) backend/test/lectureTools.test.js
- [S054](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js) backend/test/lectureVisual.test.js
- [S127](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExam.test.js) backend/test/oralExam.test.js
- [S128](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamConversation.test.js) backend/test/oralExamConversation.test.js
- [S129](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamDiagnostics.test.js) backend/test/oralExamDiagnostics.test.js
- [S070](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrading.test.js) backend/test/oralExamGrading.test.js
- [S130](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrounding.test.js) backend/test/oralExamGrounding.test.js
- [S131](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamInitialRecovery.test.js) backend/test/oralExamInitialRecovery.test.js
- [S132](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLegacy.test.js) backend/test/oralExamLegacy.test.js
- [S133](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLifecycle.test.js) backend/test/oralExamLifecycle.test.js
- [S134](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamMaterial.test.js) backend/test/oralExamMaterial.test.js
- [S135](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamModel.test.js) backend/test/oralExamModel.test.js
- [S136](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamQuota.test.js) backend/test/oralExamQuota.test.js
- [S137](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamVoice.test.js) backend/test/oralExamVoice.test.js
- [S138](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralVoice.test.js) backend/test/oralVoice.test.js
- [S045](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js) backend/test/platform.test.js
- [S139](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/protectedAuthMigration.test.js) backend/test/protectedAuthMigration.test.js
- [S140](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/providerAuth.test.js) backend/test/providerAuth.test.js
- [S141](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/publicLearner.test.js) backend/test/publicLearner.test.js
- [S142](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/quizText.test.js) backend/test/quizText.test.js
- [S143](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/upstream.test.js) backend/test/upstream.test.js
- [S144](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_backend_migrations.py) deploy/staging-cicd/test_backend_migrations.py
- [S145](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_backup_shared_storage.py) deploy/staging-cicd/test_backup_shared_storage.py
- [S101](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_guarded_release.py) deploy/staging-cicd/test_guarded_release.py
- [S146](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_lecture_snapshot.py) deploy/staging-cicd/test_lecture_snapshot.py
- [S147](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_pin_bindings.py) deploy/staging-cicd/test_pin_bindings.py
- [S148](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AdminWorkspace.test.jsx) frontend/src/test/AdminWorkspace.test.jsx
- [S149](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AuthFlow.test.jsx) frontend/src/test/AuthFlow.test.jsx
- [S150](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/BrandedLoader.test.jsx) frontend/src/test/BrandedLoader.test.jsx
- [S151](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/ChatbotWorkspace.test.jsx) frontend/src/test/ChatbotWorkspace.test.jsx
- [S152](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/DashboardHome.test.jsx) frontend/src/test/DashboardHome.test.jsx
- [S153](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/Landing.test.jsx) frontend/src/test/Landing.test.jsx
- [S154](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureScribePage.test.jsx) frontend/src/test/LectureScribePage.test.jsx
- [S155](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureStudy.test.jsx) frontend/src/test/LectureStudy.test.jsx
- [S156](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureTools.test.jsx) frontend/src/test/LectureTools.test.jsx
- [S157](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LegalPage.test.jsx) frontend/src/test/LegalPage.test.jsx
- [S158](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExam.test.jsx) frontend/src/test/OralExam.test.jsx
- [S159](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamLectureHandoff.test.jsx) frontend/src/test/OralExamLectureHandoff.test.jsx
- [S160](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamReport.test.jsx) frontend/src/test/OralExamReport.test.jsx
- [S161](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamUpload.test.jsx) frontend/src/test/OralExamUpload.test.jsx
- [S162](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamVoice.test.jsx) frontend/src/test/OralExamVoice.test.jsx
- [S163](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/ProtectedRoute.test.jsx) frontend/src/test/ProtectedRoute.test.jsx
- [S164](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/PublicLearner.test.jsx) frontend/src/test/PublicLearner.test.jsx
- [S165](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/QuestionGenerator.test.jsx) frontend/src/test/QuestionGenerator.test.jsx
- [S166](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/Refinement.test.jsx) frontend/src/test/Refinement.test.jsx
- [S167](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/SharedKnowledge.test.jsx) frontend/src/test/SharedKnowledge.test.jsx
- [S168](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/StudentPredictionPage.test.jsx) frontend/src/test/StudentPredictionPage.test.jsx
- [S169](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/UxWalkthrough.test.jsx) frontend/src/test/UxWalkthrough.test.jsx
- [S170](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/VisualNotesSection.test.jsx) frontend/src/test/VisualNotesSection.test.jsx
- [S171](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/api.test.js) frontend/src/test/api.test.js
- [S172](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/apiDiagnostics.test.js) frontend/src/test/apiDiagnostics.test.js
- [S173](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/chatbotGateway.test.js) frontend/src/test/chatbotGateway.test.js
- [S174](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/scenario.test.js) frontend/src/test/scenario.test.js
- [S175](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/warmup.test.jsx) frontend/src/test/warmup.test.jsx
- [S063](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py) services/lecture-study/test_engine.py

## 33 Documentation discrepancies and evidence gaps

| Conflict or ambiguity | Current evidence | Correction and resolution |
| --- | --- | --- |
| Root opening says PostgreSQL/JWT while development instructions mention sessions | auth.js, session.js and cookie middleware | Root opening corrected; legacy exchange and server-to-server identity JWT separated from browser auth |
| Root says all training/retrieval/transcription/generation live outside the repository | engine.py, oral examiner/grounding/grading and lectureTools | Explain local orchestration/retrieval and external model ownership separately |
| Earlier local checkout created students through Google | Current authGoogle calls registerLearner after migration 021 | Updated to learner-only public Google signup; institutional student registration uses separate email verification |
| Advisor role suggests administrative dashboards | App.jsx and admin/dashboard requireRole admin | Advisor can authenticate but has no dedicated dashboard route; admin operations remain denied |
| Oral documentation/history contains token-era transport assumptions | realtime.js resolves httpOnly session cookie from upgrade | Current WebSocket uses cookie and hello; query/bearer token not current contract |
| Scenario application table implies a supported student apply action | POST scenarios actual returns 403 | Retain historical table; document fail-closed current route and isolated hypothetical state |
| README points to frontend/nginx.conf on a different branch | File absent from this baseline; Vite proxy exists | Same-origin proxy remains requirement; no claim of a complete proxy asset in this branch |
| Render/Vercel descriptions versus guarded Dokploy staging assets | Vercel export, Render defaults/workflows and guarded release source all coexist | Separate compatibility configuration, dated acceptance and live state; current host topology unverified |
| Shared academic and learning database descriptions are conflated | Separate database.js and learning migrations | Document two persistence domains; enrollment reference in learning is logical, not a cross-database FK |
| Old test/pass counts read as current | Checks rerun on refreshed main baseline | Initial 14d0063 results retained only as earlier observations; final results tied to current source |
| Chatbot health may be described as AI verification | Canonical health returns real_ai_verified=false | Readiness is nonmutating dependency status, not a paid answer or correctness test |
| Instant session revocation could be inferred for open oral sockets | Default socket resolver returns user but no expiry and heartbeat checks lease | HTTP requests revalidate identity; continuous open-socket revocation is not established |
| Formal predictive/generative effectiveness is implied by an AI feature | No model/dataset/study metrics inspected here | No fabricated accuracy, learning gain or formal scientific claim; proposed protocol separated |

These corrections describe the inspected commit. Dated reviews remain intact. Live configuration, external provider internals, model versions, dataset provenance, privacy retention, current backup recoverability, production readiness and formal accessibility remain not verified from available evidence.

## 34 Repository inventory and audit baseline

Repository: GraduationGroup101/EduFusion-AI. Origin is the matching GitHub HTTPS repository. Default branch and inspected branch are main. Baseline is 14d0063ec6696f6f83d692abda06131ffc3abf28. Documentation branch: docs/edufusion-comprehensive-documentation. Prepared 29 October 2026.

The primary checkout had untracked .playwright-cli, .playwright-mcp and output directories; these were preserved. Documentation uses a separate managed worktree at the same commit. The initial local checkout was behind GitHub main; the audit was refreshed after fetching current main, and incoming implementation changes were merged unchanged. No repository or parent AGENTS.md instructions were found in the inspected paths.

| Directory | Responsibility and evidence |
| --- | --- |
| backend/src/routes | 13 route files including nested signup, Google and visual-note routers; 121 HTTP method/path registrations including health/ready |
| backend/src/db | Main pool, academic queries, scenarios, clocks, durable app state and cache |
| backend/src/oralExam | Local ingestion, examiner, grounding, grading, persistence, voice integration and WebSocket |
| backend/src/lectureStudy | Separate pool, ownership, queue, contracts and validation |
| backend/scripts | Main/learning migration, seed, cleanup, backups, worker and live verification utilities |
| backend/migrations | 21 SQL files creating 27 fresh SQL-owned tables |
| backend/learning-migrations | Four SQL files creating nine learning tables |
| frontend/src | React routes, contexts, hooks, service adapters, pages, reusable UI and Arabic/English dictionaries |
| frontend/public/brand | Approved transparent logo crops used in cover |
| services/lecture-study | Local Python JSONL engine and injected unit tests |
| deploy/staging-cicd | Guarded staging controller and opt-in storage/migration adapters |
| .github/workflows | CI, database maintenance and provider keep-alive workflow configuration |
| docs | API/oral/learning references, dated UI/security/operations reviews and evidence |

### Existing technical documentation

- [S176](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/CHATBOT_STAGING_ACTIVATION.md) docs/CHATBOT_STAGING_ACTIVATION.md
- [S177](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/api-contracts.md) docs/api-contracts.md
- [S178](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/lecture-study-integration.md) docs/lecture-study-integration.md
- [S091](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md) docs/operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md
- [S087](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/BACKEND_STAGING_MIGRATIONS.md) docs/operations/BACKEND_STAGING_MIGRATIONS.md
- [S179](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/CHATBOT_KNOWLEDGE_STORAGE.md) docs/operations/CHATBOT_KNOWLEDGE_STORAGE.md
- [S180](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/CHATBOT_RELIABILITY_PRE_RELEASE_REVIEW_2026-10-26.md) docs/operations/CHATBOT_RELIABILITY_PRE_RELEASE_REVIEW_2026-10-26.md
- [S181](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/CHATBOT_RELIABILITY_REMEDIATION_2026-10-26.md) docs/operations/CHATBOT_RELIABILITY_REMEDIATION_2026-10-26.md
- [S182](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/SHARED_KNOWLEDGE_GUIDE.md) docs/operations/SHARED_KNOWLEDGE_GUIDE.md
- [S183](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/oral-exam.md) docs/oral-exam.md
- [S184](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/admin-workspace-2026-09-27.md) docs/reviews/admin-workspace-2026-09-27.md
- [S185](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/brand-spotlight-2026-09-27.md) docs/reviews/brand-spotlight-2026-09-27.md
- [S186](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/branded-loading-2026-09-30.md) docs/reviews/branded-loading-2026-09-30.md
- [S187](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/edupredict-whatif-2026-09-30.md) docs/reviews/edupredict-whatif-2026-09-30.md
- [S188](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/final-ui-quality-2026-09-27.md) docs/reviews/final-ui-quality-2026-09-27.md
- [S189](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/landing-motion-brief.md) docs/reviews/landing-motion-brief.md
- [S190](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/lecture-study-validation-2026-09-26.md) docs/reviews/lecture-study-validation-2026-09-26.md
- [S191](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/oral-exam-2026-09-28.md) docs/reviews/oral-exam-2026-09-28.md
- [S192](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/oral-exam-conversation-2026-09-30.md) docs/reviews/oral-exam-conversation-2026-09-30.md
- [S193](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/oral-exam-evaluation-2026-10-01.md) docs/reviews/oral-exam-evaluation-2026-10-01.md
- [S194](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/oral-exam-reliability-2026-09-30.md) docs/reviews/oral-exam-reliability-2026-09-30.md
- [S195](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/production-incidents-2026-09-30.md) docs/reviews/production-incidents-2026-09-30.md
- [S196](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/repository-review-2026-09-26.md) docs/reviews/repository-review-2026-09-26.md
- [S197](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/runtime-cors-2026-09-27.md) docs/reviews/runtime-cors-2026-09-27.md
- [S198](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/student-login-2026-09-27.md) docs/reviews/student-login-2026-09-27.md
- [S199](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/ui-refinement-2026-09-27.md) docs/reviews/ui-refinement-2026-09-27.md
- [S200](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/viewport-motion-2026-09-27.md) docs/reviews/viewport-motion-2026-09-27.md
- [S201](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/AUTH_SESSIONS_AND_GOOGLE.md) docs/security/AUTH_SESSIONS_AND_GOOGLE.md
- [S202](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/PHASE_0_1_BASELINE.md) docs/security/PHASE_0_1_BASELINE.md
- [S203](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/PHASE_0_1_IMPLEMENTATION_REPORT.md) docs/security/PHASE_0_1_IMPLEMENTATION_REPORT.md
- [S204](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/PHASE_0_OPERATIONAL_GATES_REPORT.md) docs/security/PHASE_0_OPERATIONAL_GATES_REPORT.md
- [S205](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/PHASE_0_REPOSITORY_GATES_FOLLOWUP.md) docs/security/PHASE_0_REPOSITORY_GATES_FOLLOWUP.md
- [S088](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md) docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md
- [S206](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/POSTGRESQL_TARGET_DECISION.md) docs/security/POSTGRESQL_TARGET_DECISION.md
- [S207](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/QUIZ_INDEPENDENT_PROVIDER.md) docs/security/QUIZ_INDEPENDENT_PROVIDER.md
- [S090](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/QUIZ_REAL_E2E_VERIFICATION.md) docs/security/QUIZ_REAL_E2E_VERIFICATION.md

Existing reports were treated as dated evidence. Specific corrections and unresolved runtime questions are listed in the discrepancy chapter.

## 35 Implementation traceability matrix

Coverage is tied to code and validation scope, not to the number of files produced. The route and schema appendices give measured source inventories. No full behavioral or line-coverage percentage is claimed.

| Feature | Implementation | Test evidence | Documentation | Verification and gap |
| --- | --- | --- | --- | --- |
| Public learner and email signup | [S034](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js), [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) | [S141](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/publicLearner.test.js), [S124](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleRegistrationPrivileges.test.js) | [registration reference](../../docs/api/registration-and-learner-access.md) | Source and offline suite; no live mail/OAuth request |
| Visual study notes | [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) | [S054](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js) | [visual integration](../../docs/ai/visual-study-notes.md) | Provider internals unverified |
| Accounts and Google | [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) | [S123](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleAuth.test.js) | [docs/api/overview.md](../../docs/api/overview.md) | Source and offline checks; live provider or environment unverified |
| Academic prediction and scenarios | [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) | [S045](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js) | [docs/ai/edupredict.md](../../docs/ai/edupredict.md) | Source and offline checks; live provider or environment unverified |
| Chatbot and documents | [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) | [S060](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotCanonicalRoutes.test.js) | [docs/ai/chatbot.md](../../docs/ai/chatbot.md) | Source and offline checks; live provider or environment unverified |
| Lecture library | [S020](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js) | [S049](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureLibrary.test.js) | [docs/ai/lecturescribe-and-question-generator.md](../../docs/ai/lecturescribe-and-question-generator.md) | Source and offline checks; live provider or environment unverified |
| Question generation | [S031](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js) | [S140](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/providerAuth.test.js) | [docs/ai/lecturescribe-and-question-generator.md](../../docs/ai/lecturescribe-and-question-generator.md) | Source and offline checks; live provider or environment unverified |
| Lecture Study | [S015](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py) | [S063](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py) | [docs/ai/lecture-study.md](../../docs/ai/lecture-study.md) | Source and offline checks; live provider or environment unverified |
| Oral Exam | [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js) | [S133](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLifecycle.test.js) | [docs/ai/oral-exam.md](../../docs/ai/oral-exam.md) | Source and offline checks; live provider or environment unverified |
| Admin and clock | [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) | [S045](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js) | [docs/guides/administrator-and-advisor-guide.md](../../docs/guides/administrator-and-advisor-guide.md) | Source and offline checks; live provider or environment unverified |
| Frontend and Arabic | [S080](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/index.jsx) | [S149](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AuthFlow.test.jsx) | [docs/frontend/architecture.md](../../docs/frontend/architecture.md) | Source and offline checks; live provider or environment unverified |
| Guarded deployment | [S021](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py) | [S101](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_guarded_release.py) | [docs/operations/deployment-and-runbooks.md](../../docs/operations/deployment-and-runbooks.md) | Source and offline checks; live provider or environment unverified |

The 121 HTTP operation inventory is checked against registration, and every table/constraint/index produced by 25 isolated migrations appears in the schema appendix. This does not establish live-catalog equivalence. Research provenance and external model correctness remain gaps even where contract tests pass.

## 36 Glossary and evidence terminology

| Term | Meaning in this documentation |
| --- | --- |
| Implemented and verified | Inspected source behavior with a stated executed validation; verification scope must be named |
| Implemented but not runtime verified | Present in executable source; no corresponding live environment behavior established here |
| Historical evidence | A dated report or screenshot at its own baseline; not a fresh test result |
| External service implementation | Provider behavior outside this checkout; only the integration contract is documented |
| Planned or proposed | Recommendation or demonstrably pending work; not a shipped capability |
| Not verified from available evidence | Required fact or outcome not established by inspected material |
| Actual prediction | Current academic-evidence inference or matching current-day persisted result |
| Hypothetical prediction | Isolated simulated scenario result; never an academic record update |
| Owner key | Namespaced student:ID or user:ID used for application-level scope |
| Entitlement | An account's saved right to access a job or shared content |
| Learning domain | Separately configured Lecture Study persistence and worker state |
| Lease fence | Rotating database token rejecting obsolete worker/socket writes |
| Canonical chatbot mode | Signed identity integration with service-owned scoped workspaces |
| Grounding | Restricting context/citations/criteria to selected source evidence; not semantic correctness certification |
| PGlite | Isolated PostgreSQL-compatible test engine used without live database access |
| C4 container | Deployable/runtime building block in an architecture view; not necessarily a Docker container |
| Baseline | Inspected source commit used to make this documentation reproducible |

## Conclusion and outstanding evidence

The inspected implementation provides coherent educational workflows with explicit account, academic, content and worker boundaries. Current offline checks establish tested engineering behavior within their stated scope. The document and its appendices expose the implementation rather than promising unverified production or educational outcomes.

Outstanding evidence includes external model/dataset provenance, predictive calibration and fairness, generative answer quality, human-grader agreement, live provider availability, effective host/database configuration, full backup recoverability, provider retention, formal accessibility and validated learner quota/access behavior in the installed environment. Recommendations are proposed engineering/evaluation work and do not constitute an approved roadmap.

The assembled Markdown is the authoritative complete export source. Chapters and source inventories are version controlled. Binary exports and rendering intermediates are local deliverables excluded from the documentation commit.

## References and source appendix

Primary methodology references were consulted on 29 October 2026. They guide organization and assessment; no standards certification is claimed.

- [Diataxis](https://diataxis.fr/) for tutorials, how-to guides, reference and explanation.
- [arc42](https://arc42.org/) for architecture coverage.
- [C4 model](https://c4model.com/) for context, container and component views.
- [OpenAPI 3.1.0](https://spec.openapis.org/oas/v3.1.0.html) for the HTTP reference format.
- [OWASP ASVS 5.0](https://asvs.owasp.org/) for security review categories.
- [NIST AI RMF](https://www.nist.gov/itl/ai-risk-management-framework) for AI evaluation and risk framing.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) for accessibility assessment.
- [Model Cards for Model Reporting](https://arxiv.org/abs/1810.03993) for proposed external-model transparency.

### Pinned implementation evidence

- [S001](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx) frontend/src/App.jsx
- [S002](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) backend/src/routes/authGoogle.js
- [S003](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/queries.js) backend/src/db/queries.js
- [S004](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) backend/src/routes/admin.js
- [S005](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) backend/src/routes/student.js
- [S006](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) backend/src/routes/auth.js
- [S007](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) backend/src/routes/lectureScribe.js
- [S008](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) backend/src/routes/oralExam.js
- [S009](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js) backend/src/oralExam/realtime.js
- [S010](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) backend/src/app.js
- [S011](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/index.js) backend/src/index.js
- [S012](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/index.js) backend/src/db/index.js
- [S013](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/database.js) backend/src/lectureStudy/database.js
- [S014](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/lectureStudyWorker.js) backend/scripts/lectureStudyWorker.js
- [S015](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py) services/lecture-study/engine.py
- [S016](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/package.json) package.json
- [S017](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/package.json) backend/package.json
- [S018](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/package.json) frontend/package.json
- [S019](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/session.js) backend/src/lib/session.js
- [S020](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js) backend/src/lectureLibrary/index.js
- [S021](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py) deploy/staging-cicd/guarded_release.py
- [S022](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/appStore.js) backend/src/db/appStore.js
- [S023](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarios.js) backend/src/db/scenarios.js
- [S024](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/clocks.js) backend/src/db/clocks.js
- [S025](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/store.js) backend/src/lectureStudy/store.js
- [S026](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrate.js) backend/scripts/migrate.js
- [S027](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrateLearning.js) backend/scripts/migrateLearning.js
- [S028](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/cleanupLearning.js) backend/scripts/cleanupLearning.js
- [S029](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/csrf.js) backend/src/middleware/csrf.js
- [S030](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/legacySession.js) backend/src/lib/legacySession.js
- [S031](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js) backend/src/routes/questionGenerator.js
- [S032](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) backend/src/routes/chatbot.js
- [S033](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) backend/src/routes/lectureStudy.js
- [S034](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js) backend/src/routes/authSignup.js
- [S035](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/mailer.js) backend/src/lib/mailer.js
- [S036](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js) backend/src/middleware/limits.js
- [S037](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/019_student_registration.sql) backend/migrations/019_student_registration.sql
- [S038](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/020_email_verification.sql) backend/migrations/020_email_verification.sql
- [S039](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/021_public_learners.sql) backend/migrations/021_public_learners.sql
- [S040](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/voice.js) backend/src/oralExam/voice.js
- [S041](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/store.js) backend/src/oralExam/store.js
- [S042](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/hooks/useOralExamVoice.js) frontend/src/hooks/useOralExamVoice.js
- [S043](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/oralExamResume.js) frontend/src/services/oralExamResume.js
- [S044](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarioActual.js) backend/src/db/scenarioActual.js
- [S045](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js) backend/test/platform.test.js
- [S046](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/StudentPredictionPage.jsx) frontend/src/pages/StudentPredictionPage.jsx
- [S047](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/syncLectureJobs.js) backend/scripts/syncLectureJobs.js
- [S048](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureTools/index.js) backend/src/lectureTools/index.js
- [S049](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureLibrary.test.js) backend/test/lectureLibrary.test.js
- [S050](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureReliability.test.js) backend/test/lectureReliability.test.js
- [S051](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Placeholders.jsx) frontend/src/pages/Placeholders.jsx
- [S052](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) backend/src/routes/lectureVisual.js
- [S053](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx) frontend/src/components/lectures/VisualNotesSection.jsx
- [S054](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js) backend/test/lectureVisual.test.js
- [S055](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/academicAssistant/index.js) backend/src/academicAssistant/index.js
- [S056](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotIdentity.js) backend/src/lib/chatbotIdentity.js
- [S057](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatScope.js) backend/src/lib/chatScope.js
- [S058](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotErrors.js) backend/src/lib/chatbotErrors.js
- [S059](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotAuthDeadline.test.js) backend/test/chatbotAuthDeadline.test.js
- [S060](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotCanonicalRoutes.test.js) backend/test/chatbotCanonicalRoutes.test.js
- [S061](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/hooks/useChatbotConnection.js) frontend/src/hooks/useChatbotConnection.js
- [S062](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/contracts.js) backend/src/lectureStudy/contracts.js
- [S063](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py) services/lecture-study/test_engine.py
- [S064](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/material.js) backend/src/oralExam/material.js
- [S065](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/ingest/index.js) backend/src/oralExam/ingest/index.js
- [S066](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/examiner.js) backend/src/oralExam/examiner.js
- [S067](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/modelProvider.js) backend/src/oralExam/modelProvider.js
- [S068](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/grounding.js) backend/src/oralExam/grounding.js
- [S069](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/grading.js) backend/src/oralExam/grading.js
- [S070](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrading.test.js) backend/test/oralExamGrading.test.js
- [S071](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/studentPin.js) backend/src/lib/studentPin.js
- [S072](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/googleOAuth.js) backend/src/lib/googleOAuth.js
- [S073](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/rateLimitStore.js) backend/src/lib/rateLimitStore.js
- [S074](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/providerAuth.js) backend/src/lib/providerAuth.js
- [S075](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/017_auth_runtime_compatibility.sql) backend/migrations/017_auth_runtime_compatibility.sql
- [S076](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/main.jsx) frontend/src/main.jsx
- [S077](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/context/AuthContext.jsx) frontend/src/context/AuthContext.jsx
- [S078](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/api.js) frontend/src/services/api.js
- [S079](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/layout/Sidebar.jsx) frontend/src/components/layout/Sidebar.jsx
- [S080](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/index.jsx) frontend/src/i18n/index.jsx
- [S081](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/Brand.jsx) frontend/src/components/Brand.jsx
- [S082](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/.github/workflows/ci.yml) .github/workflows/ci.yml
- [S083](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/Dockerfile) backend/Dockerfile
- [S084](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/vite.config.js) frontend/vite.config.js
- [S085](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/README.md) deploy/staging-cicd/README.md
- [S086](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/backend_migrations.py) deploy/staging-cicd/backend_migrations.py
- [S087](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/BACKEND_STAGING_MIGRATIONS.md) docs/operations/BACKEND_STAGING_MIGRATIONS.md
- [S088](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md) docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md
- [S089](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/backupLearning.js) backend/scripts/backupLearning.js
- [S090](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/QUIZ_REAL_E2E_VERIFICATION.md) docs/security/QUIZ_REAL_E2E_VERIFICATION.md
- [S091](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md) docs/operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md
- [S092](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/.env.example) backend/.env.example
- [S093](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/seed.js) backend/scripts/seed.js
- [S094](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Auth.jsx) frontend/src/pages/Auth.jsx
- [S095](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/AccountPage.jsx) frontend/src/pages/AccountPage.jsx
- [S096](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/LectureScribePage.jsx) frontend/src/pages/LectureScribePage.jsx
- [S097](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/OralExamPage.jsx) frontend/src/pages/OralExamPage.jsx
- [S098](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) backend/src/routes/dashboard.js
- [S099](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/ar.js) frontend/src/i18n/ar.js
- [S100](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotReliability.test.js) backend/test/chatbotReliability.test.js
- [S101](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_guarded_release.py) deploy/staging-cicd/test_guarded_release.py
- [S102](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/scripts/configure-branch-protection.ps1) scripts/configure-branch-protection.ps1
- [S103](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/services.js) backend/src/routes/services.js
- [S104](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js) backend/src/config.js
- [S105](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/renderKeepAlive.js) backend/scripts/renderKeepAlive.js
- [S106](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/verifyOralExam.js) backend/scripts/verifyOralExam.js
- [S107](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/corsOrigins.js) backend/src/lib/corsOrigins.js
- [S108](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/lectureScribe.js) backend/src/lib/lectureScribe.js
- [S109](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/config.js) backend/src/oralExam/config.js
- [S110](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/opening.js) backend/src/oralExam/opening.js
- [S111](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/apiDiagnostics.js) frontend/src/services/apiDiagnostics.js
- [S112](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/lectureTools.js) frontend/src/services/lectureTools.js
- [S113](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/oralExamDiagnostics.js) frontend/src/services/oralExamDiagnostics.js
- [S114](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/warmup.js) frontend/src/services/warmup.js
- [S115](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/academicAssistant.test.js) backend/test/academicAssistant.test.js
- [S116](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/authMigration.test.js) backend/test/authMigration.test.js
- [S117](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatScope.test.js) backend/test/chatScope.test.js
- [S118](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotIdentity.test.js) backend/test/chatbotIdentity.test.js
- [S119](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotRoute.test.js) backend/test/chatbotRoute.test.js
- [S120](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/config.test.js) backend/test/config.test.js
- [S121](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/cors.test.js) backend/test/cors.test.js
- [S122](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/dbConnection.test.js) backend/test/dbConnection.test.js
- [S123](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleAuth.test.js) backend/test/googleAuth.test.js
- [S124](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleRegistrationPrivileges.test.js) backend/test/googleRegistrationPrivileges.test.js
- [S125](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureStudy.test.js) backend/test/lectureStudy.test.js
- [S126](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureTools.test.js) backend/test/lectureTools.test.js
- [S127](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExam.test.js) backend/test/oralExam.test.js
- [S128](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamConversation.test.js) backend/test/oralExamConversation.test.js
- [S129](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamDiagnostics.test.js) backend/test/oralExamDiagnostics.test.js
- [S130](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrounding.test.js) backend/test/oralExamGrounding.test.js
- [S131](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamInitialRecovery.test.js) backend/test/oralExamInitialRecovery.test.js
- [S132](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLegacy.test.js) backend/test/oralExamLegacy.test.js
- [S133](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLifecycle.test.js) backend/test/oralExamLifecycle.test.js
- [S134](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamMaterial.test.js) backend/test/oralExamMaterial.test.js
- [S135](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamModel.test.js) backend/test/oralExamModel.test.js
- [S136](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamQuota.test.js) backend/test/oralExamQuota.test.js
- [S137](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamVoice.test.js) backend/test/oralExamVoice.test.js
- [S138](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralVoice.test.js) backend/test/oralVoice.test.js
- [S139](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/protectedAuthMigration.test.js) backend/test/protectedAuthMigration.test.js
- [S140](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/providerAuth.test.js) backend/test/providerAuth.test.js
- [S141](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/publicLearner.test.js) backend/test/publicLearner.test.js
- [S142](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/quizText.test.js) backend/test/quizText.test.js
- [S143](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/upstream.test.js) backend/test/upstream.test.js
- [S144](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_backend_migrations.py) deploy/staging-cicd/test_backend_migrations.py
- [S145](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_backup_shared_storage.py) deploy/staging-cicd/test_backup_shared_storage.py
- [S146](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_lecture_snapshot.py) deploy/staging-cicd/test_lecture_snapshot.py
- [S147](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_pin_bindings.py) deploy/staging-cicd/test_pin_bindings.py
- [S148](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AdminWorkspace.test.jsx) frontend/src/test/AdminWorkspace.test.jsx
- [S149](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AuthFlow.test.jsx) frontend/src/test/AuthFlow.test.jsx
- [S150](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/BrandedLoader.test.jsx) frontend/src/test/BrandedLoader.test.jsx
- [S151](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/ChatbotWorkspace.test.jsx) frontend/src/test/ChatbotWorkspace.test.jsx
- [S152](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/DashboardHome.test.jsx) frontend/src/test/DashboardHome.test.jsx
- [S153](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/Landing.test.jsx) frontend/src/test/Landing.test.jsx
- [S154](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureScribePage.test.jsx) frontend/src/test/LectureScribePage.test.jsx
- [S155](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureStudy.test.jsx) frontend/src/test/LectureStudy.test.jsx
- [S156](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureTools.test.jsx) frontend/src/test/LectureTools.test.jsx
- [S157](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LegalPage.test.jsx) frontend/src/test/LegalPage.test.jsx
- [S158](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExam.test.jsx) frontend/src/test/OralExam.test.jsx
- [S159](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamLectureHandoff.test.jsx) frontend/src/test/OralExamLectureHandoff.test.jsx
- [S160](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamReport.test.jsx) frontend/src/test/OralExamReport.test.jsx
- [S161](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamUpload.test.jsx) frontend/src/test/OralExamUpload.test.jsx
- [S162](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamVoice.test.jsx) frontend/src/test/OralExamVoice.test.jsx
- [S163](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/ProtectedRoute.test.jsx) frontend/src/test/ProtectedRoute.test.jsx
- [S164](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/PublicLearner.test.jsx) frontend/src/test/PublicLearner.test.jsx
- [S165](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/QuestionGenerator.test.jsx) frontend/src/test/QuestionGenerator.test.jsx
- [S166](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/Refinement.test.jsx) frontend/src/test/Refinement.test.jsx
- [S167](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/SharedKnowledge.test.jsx) frontend/src/test/SharedKnowledge.test.jsx
- [S168](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/StudentPredictionPage.test.jsx) frontend/src/test/StudentPredictionPage.test.jsx
- [S169](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/UxWalkthrough.test.jsx) frontend/src/test/UxWalkthrough.test.jsx
- [S170](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/VisualNotesSection.test.jsx) frontend/src/test/VisualNotesSection.test.jsx
- [S171](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/api.test.js) frontend/src/test/api.test.js
- [S172](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/apiDiagnostics.test.js) frontend/src/test/apiDiagnostics.test.js
- [S173](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/chatbotGateway.test.js) frontend/src/test/chatbotGateway.test.js
- [S174](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/scenario.test.js) frontend/src/test/scenario.test.js
- [S175](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/warmup.test.jsx) frontend/src/test/warmup.test.jsx
- [S176](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/CHATBOT_STAGING_ACTIVATION.md) docs/CHATBOT_STAGING_ACTIVATION.md
- [S177](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/api-contracts.md) docs/api-contracts.md
- [S178](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/lecture-study-integration.md) docs/lecture-study-integration.md
- [S179](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/CHATBOT_KNOWLEDGE_STORAGE.md) docs/operations/CHATBOT_KNOWLEDGE_STORAGE.md
- [S180](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/CHATBOT_RELIABILITY_PRE_RELEASE_REVIEW_2026-10-26.md) docs/operations/CHATBOT_RELIABILITY_PRE_RELEASE_REVIEW_2026-10-26.md
- [S181](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/CHATBOT_RELIABILITY_REMEDIATION_2026-10-26.md) docs/operations/CHATBOT_RELIABILITY_REMEDIATION_2026-10-26.md
- [S182](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/SHARED_KNOWLEDGE_GUIDE.md) docs/operations/SHARED_KNOWLEDGE_GUIDE.md
- [S183](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/oral-exam.md) docs/oral-exam.md
- [S184](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/admin-workspace-2026-09-27.md) docs/reviews/admin-workspace-2026-09-27.md
- [S185](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/brand-spotlight-2026-09-27.md) docs/reviews/brand-spotlight-2026-09-27.md
- [S186](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/branded-loading-2026-09-30.md) docs/reviews/branded-loading-2026-09-30.md
- [S187](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/edupredict-whatif-2026-09-30.md) docs/reviews/edupredict-whatif-2026-09-30.md
- [S188](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/final-ui-quality-2026-09-27.md) docs/reviews/final-ui-quality-2026-09-27.md
- [S189](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/landing-motion-brief.md) docs/reviews/landing-motion-brief.md
- [S190](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/lecture-study-validation-2026-09-26.md) docs/reviews/lecture-study-validation-2026-09-26.md
- [S191](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/oral-exam-2026-09-28.md) docs/reviews/oral-exam-2026-09-28.md
- [S192](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/oral-exam-conversation-2026-09-30.md) docs/reviews/oral-exam-conversation-2026-09-30.md
- [S193](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/oral-exam-evaluation-2026-10-01.md) docs/reviews/oral-exam-evaluation-2026-10-01.md
- [S194](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/oral-exam-reliability-2026-09-30.md) docs/reviews/oral-exam-reliability-2026-09-30.md
- [S195](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/production-incidents-2026-09-30.md) docs/reviews/production-incidents-2026-09-30.md
- [S196](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/repository-review-2026-09-26.md) docs/reviews/repository-review-2026-09-26.md
- [S197](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/runtime-cors-2026-09-27.md) docs/reviews/runtime-cors-2026-09-27.md
- [S198](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/student-login-2026-09-27.md) docs/reviews/student-login-2026-09-27.md
- [S199](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/ui-refinement-2026-09-27.md) docs/reviews/ui-refinement-2026-09-27.md
- [S200](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/viewport-motion-2026-09-27.md) docs/reviews/viewport-motion-2026-09-27.md
- [S201](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/AUTH_SESSIONS_AND_GOOGLE.md) docs/security/AUTH_SESSIONS_AND_GOOGLE.md
- [S202](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/PHASE_0_1_BASELINE.md) docs/security/PHASE_0_1_BASELINE.md
- [S203](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/PHASE_0_1_IMPLEMENTATION_REPORT.md) docs/security/PHASE_0_1_IMPLEMENTATION_REPORT.md
- [S204](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/PHASE_0_OPERATIONAL_GATES_REPORT.md) docs/security/PHASE_0_OPERATIONAL_GATES_REPORT.md
- [S205](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/PHASE_0_REPOSITORY_GATES_FOLLOWUP.md) docs/security/PHASE_0_REPOSITORY_GATES_FOLLOWUP.md
- [S206](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/POSTGRESQL_TARGET_DECISION.md) docs/security/POSTGRESQL_TARGET_DECISION.md
- [S207](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/QUIZ_INDEPENDENT_PROVIDER.md) docs/security/QUIZ_INDEPENDENT_PROVIDER.md
