# Introduction

## Background and motivation

University students handle several academic tasks at once. They follow their standing in each course, review recorded lectures, practice for quizzes and prepare for oral examinations. Each task usually lives in a different tool, so students repeat work and lose context when they move between them. Speech recognition and large language models now make it practical to transcribe a lecture, generate practice questions from course material and run spoken revision sessions.

We started EduFusion AI as a graduation project in the Computer Engineering Department of the Faculty of Engineering at the Islamic University of Gaza. We designed it as a general platform that any university or independent learner can use.

## Problem statement

University students track academic standing, review recorded lectures and prepare for exams with separate, disconnected tools. EduFusion AI combines these tasks in one bilingual platform.

A student needs to see early whether they are at academic risk and which changes would improve the outcome. The same student needs to turn a lecture video into a transcript and study notes, practice with questions generated from their own material, and rehearse spoken answers under time limits. An institution needs these tools to work in Arabic and English and to keep each student's academic records visible only to that student and to authorized staff.

## Objectives

| Objective | Implemented behavior | Verified by |
| --- | --- | --- |
| Make academic risk understandable | EduPredict risk predictions with evidence views, saved what-if plans that never change academic records, and administrator risk lists | Backend platform and public learner tests; prediction page and scenario tests |
| Turn lectures into study material | LectureScribe transcription with a durable transcript cache, visual study notes from a lecture video, and Lecture Study sections, concepts and grounded chat | Lecture library, visual notes and Lecture Study backend tests; visual notes and Lecture Study page tests |
| Support practice | Quiz Generator questions from uploaded documents with a selectable difficulty level and question language, lecture quizzes, and a timed ten-minute Oral Exam | Backend platform and quiz parsing tests; Quiz Generator page tests; Oral Exam backend test suite |
| Protect access | Revocable cookie sessions, owner-scoped data and server-side role checks for students, independent learners and administrators | Authentication, Google sign-in, public learner and service credential tests |
| Release safely | Continuous integration (CI) on every push, a guarded staging controller and protected migration adapters | CI workflow; protected migration tests |

EduFusion is a learning aid; risk estimates and generated questions support, and do not replace, academic judgment.

## Scope

This report documents EduFusion AI at commit `14d0063` (29 October 2026).

The main repository contains a React browser interface, an Express gateway, PostgreSQL persistence, a Node worker and a Python Lecture Study engine. EduPredict, LectureScribe, the Quiz Generator and the university chatbot run as separately deployed EduFusion services behind the gateway. The team develops each of these services in its own repository, and this report documents how the gateway integrates them. Oral Exam orchestration, grounding, progression, grading and transport live in the main repository and call third-party language-model and speech APIs. Other third-party APIs are Google OAuth for sign-in, YouTube as the lecture video source and email delivery for registration codes.

### Users and roles

- University-enrolled students sign in with a student identifier and PIN or with a linked Google account. Their academic access follows from their course enrollments.
- Students can also register with a student identifier and PIN after they verify their email address with a six-digit code.
- Independent learners create an account with Google and sign in with Google only. Their account has a learner profile but no student record, enrollment or academic prediction. Daily usage limits apply to the costly tools.
- Administrators use the aggregate dashboard, the academic clock, the at-risk student lists and shared chatbot knowledge.
- Advisors can sign in and use the common study tools. Dedicated advisor dashboards are planned future work (see Conclusion and future work).

### Out of scope

- The internal pipelines of the EduFusion services (EduPredict model training, chatbot retrieval, LectureScribe transcription and note generation, and Quiz Generator question generation). Their own repositories document them.
- Operation of production infrastructure and production data.
- Payment processing and formal institutional identity verification.
- Controlled studies of learning outcomes.
- Advisor dashboards and advisor intervention workflows, which are future work.

## Intended audience

This report describes the design, implementation and testing of EduFusion AI for the graduation committee, and serves as a reference for developers who maintain the system. Students, independent learners and administrators can use the user guides in the appendices without reading the technical chapters.

## Report organization

Chapter 1 is this Introduction. Chapter 2 covers background and related work, and Chapter 3 states the requirements and use cases. Chapter 4 describes the project methodology. Chapters 5 to 8 present the system architecture and technology, the architecture decisions, the data architecture and the HTTP API. Chapter 9 covers registration and learner access, and Chapter 10 the Oral Exam WebSocket protocol. Chapter 11 covers security, privacy and threat assessment. Chapters 12 to 17 describe the modules: EduPredict, LectureScribe transcription and the Quiz Generator, LectureScribe visual study notes, the Academic Chatbot, Lecture Study and Oral Exam. Chapter 18 describes the frontend, and Chapter 19 the runtime interaction sequences. Chapter 20 covers deployment, operations and recovery, and Chapter 21 testing, results and limitations. Chapter 22 gives the conclusion and future work. Appendices A to D are the student guide, the independent learner guide, the administrator guide and the Arabic user guide. Appendix E covers developer onboarding and repository structure. Appendices F to J give the database schema dictionary, the migration inventory, the HTTP endpoint inventory, the configuration variable reference and the test file inventory. Appendix K is the requirements traceability matrix, Appendix L the glossary, and Appendix M the source file index and build record.

Sources: [App routes](../../frontend/src/App.jsx), [Google sign-in](../../backend/src/routes/authGoogle.js), [database queries](../../backend/src/db/queries.js), [administrator routes](../../backend/src/routes/admin.js), [Quiz Generator gateway](../../backend/src/routes/questionGenerator.js), [visual notes gateway](../../backend/src/routes/lectureVisual.js), [platform tests](../../backend/test/platform.test.js), [public learner tests](../../backend/test/publicLearner.test.js), [CI workflow](../../.github/workflows/ci.yml).

[Documentation index](../README.md)
