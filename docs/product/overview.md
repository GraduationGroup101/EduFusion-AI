# Project overview and scope

EduFusion AI integrates educational assistance and academic analytics behind an authenticated web workspace. It addresses the practical difficulty of moving between academic records, risk indicators, lecture transcripts, practice questions and oral revision. This is an engineering objective inferred from the implemented workflows; the repository does not establish the prevalence of these difficulties through a published user study.

The application contains a React browser interface, an Express gateway, PostgreSQL persistence, a Node worker and a Python Lecture Study engine. EduPredict, the university chatbot and LectureScribe are separately hosted integrations. Quiz generation has a separate provider contract. Oral Exam orchestration, grounding, progression, grading aggregation and transport are implemented in this repository and call external language and speech providers.

## Objectives and implemented boundaries

| Objective | Implemented behavior | Evidence status |
| --- | --- | --- |
| Make academic risk understandable | Student prediction, evidence views, isolated what-if plans and admin risk lists | Source verified; provider model not inspected |
| Reuse educational content | Owned lecture jobs, durable transcript cache, study memberships and local processing queue | Source verified; no live provider run in this audit |
| Support practice | Document quizzes, grounded lecture chat and quizzes, timed oral examination | Contracts and offline tests; educational effectiveness unverified |
| Protect access | Revocable cookie sessions, owner-scoped data and backend role checks | Source and regression tests |
| Operate releases cautiously | Guarded staging controller and protected migration adapters | Configuration and offline tests; current host state unverified |

The application is a learning aid. Risk outputs and generated assessments require qualified human interpretation. They are not validated institutional decisions or proof of learning outcomes. No accuracy, certification, uptime guarantee or production readiness conclusion follows from the presence of an interface or a passing mock-provider test.

## Stakeholders and roles

Students sign in with a student identifier and PIN or a linked Google identity. Their academic access derives from authenticated enrollment queries. Administrators have aggregate dashboard, clock, at-risk student and shared-knowledge management routes. An advisor value exists in app_users and can authenticate; dedicated advisor dashboards are not implemented in App.jsx, and admin endpoints reject advisors. Common authenticated tools may be usable by advisors subject to their individual ownership rules.

Independent learners are application accounts with role learner and a learner_profiles row. Google completion creates this profile without a students row or enrollment. Learners sign in with Google only; password login, password creation and unlinking the only Google identity are rejected. Their owner key uses the application-account namespace. Institutional students remain in students with owned enrollments and student-only prediction access. Optional student-ID/PIN signup is a separate email-verified workflow.

## Scope exclusions and recommendations

Model training for external EduPredict, university chatbot retrieval internals, transcription internals and independent quiz-provider internals are outside this checkout. Production infrastructure and records were not accessed. Payment systems, formal institutional identity verification, educational trials are not established here. Independent learner access is implemented; empirical educational evaluation and expanded advisor workflows remain recommendations, not an approved roadmap.

Evidence: [frontend/src/App.jsx](../../frontend/src/App.jsx), [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js), [backend/src/db/queries.js](../../backend/src/db/queries.js), [backend/src/routes/admin.js](../../backend/src/routes/admin.js).

[Documentation index](../README.md)
