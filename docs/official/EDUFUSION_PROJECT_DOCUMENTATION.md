# EduFusion AI Complete Technical Documentation

## Document information

|  |  |
| --- | --- |
| **Document title** | EduFusion AI – Complete Technical Documentation|
| **Version** | 1.0|
| **Date of issue** | 29 October 2026 |
| **Status** | Final – submitted for committee evaluation |
| **Prepared by** | Abdullah Saeed Fsafis, Abdullah Mohammed Shehata, Ahmed Noaman Kalloub, Basem Hamdi Daqarem, Nizar Yousef Alqerem|
| **Supervised by** | Prof. Wesam Ashour|
| **Issuing organization** | Computer Engineering Department, Faculty of Engineering, Islamic University of Gaza |
| **Distribution** | Graduation Project committee and Computer Engineering Department |
| **Source baseline** | Commit 14d0063 of GraduationGroup101/EduFusion-AI (Appendix M) |

## Revision history

| Version | Date | Author(s) | Description of change |
| --- | --- | --- | --- |
| 1.0 | 29 October 2026 | EduFusion AI team | First issued version, submitted to the Graduation Project committee |

## Abstract

University students track their academic standing, review recorded lectures and prepare for exams with separate, disconnected tools. EduFusion AI combines these tasks in one authenticated, bilingual (Arabic and English) web platform. EduPredict estimates a student's academic risk from submissions and scores, and lets the student test what-if plans without changing academic records. LectureScribe transcribes YouTube lectures and turns a full lecture video into visual study notes: the lecturer's explanation placed beside the slides being explained, lettered to match the text, with key takeaways, review questions and a downloadable PDF. The Quiz Generator builds multiple-choice, true/false and essay questions from an uploaded document; students choose a difficulty level (Easy, Medium or Hard) and the question language, and answer the questions in an interactive practice view. Lecture Study adds grounded lecture chat and quizzes, the Academic Chatbot answers university and course questions, and the Oral Exam provides adaptive ten-minute voice practice with criterion-based feedback. The platform uses a React frontend, an Express gateway that enforces sessions, ownership and usage limits, and PostgreSQL, with the AI modules deployed as separate EduFusion services. Chapter 21 reports the automated test results at the documented baseline and the live functional evaluations of the Quiz Generator and the Oral Exam. Prediction accuracy and educational impact have not yet been evaluated with students; Chapter 4 describes the planned evaluation.

**Keywords:** academic risk prediction, lecture transcription, visual study notes, question generation, oral assessment, bilingual e-learning

## الملخص

يتابع طلاب الجامعات وضعهم الأكاديمي ويراجعون المحاضرات المسجّلة ويستعدّون للاختبارات بأدوات متفرّقة لا يربط بينها شيء. تجمع منصة EduFusion AI هذه المهام في منصة ويب واحدة ثنائية اللغة (العربية والإنجليزية) تتطلب تسجيل الدخول. تقدّر أداة EduPredict مستوى الخطر الأكاديمي للطالب من تسليماته ودرجاته، وتتيح له تجربة خطط «ماذا لو» دون تغيير سجلّه الأكاديمي. وتحوّل أداة LectureScribe محاضرات YouTube إلى نص مكتوب، وتحوّل فيديو المحاضرة كاملًا إلى ملاحظات دراسية مرئية: شرح المحاضِر بجانب الشرائح التي يشرحها، مع أحرف تربط كل نقطة بالنص المقابل، وأهم الخلاصات، وأسئلة مراجعة، وملف PDF قابل للتنزيل. ويولّد «مولّد الاختبارات» أسئلة اختيار من متعدد وصح وخطأ وأسئلة مقالية من ملف يرفعه الطالب، ويختار الطالب مستوى الصعوبة (سهل أو متوسط أو صعب) ولغة الأسئلة، ثم يجيب عنها في وضع تدريب تفاعلي. وتضيف أداة Lecture Study محادثة واختبارات مبنية على نص المحاضرة، ويجيب المساعد الأكاديمي عن أسئلة الجامعة والمقررات، ويوفّر الامتحان الشفوي تدريبًا صوتيًا تكيّفيًا مدته عشر دقائق مع تقييم مبني على معايير. يعرض الفصل 21 نتائج الاختبارات الآلية والتقييم الوظيفي الحي لمولّد الاختبارات والامتحان الشفوي، ويصف الفصل 4 خطة تقييم الأثر التعليمي مع الطلاب.

## Contents

- [1 Introduction](#1-introduction)
- [2 Background and related work](#2-background-and-related-work)
- [3 Requirements and use cases](#3-requirements-and-use-cases)
- [4 Project methodology](#4-project-methodology)
- [5 System architecture and technology](#5-system-architecture-and-technology)
- [6 Architecture decisions](#6-architecture-decisions)
- [7 Data architecture: ownership and lifecycle](#7-data-architecture-ownership-and-lifecycle)
- [8 HTTP API: authentication and contracts](#8-http-api-authentication-and-contracts)
- [9 Registration and learner access](#9-registration-and-learner-access)
- [10 Oral Exam WebSocket protocol](#10-oral-exam-websocket-protocol)
- [11 Security, privacy and threat assessment](#11-security-privacy-and-threat-assessment)
- [12 EduPredict: academic risk prediction](#12-edupredict-academic-risk-prediction)
- [13 LectureScribe transcription and the Quiz Generator](#13-lecturescribe-transcription-and-the-quiz-generator)
- [14 LectureScribe visual study notes: from lecture video to illustrated notes](#14-lecturescribe-visual-study-notes-from-lecture-video-to-illustrated-notes)
- [15 Academic Chatbot](#15-academic-chatbot)
- [16 Lecture Study: local retrieval and practice](#16-lecture-study-local-retrieval-and-practice)
- [17 Oral Exam: adaptive voice practice and scoring](#17-oral-exam-adaptive-voice-practice-and-scoring)
- [18 Frontend: routing, state and accessibility](#18-frontend-routing-state-and-accessibility)
- [19 Runtime interaction sequences](#19-runtime-interaction-sequences)
- [20 Deployment, operations and recovery](#20-deployment-operations-and-recovery)
- [21 Testing, results and limitations](#21-testing-results-and-limitations)
- [Appendix A: Student guide (university-enrolled)](#appendix-a-student-guide-university-enrolled)
- [Appendix B: Independent learner guide](#appendix-b-independent-learner-guide)
- [Appendix C: Administrator guide](#appendix-c-administrator-guide)
- [Appendix D: Arabic user guide (دليل المستخدم باللغة العربية)](#appendix-d-arabic-user-guide-دليل-المستخدم-باللغة-العربية)
- [Appendix E: Developer onboarding and repository structure](#appendix-e-developer-onboarding-and-repository-structure)
- [Appendix F: Database schema dictionary](#appendix-f-database-schema-dictionary)
- [Appendix G: Migration inventory](#appendix-g-migration-inventory)
- [Appendix H: HTTP endpoint inventory](#appendix-h-http-endpoint-inventory)
- [Appendix I: Configuration variable reference](#appendix-i-configuration-variable-reference)
- [Appendix J: Test file inventory](#appendix-j-test-file-inventory)
- [Appendix K: Requirements traceability matrix](#appendix-k-requirements-traceability-matrix)
- [Appendix L: Glossary](#appendix-l-glossary)

## 1 Introduction

### 1.1 Background and motivation

University students handle several academic tasks at once. They follow their standing in each course, review recorded lectures, practice for quizzes and prepare for oral examinations. Each task usually lives in a different tool, so students repeat work and lose context when they move between them. Speech recognition and large language models now make it practical to transcribe a lecture, generate practice questions from course material and run spoken revision sessions.

We started EduFusion AI as a graduation project in the Computer Engineering Department of the Faculty of Engineering at the Islamic University of Gaza. We designed it as a general platform that any university or independent learner can use.

### 1.2 Problem statement

University students track academic standing, review recorded lectures and prepare for exams with separate, disconnected tools. EduFusion AI combines these tasks in one bilingual platform.

A student needs to see early whether they are at academic risk and which changes would improve the outcome. The same student needs to turn a lecture video into a transcript and study notes, practice with questions generated from their own material, and rehearse spoken answers under time limits. An institution needs these tools to work in Arabic and English and to keep each student's academic records visible only to that student and to authorized staff.

### 1.3 Objectives

| Objective | Implemented behavior | Verified by |
| --- | --- | --- |
| Make academic risk understandable | EduPredict risk predictions with evidence views, saved what-if plans that never change academic records, and administrator risk lists | Backend platform and public learner tests; prediction page and scenario tests |
| Turn lectures into study material | LectureScribe transcription with a durable transcript cache, visual study notes from a lecture video, and Lecture Study sections, concepts and grounded chat | Lecture library, visual notes and Lecture Study backend tests; visual notes and Lecture Study page tests |
| Support practice | Quiz Generator questions from uploaded documents with a selectable difficulty level and question language, lecture quizzes, and a timed ten-minute Oral Exam | Backend platform and quiz parsing tests; Quiz Generator page tests; Oral Exam backend test suite |
| Protect access | Revocable cookie sessions, owner-scoped data and server-side role checks for students, independent learners and administrators | Authentication, Google sign-in, public learner and service credential tests |
| Release safely | Continuous integration (CI) on every push, a guarded staging controller and protected migration adapters | CI workflow; protected migration tests |

EduFusion is a learning aid; risk estimates and generated questions support, and do not replace, academic judgment.

### 1.4 Scope

This report documents EduFusion AI at commit `14d0063` (29 October 2026).

The main repository contains a React browser interface, an Express gateway, PostgreSQL persistence, a Node worker and a Python Lecture Study engine. EduPredict, LectureScribe, the Quiz Generator and the university chatbot run as separately deployed EduFusion services behind the gateway. The team develops each of these services in its own repository, and this report documents how the gateway integrates them. Oral Exam orchestration, grounding, progression, grading and transport live in the main repository and call third-party language-model and speech APIs. Other third-party APIs are Google OAuth for sign-in, YouTube as the lecture video source and email delivery for registration codes.

#### 1.4.1 Users and roles

- University-enrolled students sign in with a student identifier and PIN or with a linked Google account. Their academic access follows from their course enrollments.
- Students can also register with a student identifier and PIN after they verify their email address with a six-digit code.
- Independent learners create an account with Google and sign in with Google only. Their account has a learner profile but no student record, enrollment or academic prediction. Daily usage limits apply to the costly tools.
- Administrators use the aggregate dashboard, the academic clock, the at-risk student lists and shared chatbot knowledge.
- Advisors can sign in and use the common study tools. Dedicated advisor dashboards are planned future work (see Conclusion and future work).

#### 1.4.2 Out of scope

- The internal pipelines of the EduFusion services (EduPredict model training, chatbot retrieval, LectureScribe transcription and note generation, and Quiz Generator question generation). Their own repositories document them.
- Operation of production infrastructure and production data.
- Payment processing and formal institutional identity verification.
- Controlled studies of learning outcomes.
- Advisor dashboards and advisor intervention workflows, which are future work.

### 1.5 Intended audience

This report describes the design, implementation and testing of EduFusion AI for the graduation committee, and serves as a reference for developers who maintain the system. Students, independent learners and administrators can use the user guides in the appendices without reading the technical chapters.

### 1.6 Report organization

Chapter 1 is this Introduction. Chapter 2 covers background and related work, and Chapter 3 states the requirements and use cases. Chapter 4 describes the project methodology. Chapters 5 to 8 present the system architecture and technology, the architecture decisions, the data architecture and the HTTP API. Chapter 9 covers registration and learner access, and Chapter 10 the Oral Exam WebSocket protocol. Chapter 11 covers security, privacy and threat assessment. Chapters 12 to 17 describe the modules: EduPredict, LectureScribe transcription and the Quiz Generator, LectureScribe visual study notes, the Academic Chatbot, Lecture Study and Oral Exam. Chapter 18 describes the frontend, and Chapter 19 the runtime interaction sequences. Chapter 20 covers deployment, operations and recovery, and Chapter 21 testing, results and limitations. Chapter 22 gives the conclusion and future work. Appendices A to D are the student guide, the independent learner guide, the administrator guide and the Arabic user guide. Appendix E covers developer onboarding and repository structure. Appendices F to J give the database schema dictionary, the migration inventory, the HTTP endpoint inventory, the configuration variable reference and the test file inventory. Appendix K is the requirements traceability matrix, Appendix L the glossary, and Appendix M the source file index and build record.

## 2 Background and related work

This chapter reviews five published university deployments that address the educational problems EduFusion targets: early-warning analytics, lecture transcription, conversational student support, AI-assisted question writing and oral assessment. It first summarizes the technical background that EduFusion builds on. It then compares each deployment with EduFusion and closes with the research gap that the project addresses.

We checked each case against its original publication or institutional report. The selection is purposive rather than a systematic review, so it does not establish that a feature is new worldwide. No external effect size, satisfaction percentage, cost figure or agreement statistic in this chapter is an EduFusion measurement or an expected EduFusion outcome. Chapter 4 describes how the team plans to measure EduFusion's own educational effect.

### 2.1 Technical background

#### 2.1.1 Large language models

A large language model (LLM) is a neural network trained on large text collections to predict and generate text. Given instructions and context, an LLM can answer questions, summarize material, write questions and judge answers against criteria. EduFusion uses hosted LLM APIs from third parties, Groq and OpenRouter, and the Lecture Study engine can run a local model. LLM output can be fluent but wrong, so EduFusion constrains it with source material, strict JSON schemas and validation in the gateway.

#### 2.1.2 Retrieval-augmented generation

Retrieval-augmented generation (RAG) combines a retriever with a generator [1]. The retriever finds the passages most relevant to a question in a document collection. The generator then writes an answer conditioned on those passages, which grounds the answer in known sources and lets the system cite them. The EduFusion chatbot service splits uploaded documents into chunks, embeds them and ranks them with dense vector search combined with BM25 keyword ranking. Lecture Study applies the same idea to a saved lecture transcript and accepts only citations to the retrieved chunks.

#### 2.1.3 Speech-to-text and text-to-speech

Speech-to-text (STT), also called automatic speech recognition, converts spoken audio into text. Whisper is a widely used STT model trained on a large multilingual audio collection [2]. The team's LectureScribe service uses Faster-Whisper, an optimized Whisper implementation, to transcribe Arabic and English lectures. Text-to-speech (TTS) converts text into synthetic speech. The Oral Exam module uses ElevenLabs, a third-party API, for real-time STT of student answers and for TTS of the examiner's questions.

#### 2.1.4 Academic risk classification

Early-warning systems treat academic risk as a classification problem: given a student's records so far, estimate the probability that the student will fail or withdraw. The Open University Learning Analytics Dataset (OULAD) is a public dataset of student demographics, registrations, assessment results and virtual learning environment (VLE) activity built for this kind of research [3]. The team's EduPredict service trains a gradient-boosted decision tree classifier (LightGBM) on OULAD snapshots taken at several points in a course. It reports a risk probability, a risk level (low, medium or high) and explanations of the main risk signals.

#### 2.1.5 Question generation with controlled difficulty

Automatic question generation (AQG) creates assessment items from source text. Kurdi et al. [4] reviewed 93 AQG papers published between 2015 and early 2019. They found little work on generating questions of controlled difficulty, and they called for better experimental reporting and harmonized evaluation metrics. LLMs make generation easier, but the difficulty of a generated item still has to be measured rather than assumed. The EduFusion Quiz Generator lets the student choose a difficulty level (Easy, Medium or Hard); the [Quiz Generator chapter](../../docs/ai/lecturescribe-and-question-generator.md) describes how the gateway validates and forwards this choice.

### 2.2 Case 1: StudentAnalyse (Czech Technical University)

**Reported results.** The Open University reports that the Faculty of Mechanical Engineering at the Czech Technical University (CTU) used StudentAnalyse with tutor interventions from 2015/16 to 2018/19 [5]. The historical first-year dropout and failure rate of 37% fell to 19% after the system was introduced. The university attributes 422 additional continuing students and CZK 27.9 million in funding income to the deployment. The underlying model was developed on 994 students in 2013/14 and verified on 917 students in 2014/15 [6]. This is an institutional impact account rather than a randomized trial, so it does not separate the effect of prediction from that of advising or cohort changes.

**Comparison with EduFusion.** Like StudentAnalyse, EduPredict estimates each student's academic risk from assessment and engagement evidence and presents it for human interpretation. Unlike the CTU deployment, EduFusion has no tutor intervention workflow and no recorded retention outcomes, and its model is trained on OULAD rather than on the university's own records. EduFusion adds what-if scenarios: a student can test a study plan, such as a higher assessment score, and see a hypothetical prediction that is stored separately and never changes academic records.

### 2.3 Case 2: ClassTranscribe (University of Illinois)

**Reported results.** Angrave et al. [7] describe three engineering courses that used ClassTranscribe, a system for searchable captioned video, transcripts and links to moments in a video. In a computer science course of 271 students, lowest-quartile performance was 3.3 percentile points higher than in earlier semesters. In separate surveys, 77% of 206 respondents found the system useful for exam preparation and 96% of 239 respondents recommended its continued use. The comparison is historical and the course also changed its teaching format, so the results do not isolate the effect of the tool.

**Comparison with EduFusion.** Like ClassTranscribe, LectureScribe gives students text transcripts of recorded lectures. Unlike ClassTranscribe, EduFusion does not yet provide course-wide search, timestamp deep links or instructor analytics, and it has no published accessibility evaluation. EduFusion extends transcript access with [visual study notes](../../docs/ai/visual-study-notes.md), which pair lettered slide frames with the lecturer's explanation, key takeaways and review questions, exportable as PDF. It also links each saved lecture to Lecture Study chat with citations, lecture quizzes and oral-exam practice.

### 2.4 Case 3: Pounce (Georgia State University)

**Reported results.** Page and Gehlbach [8] report a 2016 randomized field trial of Pounce, a text-message assistant that sent personalized admissions reminders, answered questions and escalated difficult cases to staff. Among 7,489 admitted students, the 1,948 students who had already committed to Georgia State University enrolled on time 3.3 percentage points more often than the control group. The effect for students who had not committed was close to zero. The intervention combined outreach, answers and staff support, so it does not isolate the effect of the chat interface.

**Comparison with EduFusion.** Like Pounce, the EduFusion Academic Chatbot answers students' questions in natural language at any time. Unlike Pounce, the chatbot answers only when asked: it sends no outbound messages, tracks no admissions tasks and has no staff handoff. EduFusion adds RAG answers grounded in university documents and the student's own uploaded documents, and it answers questions about a student's academic standing from records that the student is authorized to read.

### 2.5 Case 4: AI-assisted questions (University of British Columbia)

**Reported results.** Al-Najafi et al. [9] report a participant-blinded randomized trial at the University of British Columbia (UBC), conducted on 8 and 9 December 2024. It randomized 258 first-year medical students, 127 to an AI-generated exam and 131 to a student-written exam, each with 112 formative open-resource items written to the same objectives. ChatGPT generated the AI-assisted items and Gemini validated them. Preparation took 4.2 minutes per item with AI assistance and 19.6 minutes without, about 79% less time. AI-assisted items discriminated slightly less well between stronger and weaker students (0.19 versus 0.25). The trial was registered retrospectively on ClinicalTrials.gov (NCT07481162, 18 March 2026), and its low-stakes setting limits conclusions about summative exams.

**Comparison with EduFusion.** Like the UBC workflow, the Quiz Generator uses an LLM to write multiple-choice questions from source material. Unlike the UBC workflow, EduFusion has no curriculum-matched human review or second-model validation step; students practice directly with the generated items. The page sends the selected difficulty level, and level-aware generation in the Quiz Generator service is planned work. EduFusion adds self-service generation from a student's own PDF, DOCX, TXT or PPTX file, with multiple-choice, true/false and essay questions, a chosen question language and an interactive practice view.

### 2.6 Case 5: Viva (NYU Stern)

**Reported results.** Ipeirotis and Rizakos [10] report voice-based oral assessments in two undergraduate cohorts at NYU Stern: 36 students in Fall 2025 and 37 in Spring 2026. A council of three LLMs graded each interview through deliberation, with rules for human audit. Perfect agreement pooled across five rubric dimensions rose from 29% to 74% in Fall and from 49% to 86% in Spring. These figures measure agreement between models, not the share of correctly graded students. The marginal grading cost was under one dollar per exam, excluding the voice subscription, authoring and human review, and formal blinded expert validation remains future work.

**Comparison with EduFusion.** Like Viva, the EduFusion Oral Exam asks spoken questions, follows up on answers and grades from the transcript. Unlike Viva, EduFusion uses one examiner model with criteria derived from the source material and a deterministic score calculation, and the team has not yet measured agreement with expert graders. EduFusion adds self-service ten-minute practice in English or Arabic on the student's own uploaded material or saved lecture, and the session resumes after a dropped connection.

### 2.7 Summary of the reviewed systems

| System | Need addressed | Shared with EduFusion | EduFusion addition |
| --- | --- | --- | --- |
| StudentAnalyse | Early warning of academic risk | Risk estimate from assessment and engagement evidence | What-if scenarios kept separate from academic records |
| ClassTranscribe | Access to recorded lectures | Lecture transcripts | Visual study notes, lecture chat, quizzes and oral practice |
| Pounce | Student support by conversation | Natural-language answers to student questions | Document-grounded answers and owner-scoped academic standing |
| UBC trial | Faster question writing | LLM-generated multiple-choice questions | Self-service generation with difficulty and language choice |
| Viva | Scalable oral assessment | Spoken questions with transcript-based grading | Ten-minute bilingual practice that resumes after disconnection |

### 2.8 Research gap and project contribution

The reviewed systems each address one need in isolation: risk prediction (StudentAnalyse), lecture access (ClassTranscribe), enrollment messaging (Pounce), question authoring (UBC trial) or oral grading (Viva). None of the five combines these in one bilingual (Arabic and English) platform where a student moves from a risk explanation to lecture notes, generated practice and voice-based oral revision on the same material. EduFusion contributes (1) an integrated learner workflow across six modules, (2) Arabic and English interfaces and generation, (3) source-grounded lecture quizzes and oral-exam criteria, and (4) isolated what-if risk scenarios that never alter academic records.

These are engineering contributions. Their effect on learning, retention or attainment has not yet been measured; Chapter 4 sets out the planned evaluation.

### 2.9 Academic references

[1] P. Lewis et al., "Retrieval-augmented generation for knowledge-intensive NLP tasks," in Proc. Advances in Neural Information Processing Systems (NeurIPS), 2020, arXiv:2005.11401. [Online]. Available: https://arxiv.org/abs/2005.11401

[2] A. Radford, J. W. Kim, T. Xu, G. Brockman, C. McLeavey, and I. Sutskever, "Robust speech recognition via large-scale weak supervision," in Proc. 40th Int. Conf. Machine Learning (ICML), 2023, arXiv:2212.04356. [Online]. Available: https://arxiv.org/abs/2212.04356

[3] J. Kuzilek, M. Hlosta, and Z. Zdrahal, "Open University Learning Analytics dataset," Scientific Data, vol. 4, Art. no. 170171, 2017, doi: 10.1038/sdata.2017.171.

[4] G. Kurdi, J. Leo, B. Parsia, U. Sattler, and S. Al-Emari, "A systematic review of automatic question generation for educational purposes," Int. J. Artif. Intell. Educ., vol. 30, no. 1, pp. 121–204, 2020, doi: 10.1007/s40593-019-00186-y.

[5] The Open University, "Using predictive learning analytics to improve student retention," Computing Research impact case. Accessed: Oct. 29, 2026. [Online]. Available: https://computing-research.open.ac.uk/impact-cases/using-predictive-learning-analytics-to-improve-student-retention/

[6] Z. Zdrahal, M. Hlosta, and J. Kuzilek, "Analysing performance of first year engineering students," presented at the Data Literacy for Learning Analytics Workshop, LAK 2016, updated author manuscript. Accessed: Oct. 29, 2026. [Online]. Available: https://oro.open.ac.uk/58597/1/5FS-pub-final.pdf

[7] L. Angrave et al., "Improving student accessibility, equity, course performance, and lab skills: How introduction of ClassTranscribe is changing engineering education at the University of Illinois," in Proc. 2020 ASEE Virtual Annual Conf. Content Access, 2020, doi: 10.18260/1-2--34796.

[8] L. C. Page and H. Gehlbach, "How an artificially intelligent virtual assistant helps students navigate the road to college," AERA Open, vol. 3, no. 4, pp. 1–12, 2017, doi: 10.1177/2332858417749220.

[9] D. Al-Najafi et al., "Psychometric performance and student perceptions of AI- versus student-generated multiple-choice questions: A single-center randomized controlled trial," BMC Med. Educ., vol. 26, Art. no. 1376, 2026, doi: 10.1186/s12909-026-09671-0.

[10] P. Ipeirotis and K. Rizakos, "Scalable and personalized oral assessments using voice AI," arXiv:2603.18221v3, Jul. 2026, author manuscript associated with Commun. ACM, doi: 10.1145/3831714. [Online]. Available: https://arxiv.org/abs/2603.18221v3

## 3 Requirements and use cases

The team defined the following functional requirements from the project objectives and verified each against the implementation and its tests.

### 3.1 Terms

- **EduFusion services** are the components the team builds: the gateway, EduPredict, LectureScribe, the Quiz Generator and the university chatbot. Each service other than the gateway has its own repository and deployment.
- **Third-party APIs** are external services that EduFusion calls: Google OAuth, YouTube, ElevenLabs, Groq, OpenRouter, other hosted language-model APIs and email delivery.

### 3.2 Functional requirements

| ID | Functional requirement | Acceptance criteria |
| --- | --- | --- |
| FR-001 | Authenticate existing accounts | Staff sign in with a password and students with a PIN; inactive accounts are rejected after credential verification |
| FR-002 | Manage Google identity | Google learner signup and linking of an existing account, both behind a feature switch; learners cannot unlink their only Google identity |
| FR-003 | Revoke sessions | A user signs out of the current session, another of their own sessions or all devices; no user can revoke another user's session |
| FR-004 | Show the actual academic prediction | Only for the student's own enrollment; served from the same-day cache or a read-only EduPredict request |
| FR-005 | Evaluate a what-if scenario | One saved scenario per enrollment; stale or invalid evidence is rejected; a scenario never changes academic records |
| FR-006 | Administer academic time | Administrators only; clock tick and reset are idempotent; a failed prediction refresh after a committed clock change returns a warning |
| FR-007 | Answer academic and general questions | The gateway answers academic questions from the student's own records; general questions go to the university chatbot service |
| FR-008 | Transcribe a lecture | One HTTPS YouTube video link per request; each account gets its own access record; a compatible stored transcript is reused |
| FR-009 | Generate questions from a document | Nonempty PDF, DOCX, TXT or PPTX upload of at most 4 MiB; 0 to 10 questions per type, at least one in total |
| FR-010 | Study a lecture | Separate learning store with worker jobs, grounded chat, quizzes, attempts and recommendations |
| FR-011 | Conduct oral practice | Prepare a source, start a fixed ten-minute deadline, connect over a cookie-authenticated WebSocket, store every turn and give final feedback |
| FR-012 | Manage shared knowledge | Available when chatbot account identity is enabled; administrators upload shared documents and signed-in users read them |
| FR-013 | Give independent learners study tools without academic data | Learner accounts have no academic records or prediction access; per-learner and shared daily budgets apply to costly tools |
| FR-014 | Register a student with email verification | Optional student-ID signup verifies the email address with a six-digit code before it creates the student and enrollment |
| FR-015 | Create visual study notes from a lecture video | A signed-in user submits one HTTPS YouTube video and a lecture language (auto, ar or en); LectureScribe returns the lecturer's explanation beside the slides, lettered to match the text, with takeaways, review questions and a PDF; each user sees only their own lectures |
| FR-016 | Choose the difficulty and language of generated questions | The Quiz Generator page lets students choose a difficulty level (Easy, Medium or Hard; default Medium) and a question language (Same as file, Arabic or English); the gateway accepts only easy, medium or hard and auto, ar or en; the page shows an interactive practice view when the questions parse |

Difficulty selection applies to the Quiz Generator (document upload) only; lecture-transcript quizzes and Lecture Study quizzes do not take a difficulty level at this baseline.

### 3.3 Non-functional requirements

| ID | Non-functional requirement | How the system meets it |
| --- | --- | --- |
| NFR-001 | Enforce account and owner boundaries on the server | Every module checks ownership on the server; negative-access tests cover each module |
| NFR-002 | Bound request sizes and waits | JSON bodies are limited to 128 KiB; each module sets its own upload limit and service time budget |
| NFR-003 | Keep state across browser reconnects | Sessions, scenarios, lecture jobs and Oral Exam state are stored in PostgreSQL; deployment durability depends on database backups |
| NFR-004 | Offer English and Arabic interfaces | Translation dictionaries with right-to-left direction handling; the visual study notes section labels are English only at this baseline |
| NFR-005 | Preserve academic records during simulations | Scenarios are stored as separate JSON with revision and evidence conflict checks |
| NFR-006 | Release only reviewed code | Deployment requires a successful push CI run for the exact commit and an immutable image check |
| NFR-007 | Keep the documentation reproducible | A pinned baseline commit, generated inventories and a reproducible export script |

### 3.4 Use cases

#### 3.4.1 UC-01 Student sign-in

- **Actor:** University-enrolled student.
- **Trigger:** The student opens /login.
- **Main flow:** The student enters a student identifier and PIN. The server validates the credentials, checks that the account is active and creates a session. The workspace requests /auth/me before it shows protected content.
- **Exceptions:** Invalid credentials return 401. A database or account-service failure shows a separate unavailable state. If the session lookup times out, the workspace keeps the restored session and does not sign the student out.

#### 3.4.2 UC-02 Google registration

- **Actor:** Independent learner.
- **Trigger:** The learner selects Google signup while it is enabled.
- **Main flow:** The server verifies the Google identity and holds a pending profile. It then creates the learner account, the learner profile and the Google identity in one transaction. The account has no academic enrollment.
- **Exceptions:** A student whose Google account is already linked signs in through that identity. Optional student registration is a separate flow: the student proves email ownership with a six-digit code, and a restricted database function then creates the student and enrollment.

#### 3.4.3 UC-03 What-if plan

- **Actor:** University-enrolled student.
- **Trigger:** The student opens EduPredict for one of their enrollments.
- **Main flow:** The student inspects the actual evidence, saves simulated changes and requests a hypothetical prediction. The gateway verifies ownership and evidence freshness and calls the EduPredict scenario endpoint. It stores the result only if the scenario revision and the academic evidence are still current. The student can adopt the plan as a personal plan or delete the scenario.
- **Exceptions:** Stale or invalid evidence is rejected. The endpoint for applying a scenario to actual records returns 403, so a scenario never changes academic records.

#### 3.4.4 UC-04 Lecture practice

- **Actor:** Student or independent learner.
- **Trigger:** The user submits a YouTube lecture on the LectureScribe page.
- **Main flow:** The page polls the saved job and opens the stored transcript. The user then studies the lecture with lecture chat, quizzes or Oral Exam. Reusing a lecture that another account already processed still creates or checks this account's own access record.
- **Exceptions:** Removing a study membership removes the user's access and personal study items. The record that the source was saved remains.

#### 3.4.5 UC-05 Administrator clock operation

- **Actor:** Administrator.
- **Trigger:** The administrator advances or resets the academic clock.
- **Main flow:** The administrator inspects the risk lists and the current clocks. The page sends an idempotency key with each clock change. The gateway commits the change and refreshes predictions.
- **Exceptions:** If the prediction refresh fails after the clock update succeeds, the clock change stays committed and the response carries warnings. Repeating a request with the same key does not advance the clock twice.

#### 3.4.6 UC-06 Oral Exam recovery

- **Actor:** Student or independent learner.
- **Trigger:** The connection drops during a started Oral Exam.
- **Main flow:** The browser reconnects with the session identifier and, when it has one, its connection capability and a higher attempt number. The newest connection takes over the session, and the server rejects writes from the old connection. The exam continues with the original deadline and the stored progression; it does not restart the ten minutes.
- **Exceptions:** A report retry is available only after the exam has ended.

#### 3.4.7 UC-07 Visual study notes

- **Actor:** Student or independent learner.
- **Trigger:** The user pastes a YouTube lecture link in the Visual study notes section of the LectureScribe page.
- **Main flow:** The user chooses the lecture language (Detect automatically, Arabic or English) and selects Make visual notes. The list shows the stage each lecture has reached: downloading the video, writing out what the lecturer says, finding the slides, matching the speech to the slides, planning the explanation, explaining each slide, saving the notes and printing the PDF. While work is in progress, the list refreshes every six seconds. When the status is Ready, Open notes opens the notes reader in a new tab, and the user can download the PDF.
- **Exceptions:** A stopped lecture can be retried with Try again. A lecture can be cancelled while it is queued or awaiting approval; the Cancel button appears only in those states. An invalid link returns 400. A LectureScribe outage shows a temporary-unavailability message. For independent learners, daily budgets apply to creating, retrying and opening notes.

#### 3.4.8 UC-08 Quiz generation with difficulty

- **Actor:** Student or independent learner.
- **Trigger:** The user opens the Quiz Generator page and chooses a document.
- **Main flow:** The user uploads a PDF, DOCX, TXT or PPTX file of at most 4 MiB and sets the number of multiple-choice, true/false and essay questions. The user moves the Difficulty slider to Easy, Medium or Hard and chooses the question language, then selects the Generate button, which shows the total count (for example, Generate 13 Questions). The gateway validates the request and forwards the file, counts, difficulty and language to the Quiz Generator service. The page shows the generated questions in an interactive practice view. Multiple-choice and true/false answers are checked in the browser, and essay questions show a model answer for comparison.
- **Exceptions:** A missing, empty or unsupported file returns 400, and a file over 4 MiB returns 413. A request with no questions, or with a difficulty or language value outside the allowed lists, returns 400 before any call to the Quiz Generator service. A service failure shows a temporary-unavailability message. If the questions do not parse into practice items, the page shows the generated text. The page sends the selected level; the Quiz Generator service's handling of it is planned work.

## 4 Project methodology

This chapter describes how the team built EduFusion: the development approach, the two project iterations, the pull request and continuous integration (CI) workflow, the staging pipeline and the technology choices. It closes with the planned educational evaluation and a short reproducibility note.

### 4.1 Development approach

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

### 4.2 Iterations

#### 4.2.1 Graduation Project 1 (to July 2026)

GP1 focused on building each AI service and proving that the services could work together. EduPredict development began first. The team tried AI-generated synthetic student data, which overfit, then the UCI Student Performance dataset, which predicts final grades but lacks engagement data. It finally selected OULAD, which supports early prediction from assessment and learning-environment activity, and trained a temporal LightGBM model on it.

LectureScribe and the Quiz Generator followed in March and May 2026. The gateway repository started on 3 June 2026. Within a week it had administrator and student registration, a first chatbot integration, document question generation with file upload, and LectureScribe integration (PR #1, 7 June 2026). On 11 July 2026 the team prepared the integrated platform for hosted production on Render. The GP1 report was written in the Project-Report repository between 27 June and 5 July 2026. In this period most gateway changes went directly to the main branch.

#### 4.2.2 Graduation Project 2 (September to October 2026)

GP2 work started on 10 September 2026 and reached the documented baseline, commit 14d0063, on 29 October 2026. In this period 194 commits and 57 merged pull requests reached the gateway repository.

| Dates (2026) | Main work | Pull requests |
| --- | --- | --- |
| 10–28 Sep | Chatbot integration, refreshed interface, credential and student-data protection, CI, Lecture Study integration, UI and UX refinement | #2–#9 |
| 28 Sep–4 Oct | Oral Exam with timed voice sessions, EduPredict what-if scenarios, new LectureScribe service with transcript cache, chatbot answers from academic records | #10–#36 |
| 9–10 Oct | Security foundation for academic data and service boundaries, verified Quiz Generator integration | #38 |
| 18–25 Oct | Server-side cookie sessions and Google sign-in, containerized staging deployment, guarded CI-gated release controller, backend staging acceptance | #39–#48, #50–#52 |
| 26–29 Oct | Legal pages, visual study notes, student-ID and email-verified sign-up, public learner accounts, Quiz Generator difficulty, question language, practice view and Arabic interface | #53–#58, #60, #62 |

Each block began with a working feature, followed by fixes found through tests, live runs and walkthroughs. For example, in the week after the first Oral Exam release on 28 September, further commits added material upload, connection recovery, grounded questions and deterministic scoring.

### 4.3 Development workflow

#### 4.3.1 Pull requests and review

In GP2 every feature or fix was developed on its own branch and merged into main through a GitHub pull request. Commit messages mostly follow the Conventional Commits style (feat, fix, docs, test, refactor). A second member reviewed and formally approved early GP2 pull requests such as #2, #10, #14 and #22, and many later pull requests were merged by a member other than their author. Review was a team convention; the GitHub plan for the private repositories does not enforce branch protection.

#### 4.3.2 Continuous integration

GitHub Actions runs CI on every pull request and on every push to main, with read-only repository access. The verify job installs the root, backend and frontend dependencies from their lockfiles and runs `npm run check`. That command runs ESLint, the backend tests (node:test), the frontend tests (Vitest) and the production build. The job then runs the Python unit tests of the Lecture Study engine and the release controller, and audits production dependencies for high-severity vulnerabilities. Tests replace paid AI services with fakes, so CI runs without provider keys and gives the same result on every run. The [testing chapter](../../docs/testing/testing-and-validation.md) reports the test results and the live end-to-end runs.

#### 4.3.3 Staging pipeline

From October 2026 the team deployed containerized services to a staging host managed with Dokploy. A release controller on that host checks main once a minute. It promotes a commit only after push-event CI has passed for that exact commit, and it checks the branch again before activation. It builds each image from a bounded source archive and accepts a release only after three consecutive healthy smoke checks. If activation fails, it restores the previous image. Service-specific adapters back up and test the backend database before migrations and drain LectureScribe jobs before snapshotting its storage. The [deployment chapter](../../docs/operations/deployment-and-runbooks.md) describes the pipeline in detail.

### 4.4 Tools and technology stack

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

### 4.5 Team organization

The five team members worked jointly across the modules. They coordinated their work through the organization's repositories, branches and pull requests.

### 4.6 Planned educational evaluation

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

### 4.7 Reproducibility

The documented baseline is commit 14d0063 of 29 October 2026. Lockfiles pin all JavaScript dependencies, and `npm run check` with the two Python test commands reproduces the CI result locally. Secrets and student data stay outside version control. Offline tests are repeatable because fakes replace paid services; live answers from hosted models can still change as providers update their models.

## 5 System architecture and technology

### 5.1 Context and solution strategy

We designed the browser as a presentation client. It calls the gateway API and never receives service keys or database access. Session cookies require the frontend and `/api` to share one origin. Google sign-in completes through a server-side callback. The gateway turns each request into database queries, local processing steps or authenticated calls to other services. Each data domain keeps a single logical owner, even where lecture content is physically shared between users.

### 5.2 EduFusion services and third-party APIs

This chapter uses two terms consistently.

- **EduFusion services** are the services the team built. The gateway (this repository) serves the web application, Oral Exam and Lecture Study. EduPredict, LectureScribe, the Quiz Generator and the university chatbot run as separately deployed EduFusion services behind the gateway. Each of these four services keeps its internal pipeline in its own repository; this chapter documents how the gateway integrates with them.
- **Third-party APIs** are external services that EduFusion calls: Google OAuth for sign-in, YouTube for lecture video metadata, ElevenLabs for speech-to-text and text-to-speech, Groq and OpenRouter for hosted language models, a configurable Ollama-compatible model endpoint (hosted or local) for Lecture Study, and an SMTP provider for email delivery.

![System context](../diagrams/system-context.svg)

The system context figure shows logical dependencies between the browser, the gateway, EduFusion services, third-party APIs and PostgreSQL. Arrows represent browser interaction, HTTPS integration or database access.

### 5.3 Containers and database boundaries

![Container architecture](../diagrams/containers.svg)

The main PostgreSQL connection holds both gateway-owned state and the academic tables the gateway reads. Lecture Study uses `LEARNING_DATABASE_URL` through a separate connection pool. Its `owner_key` and `enrollment_id` values refer to main-database identities at the application level only. PostgreSQL does not enforce foreign keys across the two connections. Transcript tools over saved LectureScribe jobs and the queued Lecture Study workspace are separate processing paths.

The Node lecture worker claims jobs from the learning database under a lease. A lease is a time-limited claim recorded with a random token; only the holder of the current token can complete the job. The worker exchanges JSON lines with `engine.py` over standard input and output. The engine calls a configurable Ollama-compatible model endpoint and, optionally, a sentence-transformers encoder. Lecture Study does not run a separate Python HTTP service. Optional local models need a one-time download and significant CPU and memory.

### 5.4 Components and cross-cutting behavior

![Gateway component architecture](../diagrams/components.svg)

Express registers routers for authentication, dashboard, chatbot, administration, student records, the Quiz Generator, LectureScribe, LectureScribe visual notes, Lecture Study, Oral Exam and service warm-up. Global middleware applies configured cross-origin resource sharing (CORS), security response headers and a 128 KB JSON body limit. A same-origin check rejects cookie-authenticated write requests from foreign pages. Authentication resolves the session and the active account on every HTTP request. Role checks and owner-scoped stores then narrow access. A shared request helper bounds the duration of calls to other services and returns sanitized errors. Chatbot requests also have an overall deadline and a cancellation signal.

Oral Exam attaches its WebSocket server to the long-running HTTP server started in `index.js`. Oral Exam therefore needs a persistent Node process that forwards WebSocket upgrades and keeps active sockets open. Importing `app.js` into a serverless function provides the HTTP API only, without the WebSocket server or the periodic sweep of expired oral sessions.

### 5.5 Technology stack

| Layer | Declared dependency ranges | Responsibility |
| --- | --- | --- |
| Runtime | Root Node ^22.13.0 or >=24.0.0 | Gateway, tooling and worker |
| Frontend | React ^18.2.0, Router ^7.18.4, Vite ^8.3.1 | Routed, lazy-loaded workspace |
| Presentation | Tailwind ^3.3.6, Framer Motion ^10.16.5, Recharts ^3.10.1, Lucide | Layout, motion, charts and icons |
| Transport | Axios ^1.20.0; Express ^4.22.3; ws ^8.22.0 | Browser HTTP, gateway and oral socket |
| Persistence | pg ^8.11.3 and PostgreSQL | Main and learning pools |
| Validation and identity | Zod ^4.6.5, bcryptjs ^3.0.3, google-auth-library ^10.9.1 | Structured outputs, credentials and OAuth |
| Testing | node:test, Supertest, PGlite, Vitest and Testing Library | Offline regression and component tests |
| Learning engine | Python; sentence-transformers >=3.4,<6 | Chunking, retrieval and model generation |

The table lists the version ranges declared in the package manifests. The lockfiles pin the exact JavaScript versions for reproducible installation. The gateway uses `jsonwebtoken` for two narrow purposes: the bounded exchange of legacy tokens and the signed server-to-server identity sent to the chatbot service. Browser requests to protected APIs authenticate with the session cookie, not with a JSON Web Token (JWT).

### 5.6 Constraints and quality tradeoffs

Response time from the AI services dominates some interactions. Prediction and chat allow long waits, and document question generation allows up to 170 seconds. Hosting timeouts must therefore match these application budgets. Cold starts and API quotas remain the most visible failure modes. Durable transcript caching removes repeated transcription once a transcript is stored.

Owner-scoped rows isolate users without a database per user. Shared transcripts avoid repeated work, so the gateway returns a transcript only to a user who owns a saved job for it (an entitlement check) or to an administrator. PostgreSQL lease tokens stop stale oral connections and stale worker runs from overwriting newer state. The query helper retries only reads that the caller declares safe. It never retries writes, because a lost acknowledgement can follow a write that has already committed.

## 6 Architecture decisions

We recorded the main architecture decisions as Architecture Decision Records (ADRs). Each record states the decision, its status at the documented baseline and its main consequence.

### 6.1 ADR-001: Same-origin server sessions

Status: implemented. A random cookie token identifies a revocable session stored in the database. The database stores only the token's SHA-256 digest. This design lets the server revoke sessions and keeps the credential out of reach of browser JavaScript. It requires the frontend and API to share one origin through a proxy, secure cookies in production and an available session table. A bounded legacy-token exchange exists only to migrate earlier sessions.

### 6.2 ADR-002: Separate hypothetical academic state

Status: implemented. What-if scenarios live in `edufusion_student_scenarios`, with revision and evidence checks. Actual academic evidence stays in the academic tables, and the actual prediction comes from a read-only GET request to EduPredict. A scenario-application table remains in the schema from an earlier design. The gateway rejects every student request to apply a scenario to actual records with HTTP 403.

### 6.3 ADR-003: Durable content with scoped entitlements

Status: implemented. Users who request the same video, language and mode share one stored transcript. Access still depends on a saved-job row under the user's own owner key (the user's entitlement). Sharing avoids repeated transcription and keeps the text available when LectureScribe is unreachable. The gateway checks the entitlement before it returns a stored transcript; administrators can inspect all saved transcripts.

### 6.4 ADR-004: Separate learning persistence and worker

Status: implemented; deployment is optional. Lecture Study jobs and content use a separately configured PostgreSQL database. A Node worker claims each job under a time-limited lease and delegates model processing to Python over JSON lines (JSONL). The gateway checks main-database identities at its boundary, and no foreign key crosses the two databases.

### 6.5 ADR-005: Fence oral connections with database leases

Status: implemented. Each browser connection attempt carries its own capability, and the session row holds a rotating lease token. A delayed connection with an old token cannot overwrite newer exam progress. The expiry stored when the exam starts stays fixed across resumes. Hosting must forward WebSocket upgrades and keep the Node process running.

### 6.6 ADR-006: Guard staging promotion by source provenance

Status: implemented as a release controller. The polling controller promotes a commit only after its push-event continuous integration (CI) run has passed for that exact SHA. It builds an immutable candidate image, checks the reference again and verifies health before accepting the release. Database and storage changes need their own compatibility adapters, because rolling back the image does not roll back data.

## 7 Data architecture: ownership and lifecycle

### 7.1 Domains and source of truth

The main database connection holds two domains: the academic records the gateway reads and the application state the gateway owns. `001_core.sql` creates a fresh development database with the academic columns the application uses. An existing deployment can import a richer academic schema with extra columns and different identifier types. `CREATE TABLE IF NOT EXISTS` leaves such pre-existing tables unchanged. For this case, `017_auth_runtime_compatibility.sql` widens three application-account references to `BIGINT`.

The separately configured learning database holds Lecture Study content, memberships, jobs, chunks, messages, quizzes, attempts, daily usage and worker heartbeats. Its `enrollment_id` refers to the main database at the application level only. No foreign-key line in the diagrams crosses the database boundary.

![Academic database relationships](../diagrams/academic-erd.svg)

![Gateway database relationships](../diagrams/gateway-erd.svg)

![Learning database relationships](../diagrams/learning-erd.svg)

The relationship figures show the constraints declared by the migration files on a fresh database. `owner_key` is a namespaced text identifier, not an SQL foreign key. A transcript job ID links saved jobs, cached transcripts and quizzes at the application level, without a declared database relationship. A saved job under a user's owner key is that user's entitlement: the record that grants access to the shared transcript. The schema reference lists every column, primary key, unique constraint, check and index.

### 7.2 Ownership and isolation

| Data | Authority and isolation rule |
| --- | --- |
| learner_profiles | Main application-account profile; FK app_user_id; no academic enrollment |
| email_verifications | Hashed browser-flow token and code, counted attempts, verification or consumption time, and expiry |
| students and enrollments | Main academic identity and enrollment; queries use the authenticated student ID |
| predictions | Actual result per enrollment and day; the current selection matches the academic clock day |
| edufusion_student_scenarios | Composite student/enrollment key, JSON revision and evidence snapshots |
| edufusion_chat_history | Composite owner_key/session_id; a reserved namespace separates lecture chats |
| edufusion_lecture_jobs | Composite owner_key/job_id entitlement; administrators may inspect all saved jobs |
| edufusion_lecture_transcripts | Shared content per job and kind; the route checks the entitlement before reading |
| edufusion_oral_exam_sessions | Exactly one student or application account per session; a check constraint derives owner_key, and a partial unique index allows one active session per owner |
| study_members | Composite owner_key/lecture_id, optional logical enrollment and removed_at membership history |
| study_messages and attempts | Scoped by owner, lecture and version; quiz and job references stay in the learning database |

### 7.3 Transaction behavior

The main query helper retries only reads that the caller declares safe, and only after a recognized transient connection failure. It never replays writes. The `transaction` helper checks out one pool client and wraps the callback in `BEGIN`, `COMMIT` or `ROLLBACK`. Both migration runners sort complete filenames lexicographically, take a transaction-scoped advisory lock and record each applied filename in a migration ledger. The prefixes 007 and 012 each belong to two distinct migration files by design, and the numbers 009 and 014 are unused.

Google sign-up creates a learner application account and profile, consumes the pending OAuth state and links the Google identity in one transaction. Email-verified student sign-up consumes its verification, creates the student and enrollment, and links the email identity together. Migrations 019 and 021 define narrow `SECURITY DEFINER` registration functions. These functions use a fixed `search_path`, revoke `PUBLIC` execute rights and grant execute to the runtime role only when that role exists. They allow no arbitrary academic inserts and never modify existing students. Session creation follows the registration transaction. Clock command keys prevent a repeated command from applying twice. Scenario prediction compares evidence before and after the EduPredict call and updates the revision conditionally, so a delayed result never attaches to replaced evidence.

Worker claims use `FOR UPDATE SKIP LOCKED` and rotating leases. A lease is a five-minute claim with a fresh random token. The store accepts a result only from the current lease holder and only while the membership is still active. An interrupted job can be reclaimed, and the late response of an old worker is discarded. Oral session writes use a comparable token fence. They store the assessment before recovering from a malformed next-question proposal.

### 7.4 Migration procedure and recovery boundary

Run `npm run migrate --prefix backend` to migrate the main database and `npm run migrate:learning --prefix backend` to migrate the separate learning database. Before upgrading an existing environment, review the filenames in the migration appendix. The migration ledger is `edufusion_schema_migrations` for the main database and `study_schema_migrations` for the learning database. These runner-created ledger tables are separate from the 36 tables that the SQL migration files create.

Upgrades of a hosted environment follow the protected backup, isolated restore and compatibility steps in the [staging migration runbook](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/BACKEND_STAGING_MIGRATIONS.md).

### 7.5 Retention and deletion

General chat history expires after 24 hours, within owner, session and message limits set in `appStore.js`. A chat attached to a saved lecture can be marked persistent and then never expires. The university chatbot service, a separately deployed EduFusion service, keeps its own conversation history under its own retention rules. Transcript caches keep completed text with no automatic deletion deadline. The main cleanup script (`npm run cleanup --prefix backend`) removes expired chats, clock commands older than 30 days, sessions that ended more than 7 days ago, expired rate-limit counters, and OAuth flows and email verifications that expired more than one day ago.

Lecture Study shows up to 500 messages from the last 90 days. The worker sends the five most recent exchanges as context. Removing a lecture membership deletes that owner's attempts, quizzes, messages and jobs and sets `removed_at`; shared lecture content and membership history remain. The learning cleanup script (`npm run cleanup:learning --prefix backend`) deletes messages and daily usage records older than 90 days, removes worker heartbeats older than 7 days and purges a lecture 30 days after its last member removed it. The gateway does not start either cleanup script itself; an operator or a scheduled job runs them.

Deleting an oral session cascades to its turns through a declared foreign key. Source text, transcripts, rubric evidence and evaluations are sensitive study data. The gateway streams raw speech to ElevenLabs speech-to-text and stores no audio recordings in its schema. ElevenLabs and the hosted model APIs apply their own retention policies. Database backups can still contain removed rows. EduFusion does not yet have a formal data-retention schedule.

## 8 HTTP API: authentication and contracts

### 8.1 Gateway conventions

The gateway mounts the API at /api. Browser requests use a same-origin relative base. The HTTP endpoint inventory appendix lists every registered HTTP method and path. It includes the dynamically registered chatbot shared-document methods and the deprecated compatibility routes that always reject requests. Oral Exam real-time traffic uses a separate WebSocket protocol. EduFusion services such as EduPredict, LectureScribe, the Quiz Generator and the chatbot have their own internal paths. Only the gateway paths are public EduFusion endpoints.

Protected routes authenticate an httpOnly cookie. Production uses __Host-ef_session; non-secure development uses ef_session. Protected APIs do not use bearer tokens. Cookie-authenticated writes must include X-Requested-With. When an Origin header is present, it must be an accepted origin or match the same host. The global safe methods are GET, HEAD and OPTIONS. Google sign-in start and completion require the custom header even before a session exists. LectureScribe callbacks authenticate with a signed notice from the LectureScribe service, not with a user cookie.

Browser sessions end after 12 hours of inactivity. Persistent sessions use a seven-day sliding inactivity window. Both have a 30-day absolute cap. Sliding updates are throttled to five-minute intervals. The gateway resolves the active user and session on each HTTP request. Session cookies carry no account role. The bounded /auth/legacy-session exchange validates previously issued legacy tokens and creates a cookie. It does not restore bearer authentication on protected routes.

### 8.2 Principal request contracts

| Operation | Accepted input and important constraint | Success semantics |
| --- | --- | --- |
| POST /auth/login | username, password, optional boolean remember | User object and cookie; no returned token |
| POST /auth/google/start | intent login/signup/link, optional safe returnTo | URL to navigate to; flow cookie |
| POST /auth/google/complete-signup | display_name, education_level, optional age_band/gender; verified pending Google identity | 201 learner; no academic records |
| POST /auth/signup/email and /auth/signup/verify | Email and lang, then a six-digit code bound to the signup cookie | Enabled PIN-signup verification flow |
| POST /auth/register-student | Verified email flow plus validated academic profile and PIN | 201 student and enrollment through the scoped registration function |
| POST /auth/change-credential | new_secret, current_secret unless Google verification is recent | Updates own PIN or password; revokes other sessions |
| GET or POST /student/prediction | Optional code_module and code_presentation query | GET may use the current-day cache; POST bypasses the cache, while EduPredict inference remains a GET |
| PUT /student/scenarios/{enrollment_id} | Scenario inputs and activity accepted by saveScenario validation | Saved isolated JSON and revision; no academic mutation |
| GET /student/scenarios/{enrollment_id}/prediction | Owned saved scenario | Hypothetical result; 409 for stale, invalid or conflicting evidence |
| POST /chatbot/chat | question at most 2,000 characters; optional session_id at most 100, mode and document_ids in signed-identity mode | Nonempty answer or typed failure; academic and general scopes kept separate |
| POST /lecture-scribe/jobs | youtube_url, clean boolean, language auto/ar/en | 200 compatible stored reuse or 202 accepted or shared work |
| GET /lecture-scribe/jobs/{jobId}/transcript | kind raw or cleaned | Plain UTF-8 text, optional Content-Language |
| POST /question-generator/generate | Multipart file (PDF/DOCX/TXT/PPTX, at most 4 MiB), num_mcq, num_tf, num_essay (0-10 each, at least one), optional difficulty easy/medium/hard, optional language auto/ar/en | Quiz Generator service JSON with questions text plus quiz (parsed practice items or null); 400 for unknown option values before any call to the Quiz Generator service, 413 over 4 MiB |
| POST /lecture-study/lectures | Validated YouTube source plus optional owned enrollment; Idempotency-Key | 200 ready replay or 202 preparation job |
| POST /oral-exam/sessions | language en/ar and source union; Idempotency-Key of 8-100 word or hyphen characters | 201 session; source is text, an owned transcript or a ready study lecture |

Signed-identity mode is the chatbot configuration CHATBOT_IDENTITY_MODE=rs256. In this mode the gateway sends the chatbot service a short-lived RS256-signed identity for the user.

Request bodies and success envelopes differ between modules, so the API has no uniform response format. The OpenAPI file lists every operation, the explicit request schemas and a source link for each route. Responses that EduFusion services return without a fixed schema appear there as free-form JSON.

### 8.3 Quiz Generator options

The gateway accepts difficulty values easy, medium and hard, and language values auto, ar and en. Only these exact lowercase values pass. Any other value, including "HARD" or an empty string, returns 400 before any call to the Quiz Generator service. The gateway forwards accepted values unchanged. When a field is omitted, the gateway forwards nothing and the Quiz Generator service keeps its own default. The browser always sends the chosen difficulty and omits language when the choice is auto, which means the file's own language. Applying the selected level and language inside the Quiz Generator service is planned work.

A successful response keeps the service fields success, questions, filename and message. The gateway adds quiz, the questions parsed into the lecture-quiz shape (type, prompt, choices, answer_index, answer). quiz is null when the text does not match the expected layout or the requested counts; the page then shows the original text. The gateway request budget is 170 seconds and the browser waits 180 seconds. Service responses are bounded to 10 MiB.

### 8.4 Limits and error handling

Global JSON parsing is capped at 128 KiB. Quiz generation accepts PDF, DOCX, TXT and PPTX files, limits each count to 0-10 and requires at least one question. Its gateway reads a small multipart allowance above the 4 MiB file bound. Oral Exam material extraction has its own supported formats, parser and ZIP limits and worker isolation; it does not share the quiz upload contract. Chatbot document upload in signed-identity mode uses application/octet-stream with a plain filename query and a 2 MiB raw body limit.

Common statuses are 400 invalid request, 401 absent or expired credentials, 403 role or CSRF (cross-site request forgery) rejection, 404 unknown or inaccessible owned resource, 409 incompatible state or evidence conflict, 413 size limit, 429 budget exhaustion and 502/503/504 service, dependency or timeout failures. Not every route uses every status. Some legacy dashboard handlers return 500. API clients should show the returned message and code and honor Retry-After where supplied, instead of treating every error as a sign-in problem.

Chatbot failures carry a string error, a code, retryability metadata and a request identifier. A gateway deadline covers authentication, persistence and chatbot service work. A chatbot service timeout does not end the user's session. /chatbot/health makes a nonmutating readiness request and reports real_ai_verified=false in signed-identity mode. /api/health reports process liveness; /api/ready checks the database and migration prerequisites. Neither check covers model correctness or the availability of every module.

### 8.5 Idempotency and compatibility

Clock commands, learning queue requests, quiz attempts and Oral Exam preparation take explicit request keys. A network retry of the same operation reuses the same key; each key belongs to one payload. The student PUT /prediction-data/{enrollment_id} alias saves an isolated scenario. /scenarios/{enrollment_id}/actual always rejects requests. POST /auth/register-student is feature-gated and requires an unconsumed verified email flow.

## 9 Registration and learner access

Public Google signup and institutional student-ID signup are separate feature-gated flows. Both are off unless enabled in configuration. Existing linked students can continue to sign in with Google without becoming learners.

### 9.1 Public Google learner

POST /auth/google/start records a login, signup or link intent together with a hashed flow state, a nonce and a PKCE (Proof Key for Code Exchange) verifier. The callback validates the one-use, browser-bound flow and the verified Google identity. An unlinked signup becomes pending, and /auth/google/pending exposes the verified name and email. POST /auth/google/complete-signup accepts display_name and education_level (school, secondary, university, postgraduate, self_learner), with optional age_band and gender.

The signup transaction calls edufusion_register_learner, inserts a learner profile, consumes the OAuth state and links the Google identity. It creates no students or enrollments rows. A learner account stores a password hash that matches no password. A learner therefore cannot set a password or unlink its only Google identity. Signup has short-window and daily per-network limits.

### 9.2 Email-verified student signup

When PIN_SIGNUP_ENABLED is set and mail delivery is available, POST /auth/signup/email accepts an email and an optional ar or en lang. The gateway sends a random six-digit code that expires after ten minutes. It stores a hashed browser flow and a code digest in email_verifications. Responses do not reveal whether an email identity already exists. A resend requires a 60-second wait, and network and address rate limits also apply. POST /auth/signup/verify atomically counts up to five guesses before it compares the code. A successful verification opens a 30-minute profile window. GET /auth/signup/pending exposes the verified email only for the current flow.

POST /auth/register-student requires that unconsumed verified flow plus a validated student identifier, name, PIN, course and academic profile. edufusion_register_student creates only a new student and a first enrollment. The calling transaction consumes the verification and links the email identity. Conflicts never overwrite existing accounts. The function fixes search_path and revokes PUBLIC execute; it grants execute only to the edufusion_backend_runtime role, when that role exists. Mailbox ownership alone does not establish institutional eligibility.

### 9.3 Access and budgets

Learners are application accounts with user: owner keys and no academic enrollment. Student and admin prediction routes and the academic-assistant scope checks deny learners access to academic records. The learner EduPredict page is informational. Common learning tools keep their ordinary owner checks.

limits.js stores per-learner and shared daily limits in PostgreSQL. The defaults are AI 40/2,000, lectures 3/100, oral exams 3/100 and uploads 20/1,000. Matching environment options can override these values. Each daily window is a rate-limiter window rather than a calendar day. Students and staff skip the learner-specific daily budgets, while the general burst checks still apply.

Production email uses Nodemailer over SMTP with file and URL access disabled. In development without SMTP configuration, the gateway prints verification codes to the server log so local signup works.

## 10 Oral Exam WebSocket protocol

### 10.1 Establishment and identity

The upgrade URL is exactly /api/oral-exam/realtime. It accepts the session cookie that the browser sends; no query token is used. The upgrade checks the feature configuration, the Origin against the configured origins or the same Host, the exact URL and a 100-client limit. The server then requires a JSON hello within ten seconds. It authenticates the cookie and resolves ownership of the named active exam. A successful HTTP upgrade alone does not establish an authenticated oral session.

Client hello fields are type='hello', a sessionId UUID and an optional connectionKey UUID with a connectionAttempt integer from 1 to 2,147,483,647. A client that supplies a connectionKey must also supply its increasing attempt counter. Each connection holds a connection lease: a short-lived database claim that records which socket owns the exam. An atomic claim rotates the lease token. The server closes a previous local socket with 4001, and the database token fences out writes from older processes. A busy claim can close with 4429. Reconnection preserves expires_at, the current question, the stored answer and the assessment.

### 10.2 Message contract

| Direction | Type or frame | Essential fields and meaning |
| --- | --- | --- |
| Client to server | hello JSON | sessionId, optional connectionKey/connectionAttempt |
| Client to server | Binary audio | Signed 16-bit PCM at 16 kHz; even byte count; at most 6,400 bytes accepted per frame while listening |
| Client to server | played JSON | sequence acknowledges playback of the current question; closing playback also accepts played |
| Client to server | playback_failed JSON | sequence; the client falls back to the readable question and the microphone |
| Client to server | end JSON | Requests completion with the student_ended reason |
| Server to client | welcome JSON | session and connectionId after the claim |
| Server to client | state JSON | state such as thinking, speaking, listening, connecting_audio, closing, ended or error |
| Server to client | question JSON | question, sequence, kind, remark, transition |
| Server to client | audio JSON | Base64-encoded MP3; sequence or kind='closing' |
| Server to client | clock JSON | expires_at and server_now, sent with each lease heartbeat |
| Server to client | audio_unavailable JSON | sequence; the persisted text remains the question |
| Server to client | error JSON | message, retryable and retry_after_ms where supplied |
| Server to client | closing JSON | text before the final closure |
| Server to client | ended JSON | Final public session view |

The server maxPayload is 12,000 bytes, and compressed messages are disabled. Incoming traffic above 100,000 bytes per second closes the socket with 4508. A send buffer above 3 MiB closes it with 4503. Ping and lease renewal run every five seconds. A socket with no pong for more than thirty seconds is terminated. These values are configured limits, not measured latency.

### 10.3 Lifecycle and close semantics

The exam deadline is fixed at ten minutes after the start. Playback may wait up to sixty seconds before the client falls back to text. Voice transcription uses the third-party ElevenLabs realtime speech-to-text (STT) API and forwards the final text to the examiner; interim text is never stored. When text-to-speech (TTS) fails, the question appears as text while microphone transcription continues. A recoverable speech or model service error preserves progress. A persistent generation error can keep the socket connected in an explicit failed state, so the client does not enter a futile reconnection loop.

Normal completion closes with 1000. The other server close codes are 4001 resumed connection, 4400 repeated handshake, 4403 unavailable session or authentication failure, 4408 initial timeout, 4409 conflicting ownership, 4429 busy lease, 4500 connection or service failure, 4503 slow client and 4508 excessive audio rate. Code 4401 belongs to a conditional authentication-expiry timer. The default cookie identity resolver returns no expiry timestamp, so this timer does not start. The socket authenticates the cookie once, at hello; logging out does not immediately close an open oral socket.

A five-second process sweep expires disconnected sessions and retries pending evaluations while the feature is enabled. Reconnection behavior also depends on proxy connection lifetime, mobile network changes and service quotas. Stored sessions and earlier reports remain available over HTTP after the socket closes.

## 11 Security, privacy and threat assessment

### 11.1 Trust boundaries and safeguards

The principal trust boundaries are:

- browser to gateway;
- gateway to the main database;
- gateway and worker to the learning database;
- gateway to the EduFusion services (EduPredict, LectureScribe, Quiz Generator and the university chatbot);
- gateway to third-party APIs (Google OAuth, ElevenLabs, OpenRouter, Groq and email delivery);
- WebSocket connection to the voice and model APIs;
- release controller to the build and runtime infrastructure.

Client-side route protection improves navigation, and the gateway performs every authorization decision. The gateway treats model output and uploaded source material as untrusted input.

Sessions store only token digests. They require an active account and enforce idle expiry, absolute expiry and explicit revocation. Session cookies are httpOnly, SameSite=Lax, path=/ and Secure in production by default. A new sign-in revokes any old token the browser still carries, which limits session fixation. Credential comparison uses bcryptjs and records how each student PIN was created. Legacy PIN values are upgraded with a conditional update, so a concurrent reset is never overwritten. The gateway discloses account status only after credential verification, so unauthenticated requests cannot enumerate accounts.

Google sign-in uses state, nonce, Proof Key for Code Exchange (PKCE), an httpOnly flow cookie and single-use stage transitions. The gateway matches identities by the stable Google subject identifier, not by email alone. It validates configured domains and requires a verified email where configured. Google sign-in establishes identity; it does not prove institutional enrollment and does not add multi-factor authentication.

### 11.2 Assessment matrix

We organized this assessment by the categories of the Open Worldwide Application Security Project (OWASP) Application Security Verification Standard (ASVS) 5.0. The matrix maps each category to its implementation, tests and remaining risk; it is not a requirement-level certification.

| Control category | Implementation and tests | Remaining risk |
| --- | --- | --- |
| Session management | session.js; authMigration and protectedAuthMigration tests | Cookie behavior depends on correct reverse-proxy and Secure settings in each deployment |
| Authentication | studentPin.js, auth.js, googleOAuth.js; googleAuth tests | No multi-factor authentication; email or Google identity does not prove enrollment |
| Cross-site request forgery (CSRF) and origins | csrf.js, corsOrigins.js; cross-origin resource sharing (CORS) and auth tests | Cookie-authenticated writes require a custom header and a trusted origin; protection depends on an accurate trusted-origin list |
| Authorization | requireRole and owner-scoped stores; platform, lecture and chatbot tests | Negative cases are tested; advisor accounts have no dedicated advisor routes |
| Data isolation | Enrollment checks, owner keys, memberships and lease tokens | Enforced in application code; keys that span the two databases are not SQL foreign keys |
| Upload processing | Bounded multipart parsing, file-signature checks, ZIP and worker limits; oralExamMaterial tests | No optical character recognition (OCR); parser flaws and untrusted text remain risks |
| Rate limiting | PostgreSQL login and account counters and the AI request limiter | The login counter store fails open during a database outage; credential checks still run |
| Service credentials | Server-side service-key headers and a signing key file; providerAuth tests | Keys never reach the browser; key rotation is a manual operation |
| Database connection | Verified Transport Layer Security (TLS) by default and CA configuration; dbConnection tests | Effective grants depend on the database role used in each deployment |
| WebSocket | Origin validation, cookie hello message, frame and rate limits, lease claims | An open cookie-authenticated socket does not re-check session revocation during the connection |
| Logging and errors | Safe account stages, request IDs and typed chatbot errors | Some older log statements still need redaction review |
| Backup and release | Protected migration adapters and offline controller tests | Backup key custody and restore drills are operator responsibilities |

### 11.3 Lightweight threat model

A lease is a short-lived rotating token that only one process or connection holds at a time; stale holders cannot write.

| Threat | Assets and boundary | Implemented mitigation | Residual concern |
| --- | --- | --- | --- |
| Forged cross-site write | Browser cookie to gateway | SameSite cookie, custom header and origin checks | Protection depends on accurate proxy and trusted-origin configuration |
| Cross-owner read | Enrollments, lecture jobs, documents and reports | Authenticated ownership, namespaced keys and non-disclosing 404 responses | Each new route needs its own ownership check before any shared-cache access |
| Stale process write | Oral exam turns and queued jobs | Rotating lease token and revision comparisons | Recovery depends on the availability of the persistent store |
| Prompt injection | Documents and transcripts sent to a model | Instructions that treat evidence as data, bounded context, structured-output and citation validation | A model can still produce incorrect or manipulated meaning |
| Resource exhaustion | Upload parsers, sockets and model quota | Size, time, frame, traffic and count bounds and rate limits | Budgets are per instance; capacity across several instances is not yet measured |
| Release substitution | Source archive to deployed image | Exact-SHA CI, archive validation, immutable provenance and ref recheck | A compromised repository, CI system or host is outside these controls |
| Sensitive-data retention | Local data, EduFusion services, third-party APIs and backups | Scope separation and deletion operations | No consolidated retention and erasure policy across all services yet |

### 11.4 Public account and email controls

Learners sign in with Google only. They cannot add a password or unlink their only identity. Per-owner and shared daily PostgreSQL budgets limit AI requests, lectures, oral exams and uploads; student and staff accounts are exempt from these learner budgets. Student signup uses a six-digit code that is hashed and bound to the browser. The code expires after ten minutes, allows five counted guesses and can be resent once per minute. Production mail uses the configured Simple Mail Transfer Protocol (SMTP) server. In development without SMTP, the server can print verification codes to its log, so development logs are sensitive. The public Privacy Policy and Terms pages state the project's data practices.

### 11.5 Privacy and data protection

The system handles student identifiers, names, credential hashes, academic behavior, risk results, questions, documents, transcript text and oral-answer transcripts. The team keeps such data out of public documentation, screenshots and diagnostic samples; this document contains no student records or secret values. Retention planning covers the main and learning database backups, chatbot service storage and the retention terms of third-party APIs together.

A student can delete supported personal artifacts and revoke sessions. Deletion does not remove the student's contribution to shared content, retained memberships, existing backups or data held by third-party APIs. EduFusion does not claim GDPR, ISO 27001 or SOC 2 compliance.

### 11.6 Known security limitations and planned hardening

- **Database privileges.** Migration 017 grants selected auth and credential rights to the edufusion_backend_runtime role only when that role exists; it is not a full least-privilege policy. Plan: provision a dedicated runtime role with minimal grants in every environment.
- **Reverse proxy and TLS.** Secure cookies and origin checks rely on correct same-origin TLS termination and forwarded Host headers. Plan: add a deployment check that confirms these headers before each release.
- **Signing-key rotation.** The chatbot identity signing key is a static file. Plan: document and test a rotation procedure with overlapping keys.
- **Backup encryption and key custody.** Backup keys are held by the operator. Plan: store them in a managed secret store with recorded custody.
- **Third-party data deletion.** Deletion in EduFusion does not reach data already sent to third-party APIs. Plan: record each API's retention terms and adopt a retention policy, a privacy impact assessment and a data-subject request workflow.
- **WebSocket revocation.** An open oral exam socket keeps running after its session is revoked. Plan: re-check session validity on each lease renewal.

## 12 EduPredict: academic risk prediction

### 12.1 Purpose, inputs and outputs

EduPredict estimates how likely a student is to fail or withdraw from a course, early enough for the student to act. It is an EduFusion service that the team built and deployed separately from the gateway. Its model, training notebooks and FastAPI application live in the team's `GraduationGroup101/AI-Student-Predicting-` repository. This chapter describes the model and the gateway integration.

The gateway reads course presentations, academic clocks, assessments, student assessments, virtual learning environment (VLE) events, enrollments and prediction rows. Module and presentation parameters select an enrollment from the authenticated student's own records. A student name or a student ID in the request body cannot select another student's enrollment.

A prediction contains risk_probability, risk_level, at_risk, threshold_used, recommended_action, explanation, model_confidence and data_completeness. Cached predictions match the enrollment's academic clock day, and the gateway selects the newest created_at.

### 12.2 Model and data

#### 12.2.1 Dataset and label

We trained the model on the Open University Learning Analytics Dataset (OULAD). The training pipeline reads its studentInfo, studentRegistration, studentAssessment, studentVle, assessments, vle and courses tables. The label at_risk is 1 when a student's final_result is Fail or Withdrawn, and 0 otherwise.

To support predictions at any point in a course, we built a temporal dataset. Each of the 32,593 student records produces one snapshot at course days 0, 30, 60, 90 and 150, for 162,965 rows. Each snapshot uses only the activity and assessments recorded up to that day.

#### 12.2.2 Features

The final model uses 31 features:

| Group | Features |
| --- | --- |
| Student and course | code_module, gender, disability, age band, highest education, Index of Multiple Deprivation (IMD) band, previous attempts, studied credits, module assessment count, course length |
| Time | days_into_course, snapshot_progress |
| VLE activity | total clicks, active days, clicks per day, quiz, forum and resource clicks, clicks before the course start, days since the last click, click trend, click consistency |
| Assessment | average score, average tutor-marked (TMA) and computer-marked (CMA) assessment scores, submitted and failed counts, submission rate, average days late, score trend, submission consistency |

Features that have no data yet at a snapshot stay missing, and LightGBM handles missing values natively. We removed the registration-timing features days_to_start and registered_early. The model had ranked days_to_start as its most important feature although its correlation with the label was only 0.056, and removing it lowered cross-validated F1 by only 0.0003. After the change, four of the five most important features describe student behavior: average days late, average TMA score, average score and quiz clicks.

#### 12.2.3 Algorithm and validation

The model is a LightGBM binary classifier (lightgbm 4.3.0) with a learning rate of 0.03, 63 leaves, a maximum depth of 8 and early stopping after 50 rounds without improvement. We validated it with five-fold StratifiedGroupKFold grouped by student, so all snapshots of one student stay in the same fold. The deployed model was then refit on all 162,965 rows with 499 trees, the mean best iteration across folds.

#### 12.2.4 Results

Mean cross-validated results over the five folds, at the classifier's default 0.5 cut-off:

| Metric | Mean | Standard deviation |
| --- | --- | --- |
| Accuracy | 0.7947 | 0.0061 |
| F1 | 0.7979 | 0.0062 |
| Recall | 0.7674 | 0.0057 |
| Precision | 0.8309 | 0.0075 |
| ROC-AUC | 0.8827 | 0.0044 |

Performance improves as a course progresses and more evidence becomes available:

| Course day | F1 | ROC-AUC |
| --- | --- | --- |
| 0 | 0.7075 | 0.7557 |
| 30 | 0.7624 | 0.8492 |
| 60 | 0.8083 | 0.8910 |
| 90 | 0.8338 | 0.9128 |
| 150 | 0.8812 | 0.9496 |

The service flags a student as at risk when the probability reaches 0.41. We chose this threshold because it gave the best F1 on a 20% student-level split (5,757 students), where it reached F1 0.8353, recall 0.8651 and precision 0.8075. The deployed model was refit on all students, including that split, so the cross-validated figures above are the out-of-sample estimate.

#### 12.2.5 Risk levels and explanations

| Probability | Risk level | Recommended action |
| --- | --- | --- |
| 0.70 or higher | HIGH | Contact student immediately |
| From the threshold to below 0.70 | MEDIUM | Monitor closely, send reminder |
| Below the threshold | LOW | No action needed |

The explanation lists plain-language reasons, such as days without activity. model_confidence reports the cross-validated F1 and ROC-AUC of the training snapshot day closest to the student's current day. It describes the model at that point in the course, not the individual prediction. data_completeness reports how many of the 31 features had data for the request.

### 12.3 Prediction workflow

GET /student/prediction checks the enrollment and the current-day cache. On a cache miss, it calls the EduPredict service's /students/{id}/prediction route. The service builds the feature row from that enrollment's records and stores the result as a prediction row. POST bypasses the gateway cache but still calls the same read route.

The gateway adds the service credentials server-side. It categorizes failures and logs them with a request identifier, so a credential or service error never appears as a successful prediction.

Administrators can request a prediction for any student, list current at-risk students and run a bounded demonstration batch. Only the admin role has these gateway permissions. Clock changes commit separately from batch regeneration. A model outage after a successful clock update therefore returns warnings and keeps the new clock.

### 12.4 What-if scenarios

A what-if scenario lets a student test a plan, such as more VLE activity or a higher assessment score, without changing real records. The gateway stores the simulated inputs, the course day, an evidence snapshot and a revision number in edufusion_student_scenarios. It compares the saved state with current evidence and classifies the scenario as current, needs_reevaluation, stale or invalid. A scenario from an earlier course day, or one that references an assessment that no longer applies, cannot be evaluated.

Evaluation calls the EduPredict service's /students/{id}/scenario-prediction route. Under the integration contract, the service applies the simulated inputs to a copy of the student's evidence and runs its normal feature pipeline. The gateway validates the returned probability, risk level and at_risk value. It then checks the local evidence again before it attaches the hypothetical result to the same scenario revision. Student routes never write simulated scores or VLE events into academic tables, and the gateway rejects any request to apply a scenario to academic records with HTTP 403.

### 12.5 Limitations

The model uses demographic features, and the training repository does not yet include a subgroup error analysis or a probability calibration study. Gateway regression tests cover ownership, scenario isolation, stale evidence, conflict handling and read-only service calls.

## 13 LectureScribe transcription and the Quiz Generator

LectureScribe and the Quiz Generator are EduFusion services built by the team. Each lives in its own repository and runs as a separately deployed service behind the EduFusion gateway. LectureScribe turns a YouTube lecture into text, and the Quiz Generator turns a course document into practice questions. This chapter describes what each service does and how the gateway integrates it. The LectureScribe visual study notes feature has its own chapter.

### 13.1 LectureScribe transcription

#### 13.1.1 From YouTube lecture to text

LectureScribe accepts one YouTube video and produces a raw transcript and, optionally, a cleaned transcript. Its pipeline downloads the audio with yt-dlp, converts it with FFmpeg and transcribes it with Whisper. OpenRouter's hosted Whisper is the default transcription backend, and a local faster-whisper model is the fallback. The lecture language is `auto`, `ar` or `en`. With `auto`, LectureScribe transcribes each five-minute audio part, lets the parts vote on the spoken language and re-transcribes parts that came back in a minority language. Nothing is translated: Arabic speech stays in Arabic script and English technical terms stay in Latin script.

Two processing modes exist. Fast output (`clean: false`) splits the Whisper text into sentences and paragraphs with deterministic rules and calls no language model. Better formatting (`clean: true`, the gateway default) adds headings and paragraphs with a hosted language model through OpenRouter, with a local Ollama model as fallback. A chunk that the model mistranslates, truncates or drops falls back to the deterministic layout for that chunk only.

#### 13.1.2 Gateway integration and transcript reuse

The gateway accepts HTTPS links only from an allowlist of YouTube hosts. It extracts one video identifier and submits a normalized watch URL, so every URL form of the same video maps to one lecture. A playlist link never submits a whole playlist: a link without a single video identifier is rejected, and so is any other host.

Before starting new work, the gateway looks for stored text that matches the video, requested language, processing mode and known format version. It can grant the caller access to that stored text or attach the caller to a job already in progress. A stored access right is called an entitlement. The compatibility check keeps an older translated or unknown-format result from being shown as a fresh transcription in the lecture's own language. A reused job is still limited to the caller's own entitlement.

The gateway sends new work to LectureScribe with its gateway key and, when configured, a callback URL. The browser polls the gateway's saved-job routes. LectureScribe signs each callback with a timestamp, job identifier and status. When a job completes, the gateway stores the finished text before it acknowledges the callback, and it reports a failed transcript fetch as an error instead of a stored completion. The script `syncLectureJobs.js` recovers jobs whose callback never arrived. Text that EduFusion has stored stays available after LectureScribe removes its own copy of the job.

#### 13.1.3 Outputs and access

Saved jobs expose status, progress, processing mode, title, language and the transcript kinds available (raw and cleaned). Transcript reads return `text/plain`. Students and learners read only the jobs they hold an entitlement for. Administrators can browse the whole saved library. Gateway tests in `lectureLibrary.test.js` and `lectureReliability.test.js` check URL normalization, compatible reuse, per-account access, signed callbacks and persistence against simulated LectureScribe responses.

Transcripts can contain misheard words, especially for technical terms and mixed Arabic and English speech. The team has not yet measured word error rate for Arabic or English lectures.

### 13.2 Quiz Generator

#### 13.2.1 Request and validation

The Quiz Generator page accepts one nonempty PDF, DOCX, TXT or PPTX file of at most 4 MiB in a multipart request. The fields `num_mcq`, `num_tf` and `num_essay` are integers from 0 to 10, and at least one question must be requested. The gateway validates the request and forwards it to the Quiz Generator service with a server-side service key. The generation request has a 170-second budget, and the quiz health check has a 60-second budget. For independent learners, each generation counts against the daily upload allowance.

The Quiz Generator service extracts the document text and prompts a pretrained, instruction-tuned language model served through Ollama for each question type. The model is set by `OLLAMA_MODEL`, and the repository default is `qwen2.5:7b-instruct`. EduFusion does not train or fine-tune models.

#### 13.2.2 Difficulty levels and question language

The page offers a three-step Difficulty slider with Easy, Medium and Hard; the default is Medium. The interface describes each level:

| Level | Hint shown on the page |
| --- | --- |
| Easy | Recall key facts and definitions. |
| Medium | Explain and apply the main ideas. |
| Hard | Analyze, compare and solve multi-step problems. |

The Question language choice offers Same as file, Arabic and English. The page always sends the chosen difficulty. It sends the language only when the student picks Arabic or English. The gateway accepts only the exact lowercase values `easy`, `medium` and `hard` for difficulty and `auto`, `ar` and `en` for language. Any other value, including `HARD` or an empty string, is rejected with HTTP 400 before the Quiz Generator service is called. When a field is omitted, the service keeps its own default.

In the Quiz Generator service repository, the `/generate` endpoint reads the file and the three counts. It detects the document language and writes the questions in that language. The page and gateway already send and validate the selected level; the service's handling of the difficulty and language fields is planned work.

Difficulty selection applies to the Quiz Generator (document upload) only. Quizzes built from a saved lecture transcript and Lecture Study quizzes do not take a difficulty level. The Oral Exam uses a separate internal scale (foundation, application, analysis), described in its own chapter and in the glossary.

#### 13.2.3 Practice view and results

On a successful response, the gateway parses the generated text into practice items and adds them to the response as `quiz`. When the text does not follow the expected layout, `quiz` is `null` and the page shows the original text. The gateway relays the rest of the service's JSON unchanged. The Practice view scores multiple-choice and true/false answers in the browser and does not save them. Essay questions show a model answer for self-comparison. The Text view shows the generated questions as text and lets the student copy them.

Generated questions can contain wrong answers, weak distractors or unsupported premises. Students should check them against the source document.

### 13.3 Saved transcript tools

`lectureTools/index.js` provides grounded chat and practice questions over a stored transcript. When the canonical chatbot mode is enabled (`CHATBOT_IDENTITY_MODE=rs256`), it calls the configured chatbot and Quiz Generator services. Otherwise, it sends requests to Groq's hosted model API with `GROQ_API_KEY`. The context budget is 60,000 characters. For longer transcripts, the tool selects the most relevant passages by word overlap instead of sending the whole transcript. Quizzes are stored per owner. These tools are separate from the Lecture Study engine, which has its own chapter.

## 14 LectureScribe visual study notes: from lecture video to illustrated notes

Visual study notes turn a whole YouTube lecture video into an illustrated written summary. LectureScribe, the team's lecture-processing service, writes out the lecturer's explanation and places it beside the slides or video frames being explained. This chapter describes what the student receives, how LectureScribe builds the notes and how the EduFusion gateway integrates the feature.

### 14.1 What the student gets

Each set of notes follows the lecture in order. Each chapter of the notes shows a slide, then a short written lesson that rebuilds what the lecturer taught about it, in the lecturer's order and with the lecturer's terms and examples. Points on a slide carry letters (A, B, C ...) that match the corresponding passages in the text. Each chapter closes with key takeaways and review questions with answers, derived from the lecture itself. The full transcript of what the lecturer said stays available beside the explanation. The complete notes can be downloaded as a PDF. The interface advises that lectures that show slides give the best results.

### 14.2 Using visual study notes

On the LectureScribe page, the Visual study notes section asks for one YouTube lecture link and the lecture language (Detect automatically, Arabic or English). The student starts processing with Make visual notes. The section lists the student's own lectures and the stage each has reached:

| Stage shown | What LectureScribe is doing |
| --- | --- |
| Waiting in the queue | The request waits for the processing worker |
| Downloading the video | Fetching the video |
| Writing out what the lecturer says | Word-timed transcription |
| Finding the slides | Detecting slides and taking snapshots |
| Matching the speech to the slides | Aligning each word with the slide on screen |
| Planning the explanation | Estimating the cost of the explanation stage |
| Waiting to explain the slides | Waiting for approval of the explanation stage, or approved and waiting to start it |
| Explaining each slide | Writing the per-slide explanation |
| Saving the notes | Publishing the notes and images |
| Printing the PDF | Printing the notes as a PDF |
| Finishing | Deleting the downloaded video and audio |

While work is in progress, the list refreshes every six seconds. The interface advises that processing typically takes 5 to 15 minutes and continues if the student leaves the page. When the status shows Ready, Open notes opens the notes reader in a new tab. A stopped lecture can be retried with Try again. A lecture can be cancelled while it is queued or awaiting approval; the Cancel button appears only in those states. The section is hidden when the server reports the feature switched off. A notice explains when the processing worker is paused; queued lectures then start on their own once it resumes. The section's labels are in English.

### 14.3 How LectureScribe builds the notes

LectureScribe's website takes requests and serves finished notes. A processing worker on the team's computer does the heavy work, and the two share a PostgreSQL database. The worker handles each request in the following stages and skips stages that an earlier run already finished.

1. Download. The worker downloads the video at no more than 720p and builds a small two-frames-per-second copy for scanning.
2. Transcription. The audio is transcribed in five-minute parts with Whisper (OpenRouter by default, or a local faster-whisper model). Every word keeps its time on the lecture clock.
3. Slide detection. A scan of the video finds stable screen intervals. It separates cursor movement from real edits, crops the slide out of the presentation editor and compares snapshots patch by patch. The comparison decides whether a change is a build step on the same slide, an edited version of the slide or a new slide. Each snapshot is taken from the original video.
4. Speech-to-slide alignment. Each word is assigned to the slide visible at the middle of its timing. The speech is then grouped into explanation units that start and end at sentence boundaries. Units shorter than 12 seconds or 20 words join a neighbor, and units longer than 150 seconds or 450 words are split.
5. Per-slide explanation. LectureScribe first estimates the cost of this stage. Requests from EduFusion students are approved automatically within the worker's cost limit. Each unit's speech and its slide images (at most three per request) then go to a vision-language model through OpenRouter. The model returns a fixed JSON format: teaching blocks (paragraph, definition, example, steps or comparison), elements marked on the slide, clarifications, takeaways and questions. Every block must cite the speech segments and images it is based on, and uncited blocks are dropped. A local optical character recognition (OCR) check confirms where each marked element sits on its slide image; elements whose position is not confirmed get no letter.
6. Assembly and publishing. Consecutive units on the same slide form one chapter. Takeaways (at most four) and questions (at most three) are gathered per chapter with duplicates removed. The notes, the review log and the cited images (as WebP, at most 1,280 pixels wide) are published to the database.
7. PDF. The worker prints the notes from the reader page with headless Chrome on A4 paper. Arabic text uses a print font that keeps the words searchable and copyable in the PDF.
8. Clean-up. The video, its scanning copy and the audio are deleted. The transcript and notes stay.

Generated diagrams follow the same rule as the text. Before a diagram is drawn, each node, arrow, table cell and chart point must be supported by the lecturer's speech or the slide text, and unsupported elements are removed. Every generated diagram starts as needing review.

### 14.4 Visual study notes and Lecture Study summaries

EduFusion offers two different kinds of lecture summary:

| Feature | Input | Output |
| --- | --- | --- |
| Lecture Study summary | The text of a stored lecture transcript | Section summaries and concepts that support grounded chat and quizzes |
| Visual study notes | A lecture video, with its speech and slides | The explanation beside lettered slide frames, with takeaways, review questions, the transcript and a PDF |

### 14.5 Gateway integration

The gateway exposes the feature under `/api/lecture-scribe/visual`. LectureScribe's default address is `https://lecturescribe-ai.onrender.com`, and `LECTURESCRIBE_API_URL` overrides it. Every route requires a signed-in account. The gateway accepts only HTTPS links on `youtube.com`, `www.youtube.com`, `m.youtube.com` or `youtu.be` that identify a single video. It forwards a normalized watch URL with the language (`auto`, `ar` or `en`) and full analysis. It identifies the student to LectureScribe with the gateway key and an opaque digest of the account, so each student sees only their own requests and notes. No student ID leaves the gateway.

For independent learners, creating and retrying a lecture count against the daily lecture allowance. Creation also passes the AI rate limiter, and opening notes counts against the daily AI allowance.

### 14.6 Reader, files and limits

The notes reader is LectureScribe's own page. The gateway serves it on the EduFusion origin under the same prefix, so the student's session cookie authorizes its requests. The gateway rewrites the reader's file links to that prefix and inserts a `vn-base` meta tag. Only the reader's own files, the note JSON, images and PDFs are relayed. Static paths must match an allowlist and may not contain `..`. Job and request identifiers must be 32 lowercase hexadecimal characters.

Ordinary calls have a 30-second budget and status checks 15 seconds. Note JSON may be up to 16 MiB, and images and reader files up to 8 MiB. PDF downloads may be up to 48 MiB within 170 seconds. Notes are requested in final mode unless draft mode is asked for, and PDFs default to draft mode. LectureScribe outages and credential failures reach the student as a generic temporary-unavailability message.

### 14.7 Testing and known limits

Gateway tests in `lectureVisual.test.js` and component tests in `VisualNotesSection.test.jsx` check per-account isolation, input validation, the reader and file allowlists, error mapping and the interface states against a simulated LectureScribe service.

Generated explanations can be wrong or incomplete, so students should check them against the lecture. The team has not yet measured slide-detection recall or alignment accuracy against human annotations.

## 15 Academic Chatbot

### 15.1 Routing and knowledge boundaries

The Academic Chatbot answers two kinds of questions. The gateway's academic assistant answers questions about a student's own academic standing from records the student is authorized to read. All other questions go to the EduFusion chatbot service, a retrieval-augmented generation (RAG) service that the team built in the `GraduationGroup101/EduFusion-Chatbot` repository and deployed separately from the gateway.

Each request carries a bounded question and a conversation session identifier. A student who asks about another student's records receives a refusal in English or Arabic, and only the student's own records are shared. Administrators can ask about a named student or request the current at-risk list. Learner accounts have no academic record, so their questions go to the chatbot service. Private academic exchanges stay in the gateway's local history and are not sent to the chatbot service.

The academic assistant uses the Groq API, a third-party model API, to classify the question and word the answer. When the model is unavailable, the assistant still answers with deterministic wording built from the same records.

### 15.2 Identity and workspaces

In identity mode (CHATBOT_IDENTITY_MODE=rs256), the gateway signs a short-lived RS256 token for each call to the chatbot service. The token carries a hashed owner subject and a personal workspace, and it expires after 120 seconds. The chatbot service accepts a request only with a valid token and an active grant stored in its own database. A first request can provision an absent personal workspace with a separate 45-second token.

The conversation identifier is derived from the namespaced owner and the local session ID. Document mode can include validated document UUIDs. Upload, deletion, original-content download and lecture import go through gateway routes. The browser never chooses an owner identity for the chatbot service.

### 15.3 Private and shared documents

Students upload private documents as binary bodies of up to 2 MiB with a plain filename. The chatbot service accepts TXT, Markdown, JSON and text-based PDF files. Importing a lecture requires that the caller owns the saved LectureScribe job. The import uses the transcript text already stored, so it starts no new transcription.

Shared documents are readable by authenticated users where configured, and only administrators manage them. Downloads carry a restrictive content security policy and an attachment disposition.

### 15.4 Retrieval pipeline

The chatbot service starts with no academic content and loads no bundled corpus. Its retrieval flow has five stages:

1. Contextual chunking of each uploaded document.
2. Normalized embeddings for each chunk.
3. Dense retrieval in a Qdrant vector store combined with BM25 keyword ranking.
4. Reciprocal-rank fusion of the two result lists.
5. A grounded completion from a hosted language model.

When retrieval finds no relevant evidence, the service returns a no_source status without calling the model. Operators configure the embedding and chat models through environment variables; both run on third-party model APIs. Document metadata, access grants and conversation history live in the service's MongoDB database. The gateway does not connect to MongoDB or Qdrant directly.

### 15.5 Conversation history

In identity mode, the chatbot service owns non-academic conversation history, retrieval storage and document revocation. The gateway does not copy those answers into its local chat history. When identity mode is off, the gateway scopes conversation IDs, sends only general history and stores completed exchanges locally. General chat rejects session IDs that start with lecture:, because those conversations belong to the lecture workspace.

### 15.6 Reliability and failure behavior

A chatbot request has an overall deadline of 80,000 ms, including local authentication and storage. The health check has an 8,000 ms budget. When the caller leaves, cancellation stops the pending work and no further model call starts. Empty or malformed responses become typed invalid-response failures instead of empty answers. Retry hints and the Retry-After header let the interface distinguish busy, timeout, identity and configuration failures.

The health check does not create a workspace or call a paid model. In identity mode it reports real_ai_verified=false, which means it confirms connectivity, not answer quality.

### 15.7 Evaluation

Gateway tests cover identity mode, document ownership, history scoping, unreachable dependencies, invalid responses, request deadlines and interface recovery. The chatbot service has its own tests for workspace isolation, shared knowledge, authentication, reliability and the vector store contract. Answer correctness in Arabic and English has not yet been measured against source-grounded references.

## 16 Lecture Study: local retrieval and practice

### 16.1 Inputs and preparation

Lecture Study turns a stored lecture transcript into a study space with a summary, a lecture chat and practice quizzes. It is an optional workflow, enabled by its feature flag, with its own learning database. Its engine lives in this repository under services/lecture-study and runs a local language model.

Lecture Study summarizes the text of a stored transcript into sections and concepts. Visual study notes are a different feature: LectureScribe turns a lecture video into notes beside lettered slide frames, described in [Visual study notes](../../docs/ai/visual-study-notes.md).

Lecture Study accepts a validated lecture source or imports a LectureScribe job that the student owns. An optional course link is checked against the student's enrollment in the main database. For an import, the gateway trusts only the stored LectureScribe job as the source, not transcript text or arbitrary URLs sent by the browser.

A source_key deduplicates prepared content, and study_members controls who can open it. The queue records prepare, chat and quiz jobs with an owner request key. A worker claims each eligible job under a database lock with a lease, a time-limited claim that it renews while the job runs. The worker starts the Python engine and exchanges JSON Lines (JSONL) messages over standard input and output. It reuses a stored transcript when one exists before it asks the team's LectureScribe service. A model failure marks the job as failed or retryable, never as ready.

### 16.2 Processing and retrieval

The engine uses qwen2.5:7b-instruct by default through an Ollama-compatible endpoint. Operators can change the model with LECTURE_STUDY_MODEL. With embeddings enabled, intfloat/multilingual-e5-small runs on the CPU and produces normalized 384-dimensional embeddings, with trust_remote_code=false. Queries and passages receive their matching prefixes. A lexical mode, which matches words only, is also available.

Preparation splits the transcript into chunks with stable IDs and sections, and rejects a lecture that produces more than 500 chunks. It then produces section summaries and concepts and validates their citations. Chat combines lexical retrieval with the embeddings when they are present. Each answer uses a bounded evidence selection of about 6,000 characters plus recent conversation context. When no evidence matches, the engine returns a no-evidence answer without citations. The Node gateway checks the generated JSON again before it stores the result.

The engine follows the transcript language, or detects it from the script of the text, and answers in English or Arabic. Prompts mark the lecture evidence as quoted, untrusted data to reduce prompt injection.

### 16.3 Outputs and practice

A prepared lecture provides the transcript, summary, sections, concepts and chunks. Chat returns an answer, citation identifiers and the retrieval mode. Quizzes contain multiple-choice (mcq), true/false (tf) or essay items with prompts, choices where needed, answers, explanations, concepts and citations. The gateway checks the requested item count, duplicate prompts, answer types, distinct multiple-choice options and the presence of an essay rubric.

Quiz attempts belong to their owner and are idempotent. The recommendation route aggregates objective feedback. A concept counts as weak when it has at least three graded answers and fewer than 60% of them are correct. When weak concepts exist, the response suggests next steps, such as reviewing the cited lecture sections. A linked EduPredict prediction can appear as context, and the response states academic_records_changed=false. Recommendations follow this fixed rule rather than a trained personalization model.

### 16.4 Operational constraints

Jobs have lease tokens, automatic attempt limits and a separate retry budget. Daily usage is kept in study_usage, so deleting visible work does not reset a student's usage count. Preparing a long lecture can take time; worker heartbeats and stage changes show progress. Each generation call allows a 240-second HTTP timeout.

### 16.5 Evaluation

The Python tests replace generation and embedding with test doubles and check normalization, retrieval and validation without downloading models. Gateway tests cover the queue, ownership, attempts, usage and membership. Retrieval recall, answer correctness and performance on a production Ollama host have not yet been measured.

## 17 Oral Exam: adaptive voice practice and scoring

### 17.1 Material and preparation

Oral Exam is a timed voice conversation in which an AI examiner asks questions about a lecture and adapts its follow-up questions to the student's answers. The gateway orchestrates the whole session. A student can practice on a ready Lecture Study lecture that they own, a saved transcript they have access to, or pasted text of 100 to 90,000 characters with a title.

Uploaded documents pass through a bounded extraction worker before a session starts. The extraction route returns normalized text for the student to review and does not create an exam by itself. The server resolves the source and builds the private examiner context.

The feature needs ORAL_EXAM_ENABLED, a language-model API key, an ElevenLabs API key and both an Arabic and an English voice identifier. By default, the model transport uses the OpenRouter API with openai/gpt-oss-120b. Operators can set a validated base URL and model instead. The Groq transport used by other modules is separate from this default.

### 17.2 Interaction and adaptive control

Starting an exam stores a fixed ten-minute deadline. The first question can be prepared while the student reads the instructions. The WebSocket connection claims a session lease, an exclusive, time-limited claim on the session, so only one connection drives an exam at a time. It sends the saved questions, audio and clock updates. ElevenLabs speech-to-text (STT) uses scribe_v2_realtime with pcm_16000 audio and commits each answer on voice activity detection (VAD). ElevenLabs text-to-speech (TTS) uses eleven_flash_v2_5 with MP3 output.

The examiner classifies each response as an answer or a conversational control: repeat, clarify, dont_know or unclear. Control exchanges stay attached to the current question and are not scored. Allowances limit how often a student can ask for clarification on one question. The examiner tracks core, follow-up and bonus questions separately. If the model proposes a malformed next question, the session recovers after saving the accepted assessment. A reconnect does not re-grade a saved answer when only its next question failed.

### 17.3 Grounding and grading

Zod schemas validate every structured model output. Each new question selects evidence-backed criteria and citation IDs from the server context. Assessment validation checks that cited evidence belongs to the question's scope before it stores the assessment. Citation IDs record which evidence the model used; they do not confirm its judgment. Grounding versions keep earlier sessions readable.

grading.js computes the final core report:

| Dimension | Weight |
| --- | --- |
| Understanding | 35% |
| Accuracy | 35% |
| Completeness | 20% |
| Communication | 10% |

For a concept with follow-ups, the initial assessment contributes 60% and the mean follow-up assessment 40%. Without follow-ups, the initial assessment stands alone. Concept scores are then averaged. Only valid answered turns count, and the report lists incomplete coverage and unassessed answers. The number of required concepts defaults to five and can be configured from one to eight.

An optional bonus uses the best completed bonus assessment. It requires all core concepts to be completed and adds at most five points; the final score is capped at 100. A model-written narrative accompanies the score but does not change it. Core results and the narrative have separate states, so a model failure keeps the saved score and lets the student retry the feedback.

The results view shows the overall score, the four weighted dimensions, what went well, what to work on and the topics explored. The example below, from the 28 September 2026 build, uses test data.

![Oral Exam results view with test data](../reviews/oral-exam/results-desktop.png)

### 17.4 Data and runtime behavior

Sessions store source metadata, the private material context, language, status, timestamps, leases, interruptions and evaluations. Turns store questions, transcripts, assessments, exchanges and rubric references. The extraction endpoint does not store uploaded file bytes. Submitted text is processed by the configured language-model API and audio by ElevenLabs, under those third-party services' own retention terms.

The realtime protocol bounds frame size and traffic, fences stale reconnects and checks heartbeats; the [WebSocket reference](../../docs/api/websocket-reference.md) describes it. While the feature is enabled, a background sweep expires sessions past their deadline and retries pending final reports. If TTS fails, the question appears as text and STT keeps working. The language-model API quota is shared by all accounts, so switching accounts does not increase it.

### 17.5 Evaluation

Tests cover material extraction, deterministic grading, grounding validation, conversation controls, leases, resume, model failures, quota handling and voice contracts with test doubles. Dated live sessions are reported in the [testing chapter](../../docs/testing/testing-and-validation.md). Agreement with human graders and speech recognition accuracy across accents have not yet been studied. Oral Exam scores are practice feedback, not academic marks.

## 18 Frontend: routing, state and accessibility

### 18.1 Application composition

main.jsx mounts the React application. App.jsx composes LanguageProvider, AuthProvider, BrowserRouter, lazy-loaded pages, Suspense and a global toast surface. DashboardLayout keeps the workspace shell while individual pages load. Reusable components include Brand, BrandedLoader, PageHeader, StatusBadge, EmptyState, ConfirmDialog, MarkdownText, ErrorBoundary and the lecture and oral exam workspaces.

The approved visual identity is the transparent image artwork in frontend/public/brand. Brand.jsx uses those image crops directly rather than recreating the typography.

### 18.2 Routes and role boundaries

| Route | View and access |
| --- | --- |
| / | Public landing page |
| /login and /register | Public account entry; registration depends on Google feature settings |
| /auth/google/complete | Public learner profile completion after Google verification |
| /register/student | Email-verified student academic-profile completion |
| /privacy and /terms | Public bilingual legal information pages |
| /dashboard/edupredict | Learner-only institutional information page; no prediction access |
| /dashboard | Authenticated workspace home |
| /dashboard/chatbot | Authenticated university, academic and document assistant |
| /dashboard/my-prediction | Student-only actual-evidence and scenario workspace |
| /dashboard/admin/at-risk | Admin-only risk inspection |
| /dashboard/admin/clock | Admin-only academic clocks |
| /dashboard/admin/chatbot-files | Admin-only shared knowledge |
| /dashboard/ai-tool | Admin-only AIToolPage: EduPredict prediction lookup by student ID and optional course |
| /dashboard/question-gen | Authenticated Quiz Generator (document question generation) |
| /dashboard/lecturescribe | Authenticated lecture library and study tools |
| /dashboard/youtube/* | Legacy redirect to LectureScribe that preserves the query and hash |
| /dashboard/oral-exam | Authenticated voice practice |
| /dashboard/account | Authenticated sessions, credentials and linked identity |

Unknown workspace paths return to /dashboard. Other unknown paths return to the public home. The sidebar shows role-specific entries, and the gateway enforces the same role guards on every request. LearnerHome provides the learner workspace, and EduPredictInstitutions is an information page; student prediction routes reject learners.

The Quiz Generator page offers a three-step difficulty slider (Easy, Medium, Hard; default Medium), question-language selection, interactive practice and an original-text fallback. VisualNotesSection lists the user's visual-note requests and opens the LectureScribe reader, proxied through the gateway, in a new tab. An advisor account is a staff account but does not gain admin routes. Advisors can sign in and use the common study tools; dedicated advisor dashboards are planned future work.

### 18.3 Authentication and state

AuthContext restores /auth/me before protected pages render. The user is held in memory. A BroadcastChannel synchronizes sign-in and sign-out between tabs. A bounded migration path exchanges a legacy localStorage token only after an unauthenticated session lookup. The client removes legacy keys after the cookie session succeeds. An outage during restore creates a retry state rather than a false sign-out.

Axios defaults to the relative /api base and sends the X-Requested-With header. A 401 response normally clears local account state and remembers a safe same-app return path. Callers that handle account bootstrap or login themselves can suppress this redirect. Chatbot service methods keep the same-origin /api base. Each module sets its own request timeout; for example, a lecture chat question waits up to 60,000 ms.

Module state lives in React hooks and service helpers; the application does not use a global Redux store. Scenario helpers keep actual and hypothetical prediction results apart. Lecture workspaces poll job state. The oral voice hook and resume helpers coordinate the microphone, audio playback, reconnection and saved sessions. The gateway authorizes every request, so retained browser state grants no access.

### 18.4 Language, responsive behavior and accessibility

The frontend ships English and Arabic dictionaries. LanguageProvider persists the language preference and falls back to the browser language. useLanguage returns right-to-left (RTL) direction for Arabic. The language of generated content is a separate per-module setting. The Arabic user guide keeps API identifiers in English.

CSS and component tests cover responsive layouts and selected motion, focus and loading states. A full manual accessibility review against the Web Content Accessibility Guidelines (WCAG) 2.2, covering keyboard navigation, screen readers, contrast, Arabic reading order and microphone fallbacks, is planned work.

## 19 Runtime interaction sequences

The diagrams in this chapter show the main runtime interactions between the browser, the gateway, the databases and the EduFusion services.

### 19.1 Google sign-in and registration

A linked Google identity signs in directly. An unlinked Google account can sign up only when registration is enabled, and signup creates an independent learner profile. Google login never matches an email address to an existing student. Student-ID signup verifies the email address separately.

![Google sign-in and registration](../diagrams/seq-google.svg)

### 19.2 Student sign-in

Invalid credentials return 401. When account storage is unavailable, the gateway returns a separate service error.

![Student sign-in](../diagrams/seq-student-login.svg)

### 19.3 Actual academic prediction

A POST refresh bypasses the gateway cache but still requests read-only inference from EduPredict. The gateway resolves the enrollment from the signed-in account, so the browser never chooses whose record is read.

![Actual academic prediction](../diagrams/seq-actual.svg)

### 19.4 Hypothetical scenario evaluation

Evaluation stops when the saved evidence is stale or invalid. Simulated values never change the academic source records.

![Hypothetical scenario evaluation](../diagrams/seq-scenario.svg)

### 19.5 Lecture transcription and persistence

LectureScribe sends its completion callback asynchronously after submission. The gateway acknowledges the callback only after it has saved the transcript.

![Lecture transcription and persistence](../diagrams/seq-transcript.svg)

### 19.6 Visual study notes

The student submits one YouTube lecture link and a lecture language (auto, ar or en). The gateway checks the session, accepts only an HTTPS link to a single YouTube video and applies the learner lecture budget. It then forwards a standard watch URL to LectureScribe with an opaque digest of the account, so each student sees only their own lectures.

While a lecture is in progress, the page polls the student's requests every six seconds. Open notes asks LectureScribe to assemble a notes job, waits until the job completes and loads the reader in a new tab. The gateway serves the reader on the EduFusion origin and rewrites its file links to `/api/lecture-scribe/visual`. It relays only allowlisted files: note JSON up to 16 MiB, images and reader files up to 8 MiB, and PDFs up to 48 MiB within 170 seconds.

![Visual study notes](../diagrams/seq-visual-notes.svg)

### 19.7 Lecture Study queue and retrieval

The Node worker exchanges JSON Lines (JSONL) messages with the Python engine, which calls the configured model. The gateway validates the enrollment in the main database before it links a lecture to a course. No foreign key crosses the two databases.

![Lecture Study queue and retrieval](../diagrams/seq-study.svg)

### 19.8 Chatbot question routing

The academic assistant inside the gateway answers questions about the student's own records. Other questions go to the EduFusion chatbot service, which stores the general conversation history. Academic and private history stays in the gateway and is not included in general chatbot requests.

![Chatbot question routing](../diagrams/seq-chatbot.svg)

### 19.9 Quiz Generator question generation

The browser sends the document, the question counts, the difficulty and, unless the student keeps Same as file, the question language. The gateway checks the session, the file type (PDF, DOCX, TXT or PPTX) and the 4 MiB limit. It accepts 0 to 10 questions per type, with at least one in total. It accepts only the exact values easy, medium and hard for difficulty, and auto, ar and en for language. Any other value returns 400 before any call to the Quiz Generator service.

Generation is synchronous under a 170-second gateway budget. The gateway parses the returned questions into a practice quiz, or sets the quiz to null when the text does not match the expected format.

![Quiz Generator question generation](../diagrams/seq-quiz.svg)

### 19.10 Oral Exam voice session and evaluation

The gateway holds a session lease, a database record that lets only one connection drive an exam at a time. Third-party speech and model calls never hold this lease. A reconnect keeps the original deadline and every saved assessment.

![Oral Exam voice session and evaluation](../diagrams/seq-oral.svg)

### 19.11 Guarded staging release

The release controller deploys only an image built from a commit whose continuous integration (CI) run passed. It verifies the new runtime and restores the verified previous image when a release fails.

![Guarded staging release](../diagrams/seq-release.svg)

## 20 Deployment, operations and recovery

### 20.1 Environment model

Local development runs the Vite frontend on port 3000 and the Express gateway on port 5000. The Vite development server proxies /api requests to the gateway. In hosted environments, a reverse proxy serves the frontend and /api from the same origin, which the session cookies require.

EduFusion is containerized and deployed through a CI-gated staging pipeline that promotes only images built from a commit whose CI run passed. The backend Dockerfile and the staging release controller are part of the repository; the controller source lives in deploy/staging-cicd.

![Deployment configuration](../diagrams/deployment.svg)

### 20.2 CI and guarded staging promotion

Continuous integration (CI) runs on every pull request and on every push to main, with read-only access to repository contents. It installs the root, backend and frontend lockfiles and runs npm run check. It then runs the Lecture Study and release-controller Python tests and audits production dependencies at high severity. CI uses mocked AI services, so a passing run does not exercise live models.

The staging release controller checks the main branch every minute. It accepts a commit only when push-event CI passed for that exact commit SHA, repository, branch and workflow. It rechecks the branch before activation. It builds each image from a bounded source archive that rejects links and path traversal. One global lock serializes all promotions. A release is accepted only when the running image matches its recorded provenance and expected service specification and passes three consecutive health checks.

Each service has its own activation rules:

- **Backend.** A protected migration adapter takes an encrypted backup, restores it in isolation, checks compatibility and applies reviewed additive auth migrations before the new image starts.
- **LectureScribe.** A cold-snapshot adapter drains active jobs, confirms that no process writes to the volume and checks that both the old and new versions can read the snapshot.
- **University chatbot.** Activation replaces only the application container and checks that its data stores remain unchanged.

The repository ships the controller policy as a disabled template; operators enable each target after review. The controller keeps a failed commit for operator review instead of retrying it indefinitely. It also rechecks each accepted release for drift without rebuilding it automatically.

### 20.3 Startup and health checklist

1. Install the supported Node runtime and run npm ci from the committed lockfiles.
2. Create a private backend environment file from .env.example. Set the database, origin and any optional service variables for that environment.
3. Apply migrations to the intended development database. Run learning migrations on the learning database connection.
4. Start the backend and frontend. For Lecture Study, enable the feature, prepare its separate database, install the Python requirements in an isolated environment and start worker:lectures with access to the local model.
5. Check /api/health for process liveness and /api/ready for the main database and migrations. Check each module's status route for feature readiness; the Lecture Study worker heartbeat is reported separately.
6. Test account and ownership flows with disposable fixture data. A successful warm-up or health check does not show that a paid generation request succeeds.

Student-ID signup also needs PIN_SIGNUP_ENABLED and Simple Mail Transfer Protocol (SMTP) delivery, or the development-only mail fallback. Migrations 019 to 021 prepare the database for registration and learner accounts. Visual-note state is stored separately from the ordinary transcript cache, and the visual-note reader and PDF download require the LectureScribe service to be ready.

### 20.4 Monitoring and common failures

| Symptom | Check and interpretation |
| --- | --- |
| Student login returns 503 while staff login works | Check the student credential columns and the migration ledger; the gateway keeps PIN provenance validation active |
| Browser signs in but the next request is unauthenticated | Check the same-origin /api path, the Secure cookie, Host forwarding and the return origin |
| Google sign-in is unavailable or expired | Check feature flags, matching client settings, the exact callback origin and the short-lived flow state |
| Main service ready but Lecture Study unavailable | Check LEARNING_DATABASE_URL, the feature flag, learning migrations, the worker heartbeat and the model process |
| LectureScribe no longer holds a completed job | Check the transcript stored by the gateway first; an inaccessible source the user owns is reported as an error |
| Prediction shows no current result | Check the enrollment, the course clock day and the EduPredict service; a hypothetical cached result is never shown as actual |
| Chatbot ready but a real answer fails | Check the typed request code, timeout, identity configuration and quota; readiness does not include a real AI request |
| Oral exam reconnect conflict | Check the browser attempt counter, the lease status and the original deadline; the exam keeps its original time limit |
| Clock warning after an update | The clock transaction succeeded; rerun the permitted regeneration, which does not repeat the clock tick |

The gateway logs request identifiers, safe stages, the revision and known service error codes. It avoids logging tokens, full exception bodies, document text and student records. DB_LOG_QUERIES and module diagnostic switches are off by default and are meant for short private debugging sessions. Metrics dashboards, alerting, an on-call rotation and formal recovery-time and recovery-point objectives are planned operational work.

### 20.5 Backup, recovery and incidents

The operations runbooks cover PostgreSQL backup and restore, separate learning-database backup commands, protected main-database migrations and staging rollback. A complete backup includes every relevant store and its keys; a main-database dump alone cannot recover learning content or chatbot documents. Operators restore each backup in isolation and run reader checks before relying on it. Test restores stay disconnected from production services.

When a release fails, operators keep the previous immutable image, the release receipts and the private configuration baseline. Rolling back code does not drop new tables or overwrite current content with an old snapshot. The controller refuses to roll back over a third, unexpected image or an incompatible reader state. An image rollback does not reverse database migrations. For a suspected data exposure, operators revoke the affected access, preserve sanitized evidence, identify the affected services and follow the institution's notification process.

## 21 Testing, results and limitations

All results in this chapter refer to commit 14d0063 (29 October 2026) unless a row states another commit. Features merged after commit 14d0063 (learner learning path, first-time tour and compact chatbot composer) are outside the scope of these results.

### 21.1 Test strategy

We test EduFusion at three levels: automated suites that run offline on every change, a continuous integration (CI) pipeline that repeats them on GitHub, and dated live runs against the deployed EduFusion services and third-party APIs.

Backend tests use node:test and Supertest for route and contract behavior, and PGlite (an in-process PostgreSQL engine) for SQL integration. They cover credentials and Google sign-in migration, cookie sessions, allowed origins, academic ownership, scenario isolation, chatbot documents and history, deadlines, lecture storage, the Lecture Study queue, visual study notes and the Oral Exam material, model, voice and lifecycle logic. Mocks, injected generators and in-memory transports replace the AI services in these suites.

Frontend tests use Vitest, jsdom and Testing Library. They cover account restoration, route guards, navigation, risk scenarios, loading and error states, lecture workspaces, the Quiz Generator, shared knowledge and the Oral Exam voice, resume and report screens.

The Python Lecture Study suite injects model behavior to test retrieval, language handling and output validation. The deployment-controller suite exercises source and CI trust, archive safety, image pin and state checks, guarded migration and backup, and snapshot recovery offline.

### 21.2 Automated test results

All automated tests ran offline on 29 October 2026 against isolated PGlite databases with mocked AI services. The combined `npm run check` command (ESLint, backend tests, frontend tests and the production build) passed with exit code 0.

| Suite | Framework | Test files | Tests | Passed | Skipped | Scope |
| --- | --- | --- | --- | --- | --- | --- |
| Backend gateway | node:test, Supertest, PGlite | 37 | 387 | 387 | 0 | Routes, contracts, ownership and SQL integration |
| Frontend | Vitest, jsdom, Testing Library | 28 | 244 | 244 | 0 | Components, pages and API services |
| Lecture Study engine | Python unittest | 1 | 15 | 15 | 0 | Retrieval, language handling and output validation |
| Deployment controller | Python unittest | 5 | 57 | 55 | 2 | Offline release tooling; the 2 skipped tests are Linux-only and the run used Windows |

Migration replay applied all 21 main-domain and 4 learning-domain migration files to fresh PGlite catalogs without errors. Error messages printed during the backend run come from negative tests that expect a failure.

The production dependency audits for the backend and the frontend reported zero findings. The full installation audit reported six findings in frontend development dependencies (three moderate, three high), which the production audit excludes.

### 21.3 Live functional evaluation

#### 21.3.1 Quiz Generator end-to-end run (9 October 2026)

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

#### 21.3.2 Oral Exam live sessions (1 and 2 October 2026)

Each row is one disposable live session against the deployed Oral Exam with third-party speech and model APIs. The gateway computes the score from the saved per-answer assessments, and we recomputed each score independently.

| Date | Commit | Score | Coverage | Finding and follow-up |
| --- | --- | --- | --- | --- |
| 1 October 2026 | 5ecc19c | 75/100 | 4 of 5 core concepts, 7 assessed answers, 3 follow-ups, no bonus | Reconnect replayed the stored acknowledgement, and repeated text-to-speech (TTS) failures on the fifth question closed the session. Commit 60dc839 added a text-and-microphone fallback. A report saved before migration 011 kept its original 91/100. |
| 1 October 2026 | 60dc839 | 93.2/100 (core 91, bonus +2.2) | 5 of 5 core concepts, 8 assessed answers, 3 bonus questions | Feedback expected techniques absent from the supplied notes. Migration 012 added source-grounded grading criteria. |
| 2 October 2026 | f8dfd0f | 96/100 | 5 of 5 core concepts, 1 follow-up, 1 bonus, 7 assessed and 0 unassessed answers | Closing and detailed feedback succeeded. One Groq HTTP 400 `json_validate_failed` response recovered on retry. |

### 21.4 Manual release checks

Before a release, we recommend these manual checks with sanitized fixtures: the same-origin cookie lifecycle, the configured Google callback, denial of access to another owner's data, current and stale scenario behavior, the signed lecture callback, worker crash and reclaim, Oral Exam reconnect and deterministic report persistence. The two Linux-only controller tests run on Linux before a release.

When an API or ownership boundary changes, add positive and negative contract tests, then update the endpoint reference and the traceability matrix. A successful build does not replace authentication and database integration tests. The test file inventory appendix lists every test file.

### 21.5 Limitations and threats to validity

- **Prediction accuracy.** We did not evaluate EduPredict's accuracy, calibration or fairness with EduFusion students. The tests check how the gateway requests, caches and isolates predictions, not whether the predictions are correct.
- **Generated content quality.** Experts did not grade generated questions, visual study notes, chatbot answers or Oral Exam feedback at scale. The quiz run checked counts, format and language, not factual correctness. Generated content can contain errors, and students should check it against the source.
- **Quiz difficulty.** The live quiz run predates the difficulty slider. We have not measured how strongly generated questions differ between Easy, Medium and Hard.
- **Visual study notes.** The automated tests use a mocked LectureScribe service. We have not measured the accuracy of slide detection, speech-to-slide alignment or the per-slide explanations.
- **Oral Exam sample size.** Each live Oral Exam result is a single session. The sessions show that the workflow completes end to end, not how reliably it scores across students.
- **Service availability.** The EduFusion services run on free hosting tiers, and third-party APIs (OpenRouter, Groq, ElevenLabs) limit free capacity. Health checks report that a service responds, not that model capacity is available.
- **Accessibility.** We have not carried out a formal Web Content Accessibility Guidelines (WCAG) audit. Responsive layout was checked only at the three widths of the quiz run.
- **Browser and hardware coverage.** The jsdom tests do not exercise microphone permissions, audio hardware or mobile networks. We ran no load test.
- **Educational impact.** We have not run a usability study or measured learning gains.

## 22 Conclusion and future work

### 22.1 Achievements against the objectives

EduFusion AI brings six learning modules into one authenticated, bilingual workspace: EduPredict, LectureScribe with visual study notes, the Quiz Generator, Lecture Study, the Academic Chatbot and the Oral Exam. Students move from a risk explanation to lecture transcripts and illustrated lecture notes, then practise with generated questions at a chosen difficulty and with adaptive oral questioning on the same material. The gateway enforces sessions, per-account ownership and usage limits for every module, and the automated test suites reported in Chapter 21 pass at the documented baseline.

### 22.2 Challenges and lessons learned

Integrating several independently deployed AI services behind one gateway required strict contracts for identity, timeouts and failure handling. Long-running work such as lecture processing and visual notes needed durable job state, so that students keep their results when a service restarts. Voice practice required careful connection management to keep one active session per student.

### 22.3 Future work

Future work includes running the planned educational evaluation with students (Chapter 4), measuring EduPredict calibration and fairness, evaluating how well generated questions match each difficulty level, adding dedicated advisor dashboards, completing a formal WCAG 2.2 accessibility audit and load testing the deployed services.

## References

This report follows these documentation and engineering frameworks. Academic references for the related work are listed in Chapter 2.

- [Diataxis](https://diataxis.fr/): documentation types (tutorials, how-to guides, reference and explanation).
- [arc42](https://arc42.org/): architecture documentation structure.
- [C4 model](https://c4model.com/): context, container and component views.
- [OpenAPI 3.1.0](https://spec.openapis.org/oas/v3.1.0.html): HTTP reference format.
- [OWASP ASVS 5.0](https://asvs.owasp.org/): security review categories.
- [NIST AI RMF](https://www.nist.gov/itl/ai-risk-management-framework): AI evaluation and risk framing.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): accessibility criteria.
- [Model Cards for Model Reporting](https://arxiv.org/abs/1810.03993): model transparency reporting.

## Appendix A: Student guide (university-enrolled)

EduFusion gives students enrolled through their university one workspace for academic risk prediction, lecture transcripts and visual study notes, practice questions, academic chat and oral exam practice. Each task below lists its goal, the steps with the on-screen labels in **bold**, and the expected result.

### A.1 Before you start

You need an active student account. You sign in with your university student ID and PIN, or with a Google account that is already linked to your student account. Creating an account with **Sign up with Google** makes an independent learner account, which has no university record or course enrollment; see the Independent learner guide.

### A.2 Create a student account with your student ID

Goal: create your own student account when your institution allows self-registration.

1. Open EduFusion and select **Create account**.
2. Select **Create an account with your student ID**.
3. Enter your email address and select **Send code**.
4. Type the 6-digit code from the email into **Verification code** and select **Confirm**. The code expires after 10 minutes. You can request a new one with **Resend code** after one minute. After five wrong entries, request a new code.
5. Enter your **Full name**, **Student ID**, **Course** and the other academic details.
6. Choose a **PIN** of at least 6 characters (very long PINs are rejected) and repeat it in **Confirm PIN**.
7. Select **Continue**, then **Create account**.

Expected result: the message **Your account is ready!** appears. From now on you sign in with your student ID and PIN. If the page shows **Registration is unavailable**, your institution creates accounts for you; use the account it gave you.

### A.3 Sign in

Goal: open your EduFusion dashboard.

1. Open EduFusion and select **Sign in**.
2. In **Student ID or username**, enter your university student ID.
3. In **PIN or password**, enter your PIN.
4. Tick **Keep me signed in on this device** only on a personal device. You then stay signed in for up to 30 days.
5. Select **Sign in**. If your Google account is linked, you can select **Continue with Google** instead.

Expected result: your dashboard opens. EduFusion does not match a Google account to a student account by email address; you link Google yourself from your account page.

### A.4 Manage your PIN, devices and Google link

Goal: keep your account secure.

1. Select your name at the bottom of the sidebar. The **Account & security** page opens.
2. To change your PIN, fill in **Current PIN**, **New PIN** and **Confirm new PIN**, then select **Save**. If you have just signed in with Google, the current PIN is not needed.
3. Under **Where you are signed in**, select **Sign out** next to a device you do not recognize, or **Sign out everywhere**.
4. Under **Google account**, select **Link Google** to sign in with one click and to reset a forgotten PIN. **Unlink** removes the link.

Expected result: after a PIN change, the message **PIN updated. Other devices were signed out.** appears. If you forget your PIN and Google is linked, select **Forgot your PIN?** on the sign-in page, continue with Google, then set a new PIN on this page.

### A.5 View your risk prediction and try a what-if plan

#### A.5.1 Check your current prediction

Goal: see how likely you are to be at risk in a course.

1. Select **EduPredict** in the sidebar.
2. Choose a course in **Course**.
3. Read **Your records today**: course day, active days, days since last activity, average score, submission rate and average days late.
4. Read **Actual academic prediction**: **Risk level**, **Probability**, **At risk**, **Day** and **Reasons**.
5. To refresh the result, select **Rerun actual prediction**.

Expected result: the prediction is labelled **From real records**. The prediction is a guide that needs human interpretation; it is not a final judgment of your performance. If you are not enrolled in any course, EduPredict cannot show a prediction.

#### A.5.2 Build a what-if scenario

Goal: see how a change in your study behavior could change your risk.

1. Under **What would you like to explore?**, choose one or more changes:
   - **Study activity**: **Extra quiz interactions**, **Extra forum interactions**, **Extra study material interactions** and **Spread over the last (days)**.
   - **Latest graded work**: **Try a different score**.
   - **Missed assessment**: **Add a submission** (shown only when an assessment is due and still unsubmitted).
2. Select **Save & evaluate scenario**. Saving replaces your previous saved scenario.
3. Compare the two results under **Current vs scenario**.
4. Optionally select **Use as my learning plan** to keep the scenario's targets as your plan. **Remove learning plan** removes it.
5. To show the scenario as your current view, select **Use saved scenario as current prediction**. **Use original prediction** switches back.
6. If the scenario shows **Records changed** or **Out of date**, select **Re-evaluate with today's records**. Select **Delete scenario** when you no longer need it.

Expected result: the scenario result is labelled **Hypothetical scenario prediction**. A scenario is stored separately and never changes your grades, activity or actual prediction.

### A.6 Transcribe a lecture with LectureScribe

Goal: turn a YouTube lecture into a readable transcript.

1. Select **LectureScribe** in the sidebar.
2. Paste the lecture link into **YouTube lecture URL**.
3. Choose the **Lecture language**: **Detect automatically**, **Arabic** or **English**. The transcript stays in the spoken language; nothing is translated.
4. Under **Processing mode**, choose **Fast output** (transcript with automatic paragraphs) or **Better formatting** (headings and paragraphs, in the lecture's own language).
5. Select **Create transcript**.
6. Follow the progress bar. You can leave the page; the lecture keeps processing on the server.

Expected result: the message **Transcript is ready** appears and the lecture is listed under **Saved lectures**. Saved lectures open even when the transcription service is offline. Each saved lecture offers **Ask this lecture**, **Generate questions** and **Oral exam**.

### A.7 Study a saved lecture with Lecture Study

Goal: get section summaries, lecture chat and practice questions for one lecture. This option is available when your institution has enabled Lecture Study; the LectureScribe form then shows **Lecture title (optional)** and the button **Save lecture**.

1. On the **LectureScribe** page, paste the link, choose the language, optionally choose your course and enter a title.
2. Select **Save lecture**. Preparation continues in the background.
3. In **My study library**, select **View transcript and summary** for the lecture.
4. Use the tabs: **Summary**, **Lecture chat**, **Practice questions**, **Transcript** and **Sources**.
5. In **Practice questions**, set the counts, choose **Whole lecture** or one section in **Content**, and select **Generate lecture questions**. Answer the questions and select **Submit practice answers**.
6. Select **Start Oral Exam** to practise this lecture aloud.

Expected result: chat answers include references to the lecture text, and **Your previous attempts** lists your practice history. If preparation fails, select **Retry lecture preparation**. Practice results are separate from academic grades and prediction inputs.

### A.8 Create visual study notes from a lecture video

Goal: turn a full lecture video into an illustrated written summary.

1. On the **LectureScribe** page, scroll to the **Visual study notes** section.
2. Paste one lecture link into **YouTube lecture URL**.
3. Choose the **Lecture language**: **Detect automatically**, **Arabic** or **English**.
4. Select **Make visual notes**.
5. Follow the current stage in the list, for example **Downloading the video**, **Finding the slides**, **Explaining each slide** and **Printing the PDF**. Processing usually takes 5 to 15 minutes, and you can leave the page.
6. When the lecture shows **Ready**, select **Open notes**. The notes open in a new tab.

Expected result: the notes show the lecturer's explanation beside the slides being explained. Letters (A, B, C …) link each point on a slide to the matching passage. The notes end with key takeaways and review questions, and you can download them as a PDF. Lectures that show slides give the best results. If a lecture shows **Stopped**, select **Try again**. A lecture can be cancelled while it is queued (**Waiting in the queue**) or awaiting approval; the **Cancel** button appears only in those states. This section is in English only. Check the explanations against the lecture.

### A.9 Generate practice questions with the Quiz Generator

Goal: create a practice quiz from your own course file.

1. Select **Quiz Generator** in the sidebar.
2. Select **Upload course file** and choose a PDF, DOCX, PPTX or TXT file of up to 4 MB.
3. Set the number of **Multiple Choice**, **True / False** and **Essay** questions with the minus and plus buttons. You can request up to 10 questions per type and at least one in total.
4. Move the **Difficulty** slider to **Easy**, **Medium** or **Hard**. Medium is the default. The hint below the slider describes each level: Easy "Recall key facts and definitions", Medium "Explain and apply the main ideas", Hard "Analyze, compare and solve multi-step problems".
5. Choose the **Question language**: **Same as file**, **Arabic** or **English**.
6. Select **Generate N Questions** (N is the total you requested). Longer files can take up to three minutes.
7. In the **Practice view**, answer the multiple-choice and true/false questions and select **Check answers** to see your score. For essay questions, compare your answer with the **Model answer**. Select **Try again** to answer again.
8. Select **Text view** to see all questions as plain text, and **Copy questions** to copy them. **Reset** clears the form.

Expected result: the **Generated Questions** panel shows your quiz. Scores are calculated in your browser and are not saved. The difficulty setting applies to the Quiz Generator only; lecture questions in LectureScribe and Lecture Study have no difficulty setting. Generated questions can contain errors; check them against the source.

### A.10 Ask the Academic Chatbot

Goal: get explanations in Arabic or English, from general knowledge, shared university documents or your own documents.

1. Select **Academic Chatbot** in the sidebar.
2. Choose a **Conversation mode**: **General tutoring and shared knowledge** or **My documents**.
3. In **My documents**, add a file with **Add a personal document** (text PDF, TXT, MD or JSON, up to 2 MB). Select up to 20 documents, or leave all unchecked to search your whole library. To use a saved lecture, enter its ID in **Saved lecture job ID** and select **Import my saved transcript**.
4. Type your question in the message box and send it.
5. Read the answer and check **Sources referenced**.

Expected result: the answer appears in the conversation. Questions about your own progress, such as "Am I at risk in any of my courses?", are answered from your academic records and marked **From EduFusion academic records**. Your personal documents stay private to your account; upload only your own material. **Clear** deletes the conversation history.

### A.11 Practise with the Oral Exam

Goal: rehearse explaining a topic aloud to an AI examiner for up to 10 minutes.

1. Select **Oral Exam** in the sidebar.
2. Under **Saved lecture**, choose a completed lecture, or choose **Use my own text**. With your own text, paste at least 100 characters of notes or use **Upload study material** (PDF, Word, PowerPoint .pptx, Markdown or plain text, up to 4 MB). Review the extracted text and enter a **Material title**.
3. Choose the **Exam language**: **English** or **العربية**.
4. Select **Prepare exam**.
5. Select **Check microphone** and allow microphone access in your browser.
6. Select **Start oral exam** and answer each question aloud. You can ask the examiner to repeat or clarify a question. If the audio does not play, read the question on screen.
7. If the connection drops, select **Reconnect**. The timer keeps running during a disconnection.
8. Select **End exam** when you finish, or wait for the time to run out.

Expected result: **YOUR EXAM REVIEW** shows your score, strong areas, areas that need improvement and overall feedback. If detailed feedback is not ready, select **Retry detailed feedback**. The practice score is separate from your course grades. Your voice is sent to a third-party speech service during the exam; EduFusion saves the final transcript and feedback, not audio recordings.

### A.12 Troubleshooting

| Message or problem | Meaning | What to do |
| --- | --- | --- |
| **That ID or PIN is not correct.** | The student ID or PIN does not match. | Check both and try again, or use **Forgot your PIN?**. |
| **The server is waking up.** | The server is starting after a quiet period. | Wait up to a minute. |
| **Your session ended. Please sign in again.** | Your sign-in expired. | Sign in again. |
| **This Google account is not linked to an EduFusion account yet.** | Google is not linked to your student account. | Sign in with your student ID and PIN, then select **Link Google** on **Account & security**. |
| **This account is disabled.** | Your institution has disabled the account. | Contact your institution's EduFusion administrator. |
| EduPredict shows **No enrollments found**. | You are not enrolled in a course. | Contact your institution's EduFusion administrator. |
| **The transcription service is waking up or offline.** | LectureScribe is starting or temporarily unavailable. | Saved lectures still open. Try the new lecture again in a minute. |
| **Processing is paused on the server right now.** | Visual notes processing is paused. | Wait; your lecture stays in the queue and starts on its own. |
| **Choose a file up to 4 MB** | The Quiz Generator file is too large. | Split the file or choose a smaller one. |
| The Quiz Generator shows **Service unavailable**. | The Quiz Generator service is temporarily unavailable. | Prepare your file and question counts, then try again later. |
| **That lecture could not be found.** | The lecture was removed or belongs to another account. | Open the lecture from your own **Saved lectures** list. |
| **You do not have access to that page.** | The page is not part of the student workspace. | Use the pages listed in your sidebar. |

For enrollment or account problems, contact your institution's EduFusion administrator.

## Appendix B: Independent learner guide

Independent learners use EduFusion with a Google account and without a university record. A learner account includes the Academic Chatbot, LectureScribe with visual study notes, the Quiz Generator and the Oral Exam. Each task below lists its goal, the steps with the on-screen labels in **bold**, and the expected result.

### B.1 Create a learner account

Goal: start using EduFusion as an independent learner.

1. Open EduFusion and select **Create account**.
2. Select **Sign up with Google** and choose your Google account. EduFusion reads only your name and verified email address.
3. On **Set up your learner profile**, choose your **Education level**. **Age** and **Gender** are optional.
4. Select **Start learning**.

Expected result: your dashboard opens with **Welcome**, your name, and one card per tool. A learner account has no student record, course enrollment, grades or academic prediction history. If you are already enrolled at a university that uses EduFusion, sign in with your student account instead; a new learner account does not receive your university records. If the page shows **Signing up with Google is not available right now.**, learner signup is switched off.

### B.2 Sign in and manage your devices

Goal: open your dashboard and control where you are signed in.

1. Open EduFusion, select **Sign in** and select **Continue with Google**.
2. Choose the same Google account you signed up with.
3. To review your devices, select your name at the bottom of the sidebar. The **Account & security** page opens.
4. Under **Where you are signed in**, select **Sign out** for one device or **Sign out everywhere**.

Expected result: your dashboard opens. A learner account signs in with Google only. It has no PIN or password, and Google stays linked because it is your only way to sign in.

### B.3 Use the study tools

The study tools work the same way as in the Student guide (university-enrolled). Follow the procedures there for these tasks:

- Transcribe a lecture with LectureScribe.
- Study a saved lecture with Lecture Study, when it is enabled.
- Create visual study notes from a lecture video.
- Generate practice questions with the Quiz Generator, including the **Difficulty** slider (**Easy**, **Medium**, **Hard**), the **Question language** choice and the **Practice view**.
- Ask the Academic Chatbot in **General tutoring and shared knowledge** or **My documents** mode.
- Practise with the Oral Exam.

Visual study notes work the same way for learners; creating or retrying a lecture uses your daily lecture allowance and opening notes uses your AI allowance.

Learners do not have course enrollments, so the Lecture Study course option and questions about academic progress in the chatbot do not apply. Generated questions and answers can contain errors; check them against the source.

### B.4 Learn about EduPredict

Goal: understand what EduPredict offers.

1. Select **EduPredict** in the sidebar.
2. Read the **For Educational Institutions** page.

Expected result: the page describes EduPredict, the early-warning analytics that partner institutions use for their enrolled students. Learner accounts cannot run predictions or see academic data. The page also lists advisor dashboards, which are planned future work.

### B.5 Daily usage limits

Learner accounts have daily limits on tools that use AI processing. Each tool has a personal daily allowance and a capacity shared by all learners. The institution running EduFusion can change these values.

| Allowance | Used by | Your daily default | Shared daily default for all learners |
| --- | --- | --- | --- |
| AI requests | Chatbot questions, Quiz Generator requests, lecture chat and lecture questions, transcription requests, opening visual notes, oral exam feedback | 40 | 2,000 |
| Lecture operations | New transcriptions, saved Lecture Study lectures and their retries, new visual notes and their retries | 3 | 100 |
| Oral exams | Starting an oral exam | 3 | 100 |
| Uploads | Chatbot documents, Quiz Generator files, oral exam study material | 20 | 1,000 |

When you reach your own allowance, the message **You have reached the daily limit for this tool. Please try again later.** appears. When all learners together reach the shared capacity, the message **This tool has reached its daily capacity for public accounts. Please try again later.** appears, even if you still have personal allowance left. Try again the next day. A new account does not add shared capacity.

### B.6 Troubleshooting

| Message or problem | Meaning | What to do |
| --- | --- | --- |
| **Signing up with Google is not available right now.** | Learner signup is switched off. | Try again later or contact the institution running EduFusion. |
| **The Google sign-in took too long or was already used.** | The Google step expired. | Start again from **Sign in** or **Create account**. |
| **Your Google email address is not verified.** | Google reports the address as unverified. | Verify the address with Google, then try again. |
| **You have reached the daily limit for this tool.** | Your personal allowance for today is used up. | Try again the next day. |
| **This tool has reached its daily capacity for public accounts.** | The shared learner capacity for today is used up. | Try again the next day. |
| EduPredict shows an information page only. | Predictions need a university enrollment. | Use the other study tools. |
| **That lecture could not be found.** | The lecture was removed or belongs to another account. | Open the lecture from your own **Saved lectures** list. |

## Appendix C: Administrator guide

Administrators review students' academic risk, control the simulated academic day for each course, manage the documents the Academic Chatbot shares with all users, and review saved lectures. Administrators also use the common study tools. Each task below lists its goal, the steps with the on-screen labels in **bold**, and the expected result.

Advisor role (reserved): the system recognizes an Advisor account type, but this release provides no advisor-specific pages; advisor dashboards are planned future work.

### C.1 Sign in and find your way around

Goal: open the administrator workspace.

1. Open EduFusion and select **Sign in**.
2. In **Student ID or username**, enter the username your institution assigned to you. In **PIN or password**, enter your password. If your Google account is linked, you can select **Continue with Google** instead.
3. Select **Sign in**.

Expected result: the sidebar shows **Overview** (**Dashboard**), **Academic insights** (**At-Risk Students**, **Academic Clock** and **Academic Chatbot**) and **Learning tools** (**EduPredict**, **Oral Exam**, **Quiz Generator** and **LectureScribe**).

To change your password, select your name at the bottom of the sidebar, then fill in **Current password**, **New password** and **Confirm new password** and select **Save**. Administrator passwords must be at least 12 characters long (very long passwords are rejected).

### C.2 Review at-risk students

Goal: find the students who may need support.

1. Select **At-Risk Students**.
2. Choose a **Risk level**: **High risk**, **Medium risk** or **Low risk**.
3. Optionally choose a **Course**, or type an ID in **Search student ID**.
4. Read the list under **Latest Results**. Select **Refresh** to reload it.
5. To recompute the predictions of all students in the demonstration data, select **Run Demo Batch**.

Expected result: the list shows the matching students with their predictions for the current academic day. If no student matches, the page shows **No matching students**. Keep student information private and use it only for academic support.

### C.3 Look up one student's prediction

Goal: see the risk outlook of a single student.

1. Select **EduPredict** in the sidebar.
2. Enter the **Student ID**. Optionally enter the **Course module** and **Presentation** to narrow the search.
3. Select **Search**.

Expected result: the page shows **Risk Level**, **Probability**, **At Risk**, **Day**, **Recommended Action** and **Reasons** for that student.

### C.4 Change the academic day

Goal: move the simulated academic calendar forward or set it to a specific day.

1. Open **Academic Clock** and check the current day for each course in **Clock Snapshot**.
2. Click **Advance 1 day** or **Advance 10 days**, or type a day in **Set academic day** and click **Set all clocks**. This changes every course clock.
3. Wait for the confirmation message. If a warning says predictions could not refresh, the day change was still saved. Leave the day as it is and click **Update Predictions** later.

Expected result: the confirmation reports how many clocks changed and how many predictions were recomputed, and **Clock Snapshot** shows the new day. **Update Predictions** refreshes the predictions without changing the day.

### C.5 Manage shared chatbot documents

Goal: publish university documents that the Academic Chatbot can use in every general conversation.

1. Under **Academic insights**, select **Academic Chatbot**. The **Shared Knowledge Base** page opens.
2. Select **Upload shared document** and choose a TXT, MD, JSON or text PDF file of up to 2 MiB.
3. Review the document with **View text**.
4. Use **Rename** and **Save title** to change its title, **Replace file** to upload a new version, **Download original** to get the file back, or **Delete** to remove it.

Expected result: published documents are available to general Academic Chatbot conversations for all signed-in users. Students' private documents stay separate. Keep personal student information out of shared documents.

### C.6 Review saved lectures

Goal: see which lectures students have transcribed and saved.

1. Select **LectureScribe**.
2. In **All lecture transcriptions**, search by title, link or student, and filter by status.
3. In **Every student save**, search by student name or ID, lecture title or URL, and select **Open** to view a saved lecture.
4. In the saved lecture library, choose **All lectures** to view lecture summaries and transcripts across all accounts, or **My study library** for your own.

Expected result: you see who saved which lecture, in which language and when.

### C.7 Advisor accounts

An advisor can sign in and use the common study tools (**Oral Exam**, **Quiz Generator** and **LectureScribe**). Administrator pages, clock changes and shared document changes reject advisor accounts. The EduPredict information page mentions advisor dashboards; these are planned future work.

### C.8 Troubleshooting

| Message or problem | Meaning | What to do |
| --- | --- | --- |
| **That ID or PIN is not correct.** | The username or password does not match. | Check both and try again. |
| **Use at least 12 characters.** | The new password is too short. | Choose a longer password. |
| A warning after a clock change says predictions could not refresh. | The new day was saved, but predictions were not recomputed. | Leave the day as it is and click **Update Predictions** later. |
| **No course clocks available** | No course clock was found. | Refresh the page before changing the academic day. |
| **Failed to run predictions** | The predictions could not be recomputed. | Try again later. |
| **Shared knowledge could not be loaded.** | The shared document list is unavailable. | Reload the page; if it persists, contact the technical team. |
| **You do not have access to that page.** | The account is not an administrator account. | Sign in with an administrator account. |

## Appendix D: Arabic user guide (دليل المستخدم باللغة العربية)

يعرض هذا الملحق باللغة العربية أدلة الاستخدام الواردة في الملاحق A–C، وتظهر أسماء عناصر الواجهة كما تظهر في التطبيق.

تظهر صفحات تسجيل الدخول والحساب و«مولّد الاختبارات» وصفحات المتعلّم باللغة العربية عند اختيار العربية من زر تبديل اللغة. أما القائمة الجانبية وصفحات EduPredict وLectureScribe والمساعد الأكاديمي والامتحان الشفوي وصفحات مسؤول النظام فتظهر بالإنجليزية، ولذلك يذكر هذا الدليل اسم العنصر بالإنجليزية كما يظهر على الشاشة ويرفق به شرحًا بالعربية. تتكوّن كل مهمة من هدف، ثم خطوات مرقّمة، ثم النتيجة المتوقعة.

### D.1 دليل الطالب الجامعي

#### D.1.1 قبل البدء

لتسجيل الدخول تحتاج إلى حساب طالب مفعّل، وتدخل برقمك الجامعي ورمزك السري، أو بحساب Google مربوط بحسابك مسبقًا.

تنبيه: إنشاء حساب جديد عبر Google يُنشئ حساب «متعلّم مستقل» (يظهر في صفحة الحساب باسم «متعلّم عام»)، ولا يربطك بسجلّك الجامعي أو بأي مقرر. راجع قسم «دليل المتعلّم المستقل» أدناه.

#### D.1.2 إنشاء حساب طالب بالرقم الجامعي

الهدف: إنشاء حساب الطالب بنفسك عندما تتيح مؤسستك التسجيل الذاتي.

1. افتح EduFusion واختر «إنشاء حساب».
2. اختر «إنشاء حساب بالرقم الجامعي».
3. أدخل بريدك الإلكتروني واضغط «إرسال الرمز».
4. اكتب الرمز المكوّن من 6 أرقام الذي وصلك في حقل «رمز التحقق» واضغط «تأكيد». تنتهي صلاحية الرمز بعد 10 دقائق، ويمكنك طلب رمز جديد عبر «إعادة إرسال الرمز» بعد دقيقة واحدة. بعد خمس محاولات خاطئة اطلب رمزًا جديدًا.
5. أدخل «الاسم الكامل» و«الرقم الجامعي» واختر «المساق»، ثم أكمل باقي البيانات الدراسية.
6. اختر «الرمز السري» بطول 6 أحرف على الأقل (يُرفض الرمز الطويل جدًا)، وأعد كتابته في «تأكيد الرمز السري».
7. اضغط «متابعة» ثم «إنشاء الحساب».

النتيجة المتوقعة: تظهر رسالة «حسابك جاهز!»، وتدخل بعدها برقمك الجامعي ورمزك السري. إذا ظهرت صفحة «التسجيل غير متاح» فمؤسستك هي التي تنشئ الحسابات، فاستخدم الحساب الذي زوّدتك به.

#### D.1.3 تسجيل الدخول

الهدف: الوصول إلى لوحتك في EduFusion.

1. افتح EduFusion واختر «تسجيل الدخول».
2. أدخل رقمك الجامعي في حقل «الرقم الجامعي أو اسم المستخدم».
3. أدخل رمزك السري في حقل «الرمز السري أو كلمة المرور».
4. فعّل خيار «إبقائي مسجّلاً على هذا الجهاز» على جهازك الشخصي فقط؛ إذ تبقى مسجّلًا حتى 30 يومًا.
5. اضغط «تسجيل الدخول». وإذا كان حساب Google مربوطًا بحسابك فيمكنك اختيار «المتابعة باستخدام Google» بدلًا من ذلك.

النتيجة المتوقعة: تفتح لوحتك. لا يربط EduFusion حساب Google بحساب الطالب بمجرد تطابق البريد الإلكتروني؛ بل تربطه أنت من صفحة الحساب.

#### D.1.4 إدارة الرمز السري والأجهزة وربط Google

الهدف: الحفاظ على أمان حسابك.

1. اضغط اسمك أسفل القائمة الجانبية، فتفتح صفحة «الحساب والأمان».
2. لتغيير الرمز السري أدخل «الرمز السري الحالي» و«الرمز السري الجديد» و«تأكيد الرمز الجديد»، ثم اضغط «حفظ». إذا سجّلت الدخول بـ Google للتو فلا حاجة إلى الرمز الحالي.
3. في قسم «الأجهزة المسجّلة» اضغط «تسجيل الخروج» بجانب أي جهاز لا تعرفه، أو اضغط «الخروج من كل الأجهزة».
4. في قسم «حساب Google» اضغط «ربط Google» لتدخل بنقرة واحدة ولتستعيد رمزك السري إذا نسيته. ويلغي زر «إلغاء الربط» هذا الربط.

النتيجة المتوقعة: بعد تغيير الرمز تظهر رسالة «تم تحديث الرمز السري، وتم تسجيل الخروج من الأجهزة الأخرى.». إذا نسيت رمزك السري وكان Google مربوطًا، فاضغط «نسيت الرمز السري؟» في صفحة الدخول، وتابع باستخدام Google، ثم عيّن رمزًا جديدًا من صفحة الحساب.

#### D.1.5 عرض التنبؤ بالخطر الأكاديمي في EduPredict

الهدف: معرفة مدى احتمال تعثّرك في مقرر.

1. اختر «EduPredict» من القائمة الجانبية.
2. اختر المقرر من قائمة «Course».
3. راجع قسم «Your records today» (سجلاتك اليوم): يوم المقرر، وأيام النشاط، والأيام منذ آخر نشاط، ومتوسط الدرجات، ونسبة التسليم، ومتوسط أيام التأخير.
4. راجع قسم «Actual academic prediction» (التنبؤ الأكاديمي الفعلي): مستوى الخطر «Risk level»، والاحتمال «Probability»، وهل أنت معرّض للخطر «At risk»، واليوم «Day»، والأسباب «Reasons».
5. لتحديث النتيجة اضغط «Rerun actual prediction» (إعادة تشغيل التنبؤ الفعلي).

النتيجة المتوقعة: يظهر التنبؤ مع الوسم «From real records» (من السجلات الفعلية). التنبؤ مؤشر استرشادي يحتاج إلى تفسير بشري، ولا يُعدّ حكمًا نهائيًا على الطالب. إذا لم تكن مسجّلًا في أي مقرر فلا يستطيع EduPredict عرض تنبؤ.

#### D.1.6 تجربة سيناريو «ماذا لو»

الهدف: معرفة كيف يمكن أن يغيّر تعديلٌ في دراستك مستوى الخطر.

1. في قسم «What would you like to explore?» اختر تغييرًا واحدًا أو أكثر:
   - نشاط الدراسة «Study activity»: تفاعلات إضافية مع الاختبارات «Extra quiz interactions»، ومع المنتدى «Extra forum interactions»، ومع المواد الدراسية «Extra study material interactions»، وعدد الأيام التي تتوزّع عليها «Spread over the last (days)».
   - آخر عمل مُقيَّم «Latest graded work»: جرّب درجة مختلفة عبر «Try a different score».
   - تقييم فائت «Missed assessment»: أضف تسليمًا عبر «Add a submission» (يظهر فقط عند وجود تقييم مستحق لم يُسلَّم).
2. اضغط «Save & evaluate scenario» (حفظ السيناريو وتقييمه). يحلّ الحفظ محلّ السيناريو المحفوظ سابقًا.
3. قارن النتيجتين في قسم «Current vs scenario» (الوضع الحالي مقابل السيناريو).
4. يمكنك اعتماد أهداف السيناريو خطةً للتعلّم بالضغط على «Use as my learning plan»، وإزالتها بالضغط على «Remove learning plan».
5. لعرض السيناريو بوصفه التنبؤ الحالي اضغط «Use saved scenario as current prediction»، وللعودة اضغط «Use original prediction».
6. إذا ظهر الوسم «Records changed» (تغيّرت السجلات) أو «Out of date» (قديم)، فاضغط «Re-evaluate with today's records» لإعادة التقييم بسجلات اليوم. ولحذف السيناريو اضغط «Delete scenario».

النتيجة المتوقعة: تظهر نتيجة السيناريو بعنوان «Hypothetical scenario prediction» (تنبؤ افتراضي). يُحفظ السيناريو منفصلًا، ولا يغيّر درجاتك ولا سجلات نشاطك ولا تنبؤك الفعلي.

#### D.1.7 تفريغ محاضرة في LectureScribe

الهدف: تحويل محاضرة على YouTube إلى نص مقروء.

1. اختر «LectureScribe» من القائمة الجانبية.
2. الصق رابط فيديو المحاضرة على YouTube في حقل «YouTube lecture URL».
3. اختر لغة المحاضرة (Lecture language): الاكتشاف التلقائي «Detect automatically» أو العربية «Arabic» أو الإنجليزية «English». يبقى النص بلغة المحاضرة ولا يُترجم.
4. اختر نمط الإخراج (Processing mode): إخراج سريع (Fast output) بفقرات تلقائية، أو تنسيق أفضل (Better formatting) بعناوين وفقرات بلغة المحاضرة نفسها.
5. اضغط «Create transcript» (إنشاء النص).
6. تابع شريط التقدّم. يمكنك مغادرة الصفحة، فالمعالجة تستمر على الخادم.

النتيجة المتوقعة: تظهر رسالة «Transcript is ready» وتُضاف المحاضرة إلى قائمة «Saved lectures» (المحاضرات المحفوظة)، فتفتح النص المحفوظ منها. تبقى المحاضرات المحفوظة متاحة حتى عند توقّف خدمة التفريغ. وبجانب كل محاضرة محفوظة الأزرار «Ask this lecture» (اسأل المحاضرة) و«Generate questions» (ولّد أسئلة) و«Oral exam» (امتحان شفوي).

#### D.1.8 دراسة محاضرة محفوظة (Lecture Study)

الهدف: الحصول على ملخّص لكل قسم ومحادثة وأسئلة تدريبية لمحاضرة واحدة. يتوفر هذا الخيار عندما تفعّله مؤسستك، وعندها يعرض نموذج LectureScribe حقل «Lecture title (optional)» وزر «Save lecture».

1. في صفحة LectureScribe الصق الرابط واختر اللغة، ويمكنك اختيار مقررك وكتابة عنوان للمحاضرة.
2. اضغط «Save lecture» (حفظ المحاضرة). يستمر التحضير في الخلفية.
3. في «My study library» (مكتبتي الدراسية) اضغط «View transcript and summary» (عرض النص والملخّص).
4. استخدم التبويبات: الملخّص «Summary»، ومحادثة المحاضرة «Lecture chat»، والأسئلة التدريبية «Practice questions»، والنص «Transcript»، والمقاطع المرجعية «Sources».
5. في «Practice questions» حدّد عدد الأسئلة، واختر المحاضرة كاملة «Whole lecture» أو قسمًا منها في «Content»، ثم اضغط «Generate lecture questions». أجب ثم اضغط «Submit practice answers».
6. اضغط «Start Oral Exam» للتدرّب على المحاضرة شفويًا.

النتيجة المتوقعة: تتضمن إجابات المحادثة إحالات إلى نص المحاضرة، وتعرض قائمة «Your previous attempts» محاولاتك السابقة. إذا فشل التحضير فاضغط «Retry lecture preparation». نتائج التدريب منفصلة عن الدرجات الأكاديمية وعن مدخلات التنبؤ.

#### D.1.9 الملاحظات الدراسية المرئية

الهدف: تحويل فيديو محاضرة كاملة إلى ملخّص مكتوب مصوَّر.

1. في صفحة LectureScribe انتقل إلى قسم «Visual study notes» (الملاحظات الدراسية المرئية).
2. الصق رابط محاضرة واحدة على YouTube في حقل «YouTube lecture URL».
3. اختر لغة المحاضرة «Lecture language»: «Detect automatically» أو «Arabic» أو «English».
4. اضغط «Make visual notes» (إنشاء الملاحظات المرئية).
5. تابع المرحلة الحالية في القائمة، مثل تنزيل الفيديو «Downloading the video» والعثور على الشرائح «Finding the slides» وشرح كل شريحة «Explaining each slide» وطباعة ملف PDF «Printing the PDF». تستغرق المعالجة عادة من 5 إلى 15 دقيقة ويمكنك مغادرة الصفحة.
6. عند ظهور الحالة «Ready» اضغط «Open notes» لفتحها في تبويب جديد.

النتيجة المتوقعة: يكتب LectureScribe شرح المحاضرة بجانب الشرائح التي يجري شرحها، مع أحرف (A، B، C…) تربط كل نقطة على الشريحة بالفقرة المقابلة، ويضيف أهم الخلاصات وأسئلة مراجعة وملف PDF قابلًا للتنزيل. تعطي المحاضرات التي تعرض شرائح أفضل النتائج. إذا ظهرت الحالة «Stopped» فأعد المحاولة عبر «Try again». ويمكنك إلغاء الطلب عبر زر «Cancel» ما دامت المحاضرة في قائمة الانتظار («Waiting in the queue») أو بانتظار الموافقة؛ ولا يظهر الزر إلا في هاتين الحالتين. واجهة هذا القسم بالإنجليزية فقط. راجع الشروح بمقارنتها بالمحاضرة.

#### D.1.10 توليد أسئلة تدريبية في «مولّد الاختبارات»

الهدف: إنشاء اختبار تدريبي من ملف مساقك.

1. اختر «Quiz Generator» من القائمة الجانبية، فتفتح صفحة «مولّد الاختبارات».
2. اضغط «ارفع ملف المساق» واختر ملفًا بصيغة PDF أو DOCX أو TXT أو PPTX لا يتجاوز 4 ميغابايت.
3. حدّد عدد أسئلة «اختيار من متعدد» و«صح / خطأ» و«مقالي» بزرّي الزيادة والإنقاص. يمكنك طلب سؤال واحد على الأقل، وبحد أقصى 10 أسئلة لكل نوع.
4. حرّك شريط «مستوى الصعوبة» لاختيار «سهل» أو «متوسط» أو «صعب» (الافتراضي «متوسط»). يصف التلميح أسفل الشريط كل مستوى: سهل «تذكّر الحقائق والتعريفات الأساسية.»، ومتوسط «شرح الأفكار الرئيسية وتطبيقها.»، وصعب «التحليل والمقارنة وحل مسائل متعددة الخطوات.».
5. اختر «لغة الأسئلة»: «نفس لغة الملف» أو «العربية» أو «الإنجليزية».
6. اضغط «ولّد الأسئلة (N)»، حيث N مجموع الأسئلة المطلوبة. قد يستغرق التوليد حتى ثلاث دقائق للملفات الطويلة.
7. في «وضع التدريب» أجب عن أسئلة الاختيار من متعدد والصح والخطأ، ثم اضغط «تحقّق من الإجابات» لتظهر «النتيجة». وقارن إجابتك المقالية بـ«الإجابة النموذجية». اضغط «حاول مجدداً» للإجابة من جديد.
8. اضغط «عرض نصي» لعرض الأسئلة نصًا، و«نسخ الأسئلة» لنسخها. ويمسح زر «إعادة ضبط» النموذج.

النتيجة المتوقعة: تظهر الأسئلة في قسم «الأسئلة المولّدة». تُحسب النتيجة في متصفحك ولا تُحفظ. ينطبق «مستوى الصعوبة» على «مولّد الاختبارات» وحده؛ أما أسئلة المحاضرات في LectureScribe وLecture Study فلا تتضمن إعداد صعوبة. قد تحتوي الأسئلة المولّدة على أخطاء، فراجع الأسئلة والإجابات بمقارنتها بالمصدر.

#### D.1.11 المساعد الأكاديمي (Academic Chatbot)

الهدف: الحصول على شروح بالعربية أو الإنجليزية من المعرفة العامة أو من وثائق الجامعة المشتركة أو من وثائقك الشخصية.

1. اختر «Academic Chatbot» من القائمة الجانبية.
2. اختر نمط المحادثة «Conversation mode»: التدريس العام والمعرفة المشتركة «General tutoring and shared knowledge»، أو وثائقي «My documents».
3. في نمط «My documents» أضف ملفًا عبر «Add a personal document» (ملف PDF نصي أو TXT أو MD أو JSON حتى 2 ميغابايت). اختر حتى 20 وثيقة، أو اترك الكل دون تحديد للبحث في مكتبتك كاملة. ولاستخدام محاضرة محفوظة أدخل معرّفها في «Saved lecture job ID» واضغط «Import my saved transcript».
4. اكتب سؤالك في مربع الرسالة وأرسله.
5. اقرأ الإجابة وراجع المصادر تحت «Sources referenced».

النتيجة المتوقعة: تظهر الإجابة في المحادثة. أما الأسئلة عن تقدّمك الأكاديمي، مثل «Am I at risk in any of my courses?»، فيُجاب عنها من سجلاتك وتحمل الوسم «From EduFusion academic records». تحقّق من الإجابة بمقارنتها بالمصادر المذكورة؛ فوجود مصدر لا يضمن صحة المعنى. تبقى وثائقك الشخصية خاصة بحسابك، فارفع موادك أنت فقط ولا ترفع سجلات خاصة بأشخاص آخرين. ويحذف زر «Clear» سجل المحادثة.

#### D.1.12 الامتحان الشفوي (Oral Exam)

الهدف: التدرّب على شرح موضوع بصوتك أمام ممتحن ذكي لمدة أقصاها 10 دقائق.

1. اختر «Oral Exam» من القائمة الجانبية.
2. في «Saved lecture» اختر محاضرة مكتملة، أو اختر «Use my own text» لاستخدام نصك. الصق 100 حرف على الأقل من ملاحظاتك، أو ارفع ملفًا عبر «Upload study material» (PDF أو Word أو PowerPoint بصيغة .pptx أو Markdown أو نص عادي حتى 4 ميغابايت). راجع النص المستخرج واكتب عنوانًا في «Material title».
3. اختر لغة الامتحان «Exam language»: «English» أو «العربية».
4. اضغط «Prepare exam» (تحضير الامتحان).
5. اضغط «Check microphone» واسمح للمتصفح باستخدام الميكروفون.
6. اضغط «Start oral exam» وأجب عن كل سؤال بصوتك. يمكنك أن تطلب من الممتحن إعادة السؤال أو توضيحه. وإذا تعذّر تشغيل الصوت فاقرأ السؤال المعروض.
7. إذا انقطع الاتصال فاضغط «Reconnect». يستمر المؤقت أثناء الانقطاع.
8. اضغط «End exam» عند الانتهاء، أو انتظر انتهاء الوقت.

النتيجة المتوقعة: تعرض صفحة «YOUR EXAM REVIEW» درجتك ونقاط القوة والجوانب التي تحتاج إلى تحسين والملاحظات العامة. إذا لم تكتمل الملاحظات التفصيلية فاضغط «Retry detailed feedback». الدرجة تقييم تدريبي ولا تُعدّ علامة أكاديمية معتمدة. يُرسل صوتك أثناء الامتحان إلى خدمة تعرّف كلام خارجية، ويحفظ EduFusion النص النهائي والملاحظات دون التسجيلات الصوتية.

#### D.1.13 حل المشكلات

| الرسالة أو المشكلة | المعنى | ماذا تفعل |
| --- | --- | --- |
| «الرقم أو الرمز السري غير صحيح.» | الرقم الجامعي أو الرمز السري غير مطابق. | تحقّق منهما وحاول مجددًا، أو استخدم «نسيت الرمز السري؟». |
| «الخادم يستيقظ الآن.» | الخادم يبدأ العمل بعد فترة توقّف. | انتظر حتى دقيقة. |
| «انتهت جلستك. سجّل الدخول مرة أخرى.» | انتهت صلاحية جلسة الدخول. | سجّل الدخول مجددًا. |
| «حساب Google هذا غير مربوط بحساب EduFusion بعد.» | حساب Google غير مربوط بحساب الطالب. | سجّل الدخول برقمك الجامعي ورمزك السري، ثم اضغط «ربط Google» في صفحة «الحساب والأمان». |
| «هذا الحساب موقوف. تواصل مع مؤسستك.» | أوقفت مؤسستك الحساب. | تواصل مع مسؤول النظام في مؤسستك. |
| تعرض صفحة EduPredict الرسالة «No enrollments found». | لست مسجّلًا في أي مقرر. | تواصل مع مسؤول النظام في مؤسستك. |
| «The transcription service is waking up or offline.» | خدمة LectureScribe تبدأ العمل أو غير متاحة مؤقتًا. | المحاضرات المحفوظة تبقى متاحة. أعد المحاولة بعد دقيقة. |
| «Processing is paused on the server right now.» | معالجة الملاحظات المرئية متوقفة مؤقتًا. | انتظر؛ تبقى المحاضرة في قائمة الانتظار وتبدأ تلقائيًا. |
| «اختر ملفاً حجمه حتى 4 ميغابايت» | ملف «مولّد الاختبارات» أكبر من المسموح. | قسّم الملف أو اختر ملفًا أصغر. |
| تظهر في «مولّد الاختبارات» الحالة «الخدمة غير متاحة». | خدمة توليد الأسئلة غير متاحة مؤقتًا. | جهّز ملفك وعدد الأسئلة، ثم أعد المحاولة بعد قليل. |
| «That lecture could not be found.» | حُذفت المحاضرة أو أنها تخص حسابًا آخر. | افتح المحاضرة من قائمة «Saved lectures» الخاصة بك. |
| «ليست لديك صلاحية الوصول لتلك الصفحة.» | الصفحة ليست ضمن مساحة عمل الطالب. | استخدم الصفحات الظاهرة في القائمة الجانبية. |

لمشكلات التسجيل في المقررات أو الحساب، تواصل مع مسؤول النظام في مؤسستك.

### D.2 دليل المتعلّم المستقل

#### D.2.1 إنشاء حساب متعلّم

الهدف: البدء باستخدام EduFusion متعلّمًا مستقلًا دون سجل جامعي.

1. افتح EduFusion واختر «إنشاء حساب».
2. اضغط «التسجيل باستخدام Google» واختر حسابك. يقرأ EduFusion اسمك وبريدك الموثّق فقط.
3. في صفحة «جهّز ملفك كمتعلّم» اختر «المرحلة التعليمية». أما «العمر» و«الجنس» فاختياريان.
4. اضغط «ابدأ التعلّم».

النتيجة المتوقعة: تفتح لوحتك وفيها بطاقة لكل أداة: «المساعد الأكاديمي» وLectureScribe و«الامتحان الشفوي» و«مولّد الاختبارات». لا يتضمن حساب المتعلّم سجل طالب ولا تسجيلًا في مقرر ولا درجات ولا تاريخ تنبؤ أكاديمي. إذا كنت طالبًا في جامعة تستخدم EduFusion فسجّل الدخول بحساب الطالب، لأن حساب المتعلّم الجديد لا ينقل سجلاتك الجامعية. وإذا ظهرت رسالة «التسجيل باستخدام Google غير متاح حالياً.» فتسجيل المتعلّمين متوقف.

#### D.2.2 تسجيل الدخول وإدارة الأجهزة

1. افتح EduFusion واختر «تسجيل الدخول» ثم «المتابعة باستخدام Google».
2. اختر حساب Google نفسه الذي سجّلت به.
3. لمراجعة أجهزتك اضغط اسمك أسفل القائمة الجانبية، فتفتح صفحة «الحساب والأمان».
4. في قسم «الأجهزة المسجّلة» اضغط «تسجيل الخروج» لجهاز واحد، أو «الخروج من كل الأجهزة».

النتيجة المتوقعة: تفتح لوحتك. يدخل المتعلّم المستقل عبر Google فقط. لا يمكن للمتعلّم المستقل إنشاء رمز سري، ولا فكّ ربط حساب Google لأنه وسيلة دخوله الوحيدة.

#### D.2.3 استخدام أدوات الدراسة

تعمل أدوات الدراسة كما في «دليل الطالب الجامعي» أعلاه، فاتبع الخطوات نفسها في: تفريغ محاضرة في LectureScribe، ودراسة محاضرة محفوظة عند تفعيلها، والملاحظات الدراسية المرئية، و«مولّد الاختبارات» بما فيه «مستوى الصعوبة» و«لغة الأسئلة» و«وضع التدريب»، والمساعد الأكاديمي، والامتحان الشفوي.

تعمل الملاحظات الدراسية المرئية بالطريقة نفسها للمتعلّمين؛ إذ يُحتسب إنشاء المحاضرة أو إعادة محاولتها من حدّك اليومي للمحاضرات، ويُحتسب فتح الملاحظات من حدّك اليومي لطلبات الذكاء الاصطناعي.

لا يملك المتعلّم تسجيلًا في مقررات، ولذلك لا ينطبق عليه خيار ربط المحاضرة بمقرر في Lecture Study ولا أسئلة التقدّم الأكاديمي في المساعد الأكاديمي.

#### D.2.4 التعرّف على EduPredict

1. اختر «EduPredict» من القائمة الجانبية.
2. اقرأ صفحة «للمؤسسات التعليمية».

النتيجة المتوقعة: تشرح الصفحة EduPredict، نظام التحليلات والإنذار المبكر الذي تستخدمه المؤسسات الشريكة لطلابها المسجّلين. لا تستطيع حسابات المتعلّمين تشغيل التوقعات أو الاطلاع على البيانات الأكاديمية. وتذكر الصفحة لوحات المرشدين، وهي ضمن التطوير المستقبلي.

#### D.2.5 حدود الاستخدام اليومية

لحساب المتعلّم حدود استخدام يومية للأدوات التي تعتمد على معالجة الذكاء الاصطناعي. لكل أداة حدّ يومي شخصي وسعة يومية مشتركة بين جميع المتعلّمين، وتستطيع المؤسسة المشغّلة لـ EduFusion تغيير هذه القيم.

| الحدّ | ما الذي يُحتسب منه | حدّك اليومي الافتراضي | السعة اليومية المشتركة الافتراضية |
| --- | --- | --- | --- |
| طلبات الذكاء الاصطناعي | أسئلة المساعد الأكاديمي، وطلبات «مولّد الاختبارات»، ومحادثة المحاضرة وأسئلتها، وطلبات التفريغ، وفتح الملاحظات المرئية، وملاحظات الامتحان الشفوي | 40 | 2,000 |
| عمليات المحاضرات | التفريغ الجديد، والمحاضرات المحفوظة في Lecture Study وإعادة محاولتها، والملاحظات المرئية الجديدة وإعادة محاولتها | 3 | 100 |
| الامتحانات الشفوية | بدء امتحان شفوي | 3 | 100 |
| الرفع | وثائق المساعد الأكاديمي، وملفات «مولّد الاختبارات»، ومواد الامتحان الشفوي | 20 | 1,000 |

عند بلوغ حدّك الشخصي تظهر رسالة «You have reached the daily limit for this tool. Please try again later.». وعند بلوغ السعة المشتركة تظهر رسالة «This tool has reached its daily capacity for public accounts. Please try again later.» حتى لو بقي لك رصيد شخصي. أعد المحاولة في اليوم التالي. لا تُنشئ حسابًا جديدًا لتجاوز حدود الاستخدام؛ فالحساب الجديد لا يزيد السعة المشتركة.

#### D.2.6 حل المشكلات

| الرسالة أو المشكلة | المعنى | ماذا تفعل |
| --- | --- | --- |
| «التسجيل باستخدام Google غير متاح حالياً.» | تسجيل المتعلّمين متوقف. | أعد المحاولة لاحقًا أو تواصل مع المؤسسة المشغّلة لـ EduFusion. |
| «استغرق الدخول بـ Google وقتاً طويلاً أو استُخدم من قبل.» | انتهت صلاحية خطوة Google. | ابدأ من جديد من «تسجيل الدخول» أو «إنشاء حساب». |
| «بريدك في Google غير موثّق.» | يُظهر Google أن البريد غير موثّق. | وثّق البريد في Google ثم أعد المحاولة. |
| «You have reached the daily limit for this tool.» | استُنفد حدّك الشخصي لهذا اليوم. | أعد المحاولة في اليوم التالي. |
| «This tool has reached its daily capacity for public accounts.» | استُنفدت السعة المشتركة لهذا اليوم. | أعد المحاولة في اليوم التالي. |
| تعرض صفحة EduPredict معلومات فقط. | التنبؤ يحتاج إلى تسجيل جامعي. | استخدم أدوات الدراسة الأخرى. |

### D.3 دليل مسؤول النظام

يستطيع مسؤول النظام مراجعة الطلاب المعرّضين للخطر، والتحكم في «الساعة الأكاديمية» للمقررات، وإدارة الملفات المشتركة. ويستطيع أيضًا مراجعة المحاضرات المحفوظة واستخدام أدوات الدراسة العامة.

يوجد في النظام نوع حساب «مرشد» (Advisor) يمكنه تسجيل الدخول، لكنه لا يصل إلى صفحات مسؤول النظام، ولا تتوفر حاليًا صفحات خاصة بالمرشد؛ وهي ضمن التطوير المستقبلي. يستطيع المرشد استخدام أدوات الدراسة العامة: «Oral Exam» و«Quiz Generator» وLectureScribe.

#### D.3.1 تسجيل الدخول والتنقّل

1. افتح EduFusion واختر «تسجيل الدخول».
2. أدخل اسم المستخدم المخصّص لك في «الرقم الجامعي أو اسم المستخدم»، وكلمة المرور في «الرمز السري أو كلمة المرور». وإذا كان حساب Google مربوطًا فيمكنك اختيار «المتابعة باستخدام Google».
3. اضغط «تسجيل الدخول».

النتيجة المتوقعة: تعرض القائمة الجانبية «Overview» (لوحة «Dashboard»)، و«Academic insights» (الطلاب المعرّضون للخطر «At-Risk Students»، والساعة الأكاديمية «Academic Clock»، والمساعد الأكاديمي «Academic Chatbot»)، و«Learning tools» («EduPredict» و«Oral Exam» و«Quiz Generator» وLectureScribe).

لتغيير كلمة المرور اضغط اسمك أسفل القائمة الجانبية، ثم أدخل «كلمة المرور الحالية» و«كلمة المرور الجديدة» و«تأكيد كلمة المرور الجديدة» واضغط «حفظ». يجب أن تتكوّن كلمة مرور مسؤول النظام من 12 حرفًا على الأقل (تُرفض كلمة المرور الطويلة جدًا).

#### D.3.2 مراجعة الطلاب المعرّضين للخطر

1. اختر «At-Risk Students».
2. اختر مستوى الخطر في «Risk level»: مرتفع «High risk» أو متوسط «Medium risk» أو منخفض «Low risk».
3. يمكنك اختيار مقرر من «Course»، أو كتابة رقم في «Search student ID».
4. راجع القائمة في «Latest Results»، واضغط «Refresh» لإعادة تحميلها.
5. لإعادة حساب تنبؤات جميع الطلاب في البيانات التجريبية اضغط «Run Demo Batch».

النتيجة المتوقعة: تظهر قائمة الطلاب المطابقين مع تنبؤاتهم في اليوم الأكاديمي الحالي، وإذا لم يطابق أي طالب تظهر «No matching students». حافظ على خصوصية بيانات الطلاب واستخدمها للدعم الأكاديمي فقط.

#### D.3.3 الاطلاع على تنبؤ طالب واحد

1. اختر «EduPredict» من القائمة الجانبية.
2. أدخل الرقم الجامعي في «Student ID»، ويمكنك إدخال «Course module» و«Presentation» لتضييق البحث.
3. اضغط «Search».

النتيجة المتوقعة: تظهر قيم «Risk Level» و«Probability» و«At Risk» و«Day» والإجراء المقترح «Recommended Action» والأسباب «Reasons» لهذا الطالب.

#### D.3.4 تغيير اليوم الأكاديمي

1. افتح «Academic Clock» وراجع اليوم الحالي لكل مقرر في «Clock Snapshot».
2. اضغط «Advance 1 day» (تقديم يوم واحد) أو «Advance 10 days» (تقديم 10 أيام)، أو اكتب رقم اليوم في «Set academic day» واضغط «Set all clocks». يغيّر هذا الإجراء ساعات جميع المقررات.
3. انتظر رسالة التأكيد. إذا ظهر تحذير يفيد بتعذّر تحديث التنبؤات، فقد حُفظ تغيير اليوم رغم ذلك. اترك اليوم كما هو، واضغط «Update Predictions» لاحقًا.

النتيجة المتوقعة: تذكر رسالة التأكيد عدد الساعات التي تغيّرت وعدد التنبؤات التي أُعيد حسابها، ويعرض «Clock Snapshot» اليوم الجديد. ويحدّث زر «Update Predictions» التنبؤات دون تغيير اليوم.

#### D.3.5 إدارة ملفات المساعد الأكاديمي المشتركة

1. اختر «Academic Chatbot» من قسم «Academic insights»، فتفتح صفحة «Shared Knowledge Base» (قاعدة المعرفة المشتركة).
2. اضغط «Upload shared document» واختر ملفًا بصيغة TXT أو MD أو JSON أو PDF نصي لا يتجاوز 2 ميغابايت.
3. راجع محتوى الملف عبر «View text».
4. استخدم «Rename» ثم «Save title» لتغيير العنوان، و«Replace file» لرفع نسخة جديدة، و«Download original» لتنزيل الملف الأصلي، و«Delete» لحذفه.

النتيجة المتوقعة: تصبح الوثائق المنشورة متاحة لمحادثات المساعد الأكاديمي العامة لجميع المستخدمين المسجّلين، وتبقى وثائق الطلاب الخاصة منفصلة. لا تضع بيانات شخصية للطلاب في الوثائق المشتركة.

#### D.3.6 مراجعة المحاضرات المحفوظة

1. اختر «LectureScribe».
2. في «All lecture transcriptions» ابحث بالعنوان أو الرابط أو اسم الطالب، وصفِّ النتائج حسب الحالة.
3. في «Every student save» ابحث باسم الطالب أو رقمه أو عنوان المحاضرة أو رابطها، واضغط «Open» لعرض المحاضرة.
4. في مكتبة المحاضرات المحفوظة اختر «All lectures» لعرض ملخّصات المحاضرات ونصوصها في جميع الحسابات، أو «My study library» لعرض محاضراتك.

النتيجة المتوقعة: ترى من حفظ كل محاضرة، وبأي لغة، ومتى.

#### D.3.7 حل المشكلات

| الرسالة أو المشكلة | المعنى | ماذا تفعل |
| --- | --- | --- |
| «الرقم أو الرمز السري غير صحيح.» | اسم المستخدم أو كلمة المرور غير مطابقين. | تحقّق منهما وحاول مجددًا. |
| «استخدم 12 حرفاً على الأقل.» | كلمة المرور الجديدة قصيرة. | اختر كلمة مرور أطول. |
| تحذير بعد تغيير الساعة يفيد بتعذّر تحديث التنبؤات. | حُفظ اليوم الجديد دون إعادة حساب التنبؤات. | اترك اليوم كما هو واضغط «Update Predictions» لاحقًا. |
| «No course clocks available» | لا توجد ساعات مقررات. | حدّث الصفحة قبل تغيير اليوم الأكاديمي. |
| «Failed to run predictions» | تعذّرت إعادة حساب التنبؤات. | أعد المحاولة لاحقًا. |
| «Shared knowledge could not be loaded.» | قائمة الوثائق المشتركة غير متاحة. | أعد تحميل الصفحة، وإن استمرت المشكلة فتواصل مع الفريق التقني. |
| «ليست لديك صلاحية الوصول لتلك الصفحة.» | الحساب ليس حساب مسؤول نظام. | سجّل الدخول بحساب مسؤول النظام. |

## Appendix E: Developer onboarding and repository structure

This guide helps a new developer run EduFusion locally, find their way around the repository and run the checks before a change is merged. Each task lists its goal, numbered steps and the expected result.

### E.1 Prerequisites

- Node.js `^22.13.0` or `>=24.0.0`, as the root `package.json` requires. The backend and frontend packages declare `^22.12.0`; the stricter root range applies to the complete checkout.
- A separate PostgreSQL instance for development.
- Python 3 in an isolated environment, only if you work on Lecture Study.

### E.2 Set up a local development environment

Goal: run the gateway and the web interface on your own machine.

1. Install the dependencies from the three committed lockfiles with `npm run install:all`.
2. Copy `backend/.env.example` to a private `backend/.env`.
3. Set `DATABASE_URL` to your development database. For a local database without TLS, set `DB_SSL=false`. Remote connections verify certificates and accept a private certificate authority through `DB_SSL_CA`.
4. Set `FRONTEND_URL` to the development interface. Leave third-party API keys empty when you run the offline tests. Production values belong only in the deployment environment, never in an example file or test fixture.
5. Check that `DATABASE_URL` points to the development database, then apply the main migrations with `npm run migrate --prefix backend`.
6. Optionally choose a local `DEMO_ADMIN_PASSWORD` and load demonstration data with `npm run seed --prefix backend`. The repository contains no default password, and the seed script refuses to run in production.
7. Start `npm run dev:backend` and `npm run dev:frontend` in two terminals.
8. Open `http://localhost:3000`. Vite forwards `/api` requests and WebSocket upgrades to the local gateway, so sign in through this address.
9. Open `/api/health` and `/api/ready` through the same address.

Expected result: both checks respond, and a test account can sign in. Exercise a disposable account before you enable optional modules.

### E.3 Enable Google sign-in

Goal: test Google sign-in and learner signup locally.

1. In Google Cloud, create an OAuth client of type "Web application" and register the exact redirect URI `${APP_ORIGIN}/api/auth/google/callback`.
2. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `APP_ORIGIN` (defaults to `FRONTEND_URL`) in `backend/.env`. Optionally list the allowed Google Workspace domains in `GOOGLE_ALLOWED_DOMAINS`.
3. To test public learner signup, also set `GOOGLE_SIGNUP_ENABLED=true`. Student-ID registration is switched on separately with `PIN_SIGNUP_ENABLED`.

Expected result: the sign-in page shows **Continue with Google**, and the callback returns to the local interface.

### E.4 Enable Lecture Study

Goal: run lecture preparation, chat and practice questions locally.

1. Configure the separate learning database and apply its migrations with `npm run migrate:learning --prefix backend`.
2. Install the requirements of `services/lecture-study` in an isolated Python environment and configure the local model.
3. Start the worker with `npm run worker:lectures --prefix backend`.

Expected result: the LectureScribe page shows **Save lecture**, and saved lectures move through their preparation stages. Generation requests call configured AI services and count against those services' quotas.

### E.5 Repository structure

| Folder | Purpose |
| --- | --- |
| `backend/src/routes` | 13 route files, including the nested signup, Google and visual-notes routers and the health and readiness checks |
| `backend/src/db` | Main connection pool, academic queries, scenarios, clocks, durable application state and cache |
| `backend/src/oralExam` | Material ingestion, examiner, grounding, grading, persistence, voice integration and WebSocket transport |
| `backend/src/lectureStudy` | Separate connection pool, ownership checks, queue, contracts and validation |
| `backend/scripts` | Main and learning migrations, seed, cleanup, backups, worker and live verification utilities |
| `backend/migrations` | 21 SQL files that create 27 tables |
| `backend/learning-migrations` | Four SQL files that create nine learning tables |
| `frontend/src` | React routes, contexts, hooks, service adapters, pages, reusable UI and the Arabic and English dictionaries |
| `frontend/public/brand` | Transparent EduFusion logo images |
| `services/lecture-study` | Local Python JSONL engine and its unit tests |
| `deploy/staging-cicd` | Guarded staging controller and opt-in storage and migration adapters |
| `.github/workflows` | Continuous integration, database maintenance and keep-alive workflows |
| `docs` | Project documentation, including API, oral exam and Lecture Study references and dated review reports |

### E.6 Find your way through the code

Goal: trace a feature from the browser to the database.

1. Start at `frontend/src/App.jsx` for the routes and `frontend/src/services/api.js` for the browser's API calls.
2. Open `backend/src/app.js`, which registers the HTTP routers. `backend/src/index.js` attaches the long-running WebSocket transport.
3. Follow a route's validation into its store and queries.
4. Find the tests next to their runtime area: backend tests under `backend/test`, frontend tests under `frontend/src/test`.

Expected result: you can name the page, route, store and test for the feature you change. The main migrations and the learning migrations have independent runners. `deploy/staging-cicd` holds the guarded staging release controller, which runs on the staging server under a systemd timer; its offline tests run on a developer machine.

### E.7 Run the checks before a merge

Goal: confirm that a change keeps every test passing.

1. Run `npm run check` for lint, backend tests, frontend tests and the production build.
2. Run `python -m unittest discover -s services/lecture-study -p "test_*.py"` and the matching command for `deploy/staging-cicd`.

Expected result: all suites pass. The JavaScript integration tests use an isolated PGlite database and mocked AI services. Run cleanup, migrate, seed, backup, keep-alive and live verification scripts only against an environment whose target you have confirmed.

### E.8 Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `/api/health` responds but `/api/ready` reports a failure | A migration has not been applied. | Apply the missing migrations with `npm run migrate --prefix backend`. |
| Sign-in fails when the browser calls the gateway on a different site | The session cookie is not sent across sites, even when CORS allows the request. | Use the frontend address `http://localhost:3000`, which forwards `/api` to the gateway. |
| Lecture Study status stays unavailable | The learning database or the worker is not running. | Configure the learning connection and start `npm run worker:lectures --prefix backend`. |
| One tool reports that it is switched off | That optional module is not configured. | Configure the module; the rest of the gateway keeps working. |
| A module fails because a third-party API key is missing | The key is absent from `backend/.env`. | Add the key to your private `backend/.env`; keys never go into source files. |

## Appendix F: Database schema dictionary

This dictionary lists every table, column, constraint and index that the baseline SQL migration files create when replayed into a fresh, isolated database. Column tables show NOT NULL columns as required.

### F.1 Main database

#### F.1.1 academic_clocks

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

#### F.1.2 app_users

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

#### F.1.3 assessments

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

#### F.1.4 auth_identities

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

#### F.1.5 auth_legacy_cutover

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| singleton | boolean | required; true |
| issued_before | timestamp with time zone | required; (now() + '00:15:00'::interval) |

Constraints:

- PRIMARY KEY (singleton)
- CHECK (singleton)

#### F.1.6 auth_legacy_exchanges

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| token_hash | text | required |
| expires_at | timestamp with time zone | required |

Constraints:

- PRIMARY KEY (token_hash)

#### F.1.7 auth_rate_limits

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| key | text | required |
| hits | integer | required |
| reset_at | timestamp with time zone | required |

Constraints:

- PRIMARY KEY (key)

#### F.1.8 auth_sessions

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

#### F.1.9 course_presentations

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('course_presentations_id_seq'::regclass) |
| code_module | text | required |
| code_presentation | text | required |
| module_presentation_length | integer | required |

Constraints:

- UNIQUE (code_module, code_presentation)
- PRIMARY KEY (id)

#### F.1.10 edufusion_chat_history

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

#### F.1.11 edufusion_clock_commands

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| request_key | text | required |
| command | jsonb | required |
| result | jsonb | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (owner_key, request_key)

#### F.1.12 edufusion_lecture_jobs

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

#### F.1.13 edufusion_lecture_quizzes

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

#### F.1.14 edufusion_lecture_transcripts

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

#### F.1.15 edufusion_oral_exam_sessions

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

#### F.1.16 edufusion_oral_exam_turns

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

#### F.1.17 edufusion_scenario_applications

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

#### F.1.18 edufusion_student_scenarios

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

#### F.1.19 email_verifications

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

#### F.1.20 enrollments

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

#### F.1.21 learner_profiles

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

#### F.1.22 oauth_flows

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

#### F.1.23 predictions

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

#### F.1.24 student_assessments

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

#### F.1.25 student_vle_events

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

#### F.1.26 students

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

#### F.1.27 vle_sites

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_site | integer | required |
| course_presentation_id | integer | required |
| activity_type | text | required |

Constraints:

- FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id)
- PRIMARY KEY (id_site)

### F.2 Learning database

#### F.2.1 study_attempts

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

#### F.2.2 study_chunks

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

#### F.2.3 study_jobs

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

#### F.2.4 study_lectures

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

#### F.2.5 study_members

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

#### F.2.6 study_messages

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

#### F.2.7 study_quizzes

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

#### F.2.8 study_usage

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

#### F.2.9 study_workers

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | text | required |
| heartbeat_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (id)

## Appendix G: Migration inventory

The migration runners apply files in full filename order within each domain. Migrations 019 and 021 define the registration functions as fixed SECURITY DEFINER functions; the data architecture chapter explains their privilege boundaries.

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

Each runner also creates the migration ledger table for its domain.

## Appendix H: HTTP endpoint inventory

The gateway registers 121 HTTP operation patterns, listed below by route group. The list includes the dynamically expanded visual study notes actions and PDF paths. It also includes one constrained static-asset family, shown as /front/:file, which can match an allowlisted nested path. The Access column gives the minimum access level of each route; feature gates and owner checks apply after it. Each Source line number marks the registering statement or its enclosing loop. The HTTP API chapter describes the request contracts of the principal operations.

### H.1 Administration routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/admin/clock | admin | [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 45 |
| POST /api/admin/clock/reset | admin | [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 65 |
| POST /api/admin/clock/reset-all | admin | [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 63 |
| POST /api/admin/clock/tick | admin | [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 64 |
| POST /api/admin/clock/tick-all | admin | [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 62 |
| GET /api/admin/predictions/risk-counts | admin | [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 30 |
| POST /api/admin/predictions/run-demo | admin | [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 33 |
| GET /api/admin/students/:id_student/prediction | admin | [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 36 |
| GET /api/admin/students/at-risk | admin | [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) line 21 |

### H.2 Authentication routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/auth/change-credential | authenticated | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 253 |
| GET /api/auth/google/callback | public | [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 129 |
| POST /api/auth/google/complete-signup | public | [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 222 |
| DELETE /api/auth/google/link | authenticated | [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 262 |
| GET /api/auth/google/pending | public | [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 211 |
| POST /api/auth/google/start | public | [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) line 89 |
| POST /api/auth/legacy-session | public | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 131 |
| POST /api/auth/login | public | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 85 |
| POST /api/auth/logout | authenticated | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 195 |
| POST /api/auth/logout-all | authenticated | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 206 |
| GET /api/auth/me | authenticated | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 177 |
| GET /api/auth/providers | public | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 157 |
| POST /api/auth/register-student | public | [backend/src/routes/authSignup.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js) line 175 |
| GET /api/auth/registration-courses | public | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 162 |
| GET /api/auth/sessions | authenticated | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 217 |
| DELETE /api/auth/sessions/:id | authenticated | [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js) line 227 |
| POST /api/auth/signup/email | public | [backend/src/routes/authSignup.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js) line 86 |
| GET /api/auth/signup/pending | public | [backend/src/routes/authSignup.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js) line 163 |
| POST /api/auth/signup/verify | public | [backend/src/routes/authSignup.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js) line 119 |

### H.3 Chatbot routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/chatbot/chat | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 65 |
| GET /api/chatbot/documents | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 199 |
| POST /api/chatbot/documents | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 244 |
| DELETE /api/chatbot/documents/:id | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 253 |
| GET /api/chatbot/documents/:id/content | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 209 |
| POST /api/chatbot/documents/from-lecture/:jobId | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 258 |
| GET /api/chatbot/health | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 136 |
| DELETE /api/chatbot/history/:session_id | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 181 |
| GET /api/chatbot/history/:session_id | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 159 |
| GET /api/chatbot/shared/documents | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 213 |
| POST /api/chatbot/shared/documents | admin | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 224 |
| DELETE /api/chatbot/shared/documents/:id | admin | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 236 |
| GET /api/chatbot/shared/documents/:id | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 216 |
| PATCH /api/chatbot/shared/documents/:id | admin | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 236 |
| PUT /api/chatbot/shared/documents/:id | admin | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 224 |
| GET /api/chatbot/shared/documents/:id/content | authenticated | [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) line 220 |

### H.4 Dashboard routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/dashboard/course-stats | admin | [backend/src/routes/dashboard.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 68 |
| GET /api/dashboard/predictions/recent | admin | [backend/src/routes/dashboard.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 41 |
| GET /api/dashboard/risk-distribution | admin | [backend/src/routes/dashboard.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 55 |
| GET /api/dashboard/stats | admin | [backend/src/routes/dashboard.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 14 |
| GET /api/dashboard/student-summary | student | [backend/src/routes/dashboard.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js) line 27 |

### H.5 Health routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/health | public | [backend/src/app.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) line 30 |

### H.6 LectureScribe routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-scribe/admin/saves | admin | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 163 |
| POST /api/lecture-scribe/callback | LectureScribe service signature | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 40 |
| GET /api/lecture-scribe/health | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 58 |
| GET /api/lecture-scribe/jobs | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 148 |
| POST /api/lecture-scribe/jobs | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 94 |
| GET /api/lecture-scribe/jobs/:jobId | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 187 |
| DELETE /api/lecture-scribe/jobs/:jobId/chat | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 245 |
| GET /api/lecture-scribe/jobs/:jobId/chat | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 228 |
| POST /api/lecture-scribe/jobs/:jobId/chat | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 232 |
| GET /api/lecture-scribe/jobs/:jobId/quizzes | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 249 |
| POST /api/lecture-scribe/jobs/:jobId/quizzes | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 253 |
| GET /api/lecture-scribe/jobs/:jobId/transcript | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 203 |
| GET /api/lecture-scribe/tools/status | authenticated | [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js) line 62 |

### H.7 Visual study notes routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-scribe/visual/front/:file | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 135 |
| POST /api/lecture-scribe/visual/open | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 109 |
| GET /api/lecture-scribe/visual/reader | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 121 |
| GET /api/lecture-scribe/visual/requests | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 85 |
| POST /api/lecture-scribe/visual/requests | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 90 |
| POST /api/lecture-scribe/visual/requests/:rid/cancel | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 99 |
| POST /api/lecture-scribe/visual/requests/:rid/retry | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 99 |
| GET /api/lecture-scribe/visual/status | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 74 |
| GET /api/lecture-scribe/visual/visual-notes/health | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 145 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 150 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/assets/:name | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 165 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/export.pdf | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 173 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/notes | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 157 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/notes.pdf | authenticated | [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js) line 173 |

### H.8 Lecture Study routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-study/admin/lectures | admin | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 58 |
| GET /api/lecture-study/admin/lectures/:id | admin | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 62 |
| POST /api/lecture-study/import | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 71 |
| GET /api/lecture-study/jobs/:id | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 144 |
| POST /api/lecture-study/jobs/:id/retry | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 145 |
| GET /api/lecture-study/lectures | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 54 |
| POST /api/lecture-study/lectures | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 65 |
| DELETE /api/lecture-study/lectures/:id | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 119 |
| GET /api/lecture-study/lectures/:id | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 117 |
| GET /api/lecture-study/lectures/:id/attempts | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 143 |
| DELETE /api/lecture-study/lectures/:id/messages | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 129 |
| GET /api/lecture-study/lectures/:id/messages | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 122 |
| POST /api/lecture-study/lectures/:id/messages | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 123 |
| GET /api/lecture-study/lectures/:id/quizzes | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 133 |
| POST /api/lecture-study/lectures/:id/quizzes | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 134 |
| GET /api/lecture-study/lectures/:id/recommendations | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 146 |
| GET /api/lecture-study/lectures/:id/transcript | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 118 |
| GET /api/lecture-study/quizzes/:id | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 138 |
| POST /api/lecture-study/quizzes/:id/attempts | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 139 |
| GET /api/lecture-study/status | authenticated | [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js) line 46 |

### H.9 Oral Exam routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/oral-exam/materials | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 25 |
| POST /api/oral-exam/materials/extract | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 40 |
| GET /api/oral-exam/sessions | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 53 |
| POST /api/oral-exam/sessions | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 54 |
| DELETE /api/oral-exam/sessions/:id | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 67 |
| GET /api/oral-exam/sessions/:id | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 63 |
| POST /api/oral-exam/sessions/:id/end | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 78 |
| POST /api/oral-exam/sessions/:id/evaluation | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 89 |
| POST /api/oral-exam/sessions/:id/start | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 71 |
| GET /api/oral-exam/status | authenticated | [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js) line 23 |

### H.10 Quiz Generator routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/question-generator/generate | authenticated | [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js) line 43 |
| GET /api/question-generator/health | authenticated | [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js) line 14 |

POST /api/question-generator/generate takes a multipart file (PDF, DOCX, TXT or PPTX, at most 4 MiB) and num_mcq, num_tf and num_essay (0-10 each, at least one). It also takes an optional difficulty (easy, medium or hard) and an optional language (auto, ar or en). The gateway rejects any other option value with 400 before it calls the Quiz Generator service.

### H.11 Readiness routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/ready | public | [backend/src/app.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js) line 31 |

### H.12 Services routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/services/warm-up | authenticated | [backend/src/routes/services.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/services.js) line 34 |

### H.13 Student routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/student/prediction | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 174 |
| POST /api/student/prediction | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 176 |
| GET /api/student/prediction-data | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 28 |
| PUT /api/student/prediction-data/:enrollment_id | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 51 |
| DELETE /api/student/scenarios/:enrollment_id | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 61 |
| GET /api/student/scenarios/:enrollment_id | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 52 |
| PUT /api/student/scenarios/:enrollment_id | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 49 |
| POST /api/student/scenarios/:enrollment_id/actual | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 85 |
| PATCH /api/student/scenarios/:enrollment_id/plan | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 71 |
| GET /api/student/scenarios/:enrollment_id/prediction | student | [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) line 89 |

## Appendix I: Configuration variable reference

This appendix lists configuration variables by name only; it contains no private values. A variable is required only when the module that reads it is enabled. Unless noted, variables configure the backend gateway. VITE_ variables are build-time frontend options, and LECTURE_STUDY_ engine variables configure the Python Lecture Study worker. The backend file .env.example shows example values.

| Variable | Purpose and default | Sensitivity | Read in |
| --- | --- | --- | --- |
| ADMIN_API_KEY | Credential for the EduPredict admin batch-prediction endpoint; required for that admin action | private | `backend/src/routes/admin.js` |
| APP_ORIGIN | Public application origin used for Google callbacks; must use https in production; falls back to FRONTEND_URL | configuration | `backend/src/config.js` |
| CHATBOT_API_URL | University chatbot service base URL; a built-in default applies when unset | configuration | `backend/src/routes/chatbot.js` |
| CHATBOT_HEALTH_URL | Health URL pinged by the keep-alive script; default is the chatbot base URL plus /live | configuration | `backend/scripts/renderKeepAlive.js` |
| CHATBOT_IDENTITY_MODE | Set to rs256 to sign per-user chatbot identity tokens; any other value disables signed identity | configuration | `backend/src/lib/chatbotIdentity.js` |
| CHATBOT_JWT_AUDIENCE | Audience claim of chatbot identity tokens; default edufusion-chatbot | configuration | `backend/src/lib/chatbotIdentity.js` |
| CHATBOT_JWT_ISSUER | Issuer claim of chatbot identity tokens; required when CHATBOT_IDENTITY_MODE is rs256 | configuration | `backend/src/lib/chatbotIdentity.js` |
| CHATBOT_SERVICE_KEY | Service key sent to the chatbot service; at least 32 characters | private | `backend/src/lib/providerAuth.js` |
| CHATBOT_SIGNING_KEY_FILE | Path to the RSA private key (2,048 bits or more) that signs chatbot identity tokens | private | `backend/src/lib/chatbotIdentity.js` |
| DATABASE_URL | Main PostgreSQL connection; required for gateway startup | private | `backend/src/config.js` |
| DB_LOG_QUERIES | Set to true to log each query's first 80 characters, duration and row count; default off | configuration | `backend/src/db/index.js` |
| DB_QUERY_RETRIES | Retries for transient query failures; default 2, range 0 to 5 | configuration | `backend/src/db/index.js` |
| DB_SSL | TLS for the main database; on unless set to false | configuration | `backend/src/db/index.js` |
| DB_SSL_CA | CA certificate trusted for the main database connection | private | `backend/src/db/index.js` |
| DEMO_ADMIN_PASSWORD | Password for the demo administrator created by the development seed script; at most 72 UTF-8 bytes | private | `backend/scripts/seed.js` |
| EDUPREDICT_API_URL | EduPredict service base URL; a built-in default applies when unset | configuration | `backend/src/routes/student.js` |
| EDUPREDICT_HEALTH_URL | Health URL pinged by the keep-alive script; default is the EduPredict base URL plus /health | configuration | `backend/scripts/renderKeepAlive.js` |
| EDUPREDICT_SERVICE_KEY | Service key sent to the EduPredict service; at least 32 characters | private | `backend/src/lib/providerAuth.js` |
| ELEVENLABS_API_KEY | ElevenLabs credential for oral exam speech-to-text and text-to-speech; required for the oral exam | private | `backend/src/oralExam/config.js` |
| ELEVENLABS_AR_VOICE_ID | ElevenLabs voice for Arabic oral exams; required for the oral exam | configuration | `backend/src/oralExam/voice.js` |
| ELEVENLABS_EN_VOICE_ID | ElevenLabs voice for English oral exams; required for the oral exam | configuration | `backend/src/oralExam/voice.js` |
| FRONTEND_URL | Main trusted frontend origin | configuration | `backend/src/lib/corsOrigins.js` |
| FRONTEND_URLS | Comma-separated additional exact trusted origins | configuration | `backend/src/lib/corsOrigins.js` |
| GOOGLE_ALLOWED_DOMAINS | Optional comma-separated Google Workspace domains allowed to sign in | configuration | `backend/src/lib/googleOAuth.js` |
| GOOGLE_CLIENT_ID | Google OAuth client ID; must be set together with the secret | configuration | `backend/src/config.js` |
| GOOGLE_CLIENT_SECRET | Google OAuth client secret; must be set together with the ID | private | `backend/src/config.js` |
| GOOGLE_SIGNUP_ENABLED | Set to true to allow public Google learner signup; default off | configuration | `backend/src/lib/googleOAuth.js` |
| GROQ_API_KEY | Groq credential for the academic assistant and lecture tools; those features are off without it | private | `backend/src/academicAssistant/index.js` |
| JWT_SECRET | Verifies legacy browser tokens during the one-time migration to cookie sessions only | private | `backend/src/lib/legacySession.js` |
| KEEP_ALIVE_TIMEOUT_MS | Request timeout of the keep-alive script; default 90,000 ms | configuration | `backend/scripts/renderKeepAlive.js` |
| LEARNERS_DAILY_AI_REQUESTS | Shared daily AI request budget for all learners; default 2,000 | configuration | `backend/src/middleware/limits.js` |
| LEARNERS_DAILY_LECTURES | Shared daily lecture budget for all learners; default 100 | configuration | `backend/src/middleware/limits.js` |
| LEARNERS_DAILY_ORAL_EXAMS | Shared daily oral exam budget for all learners; default 100 | configuration | `backend/src/middleware/limits.js` |
| LEARNERS_DAILY_UPLOADS | Shared daily upload budget for all learners; default 1,000 | configuration | `backend/src/middleware/limits.js` |
| LEARNER_DAILY_AI_REQUESTS | Daily AI request limit per learner; default 40 | configuration | `backend/src/middleware/limits.js` |
| LEARNER_DAILY_LECTURES | Daily lecture limit per learner; default 3 | configuration | `backend/src/middleware/limits.js` |
| LEARNER_DAILY_ORAL_EXAMS | Daily oral exam limit per learner; default 3 | configuration | `backend/src/middleware/limits.js` |
| LEARNER_DAILY_UPLOADS | Daily upload limit per learner; default 20 | configuration | `backend/src/middleware/limits.js` |
| LEARNING_BACKUP_KEY | Encryption key for learning-database backups; 32 random bytes encoded as base64 | private | `backend/scripts/backupLearning.js` |
| LEARNING_DATABASE_URL | Separate PostgreSQL connection for Lecture Study | private | `backend/src/lectureStudy/database.js` |
| LEARNING_DB_SSL | TLS for the learning database; on unless set to false, which is allowed only for a local host | configuration | `backend/src/lectureStudy/database.js` |
| LEARNING_DB_SSL_CA | CA certificate trusted for the learning database connection | private | `backend/src/lectureStudy/database.js` |
| LECTURESCRIBE_API_URL | LectureScribe service base URL; a built-in default applies when unset | configuration | `backend/src/lib/lectureScribe.js` |
| LECTURESCRIBE_CALLBACK_URL | Completion callback URL given to LectureScribe; derived from a public HTTPS request host when unset; unused without the gateway key | configuration | `backend/src/lectureLibrary/index.js` |
| LECTURESCRIBE_GATEWAY_KEY | Key shared with LectureScribe that authenticates gateway requests and signed completion callbacks; the server warns at hosted startup when it is missing | private | `backend/src/config.js` |
| LECTURESCRIBE_HEALTH_URL | Health URL pinged by the keep-alive script; default is the LectureScribe base URL plus /health | configuration | `backend/scripts/renderKeepAlive.js` |
| LECTURE_STUDY_EMBEDDINGS | Multilingual E5 embeddings for retrieval; default true | configuration | `services/lecture-study/engine.py` |
| LECTURE_STUDY_ENABLED | Set to true to enable the queued Lecture Study feature; default off | configuration | `backend/src/lectureStudy/database.js` |
| LECTURE_STUDY_GPU_LAYERS | Optional number of model layers (0 to 999) offloaded to the GPU by Ollama | configuration | `services/lecture-study/engine.py` |
| LECTURE_STUDY_MAX_DB_MB | Learning database size limit; default 500 MB, with a storage warning at 70% | configuration | `backend/src/lectureStudy/store.js` |
| LECTURE_STUDY_MODEL | Ollama model identifier; default qwen2.5:7b-instruct | configuration | `services/lecture-study/engine.py` |
| LECTURE_STUDY_OLLAMA_URL | Local Ollama endpoint; default http://127.0.0.1:11434 | configuration | `services/lecture-study/engine.py` |
| LECTURE_STUDY_PYTHON | Python executable for the worker; default python | configuration | `backend/scripts/lectureStudyWorker.js` |
| LECTURE_SYNC_BUDGET_MS | Time budget of one lecture-sync run; default 600,000 ms (10 minutes) | configuration | `backend/scripts/syncLectureJobs.js` |
| MAIL_FROM | Sender address; must be set together with SMTP_HOST | configuration | `backend/src/config.js` |
| NODE_ENV | Runtime mode; production enforces Secure cookies and an https APP_ORIGIN | configuration | `backend/src/config.js` |
| ORAL_EXAM_API_BASE_URL | Oral exam model endpoint; default https://openrouter.ai/api/v1 | configuration | `backend/src/oralExam/modelProvider.js` |
| ORAL_EXAM_API_KEY | OpenRouter credential for the oral exam examiner; required for the oral exam | private | `backend/src/oralExam/config.js` |
| ORAL_EXAM_APP_TITLE | Optional OpenRouter attribution title; default EduFusion Oral Exam | configuration | `backend/src/oralExam/modelProvider.js` |
| ORAL_EXAM_APP_URL | Optional OpenRouter attribution site URL; omitted when unset or invalid | configuration | `backend/src/oralExam/modelProvider.js` |
| ORAL_EXAM_CORE_CONCEPTS | Number of core concepts an oral exam covers; default 5, range 1 to 8 | configuration | `backend/src/oralExam/grading.js` |
| ORAL_EXAM_DIAGNOSTICS | Set to true to log WebSocket heartbeat and lease timing; default off | configuration | `backend/src/oralExam/realtime.js` |
| ORAL_EXAM_ENABLED | Set to true to enable the oral exam; it also requires ORAL_EXAM_API_KEY and the three ElevenLabs variables | configuration | `backend/src/oralExam/config.js` |
| ORAL_EXAM_FIXTURE_LEGACY_CLAIM | Test-only switch of the oral exam browser fixture that replays the old lease-claim policy | configuration | `backend/scripts/verifyOralExam.js` |
| ORAL_EXAM_FIXTURE_PORT | Test-only port of the oral exam browser fixture; default 5000 | configuration | `backend/scripts/verifyOralExam.js` |
| ORAL_EXAM_FIXTURE_REPORTS | Test-only switch that seeds a report-recovery scenario in the fixture | configuration | `backend/scripts/verifyOralExam.js` |
| ORAL_EXAM_FIXTURE_SLOW_ANSWERS | Test-only switch that sends ten times larger fixture answers | configuration | `backend/scripts/verifyOralExam.js` |
| ORAL_EXAM_MODEL | Oral exam model identifier; default openai/gpt-oss-120b | configuration | `backend/src/oralExam/modelProvider.js` |
| ORAL_EXAM_PREPARE_FIRST | Prepares the first question in advance; on by default outside tests, off when set to false | configuration | `backend/src/oralExam/opening.js` |
| ORAL_EXAM_PROVIDER_SORT | OpenRouter provider ordering: throughput (default), latency or price | configuration | `backend/src/oralExam/modelProvider.js` |
| PIN_SIGNUP_ENABLED | Set to true to allow student-ID signup; also requires working mail delivery | configuration | `backend/src/routes/authSignup.js` |
| PORT | Gateway listen port; default 5000 | configuration | `backend/src/index.js` |
| PREDICTION_SEED_TIMEOUT_MS | — (validated as 100 to 10,000 ms; .env.example sets 4,000) | configuration | `backend/src/config.js` |
| QUESTION_GENERATOR_API_URL | Quiz Generator service base URL; a built-in default applies when unset | configuration | `backend/src/routes/questionGenerator.js` |
| QUESTION_GENERATOR_SERVICE_KEY | Service key sent to the Quiz Generator service; at least 32 characters | private | `backend/src/lib/providerAuth.js` |
| RENDER | Set by the Render host; enables one trusted proxy hop when TRUST_PROXY is unset and the gateway-key startup warning | configuration | `backend/src/app.js` |
| RENDER_GIT_COMMIT | Set by the Render host; reported as the revision by /api/health | configuration | `backend/src/app.js` |
| SESSION_COOKIE_SECURE | Secure flag of session cookies, true or false; production rejects false | configuration | `backend/src/lib/session.js` |
| SMTP_HOST | SMTP server; must be set together with MAIL_FROM | configuration | `backend/src/config.js` |
| SMTP_PASS | SMTP password | private | `backend/src/lib/mailer.js` |
| SMTP_PORT | SMTP port; default 587 | configuration | `backend/src/lib/mailer.js` |
| SMTP_SECURE | Implicit TLS for SMTP when true; default false | configuration | `backend/src/lib/mailer.js` |
| SMTP_USER | Optional SMTP user name | configuration | `backend/src/lib/mailer.js` |
| TRUST_PROXY | Trusted reverse-proxy hop count, 0 to 3; default 1 on Vercel or Render, otherwise 0 | configuration | `backend/src/app.js` |
| VERCEL | Set by the Vercel host; same effect as RENDER | configuration | `backend/src/app.js` |
| VERCEL_GIT_COMMIT_SHA | Set by the Vercel host; reported as the revision by /api/health when RENDER_GIT_COMMIT is absent | configuration | `backend/src/app.js` |
| VITE_API_URL | Frontend API base; default /api | configuration | `frontend/src/services/api.js` |
| VITE_LECTURE_TOOLS_API_URL | Optional separate API base for lecture tools; falls back to VITE_ORAL_EXAM_API_URL | configuration | `frontend/src/services/lectureTools.js` |
| VITE_ORAL_EXAM_API_URL | Optional separate API base for the oral exam and its WebSocket | configuration | `frontend/src/services/oralExam.js` |
| VITE_SERVICE_WARMUP_ENABLED | Set to false to stop the frontend from waking sleeping services after sign-in; default on | configuration | `frontend/src/services/warmup.js` |

A dash (—) marks a variable that the gateway validates at startup but that no other gateway code reads at this baseline.

## Appendix J: Test file inventory

The baseline contains 71 test files: 37 backend, 28 frontend, 5 deployment-controller and 1 Lecture Study file. Shared test helpers are not listed.

- [backend/test/academicAssistant.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/academicAssistant.test.js)
- [backend/test/authMigration.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/authMigration.test.js)
- [backend/test/chatScope.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatScope.test.js)
- [backend/test/chatbotAuthDeadline.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotAuthDeadline.test.js)
- [backend/test/chatbotCanonicalRoutes.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotCanonicalRoutes.test.js)
- [backend/test/chatbotIdentity.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotIdentity.test.js)
- [backend/test/chatbotReliability.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotReliability.test.js)
- [backend/test/chatbotRoute.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotRoute.test.js)
- [backend/test/config.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/config.test.js)
- [backend/test/cors.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/cors.test.js)
- [backend/test/dbConnection.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/dbConnection.test.js)
- [backend/test/googleAuth.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleAuth.test.js)
- [backend/test/googleRegistrationPrivileges.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleRegistrationPrivileges.test.js)
- [backend/test/lectureLibrary.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureLibrary.test.js)
- [backend/test/lectureReliability.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureReliability.test.js)
- [backend/test/lectureStudy.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureStudy.test.js)
- [backend/test/lectureTools.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureTools.test.js)
- [backend/test/lectureVisual.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js)
- [backend/test/oralExam.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExam.test.js)
- [backend/test/oralExamConversation.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamConversation.test.js)
- [backend/test/oralExamDiagnostics.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamDiagnostics.test.js)
- [backend/test/oralExamGrading.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrading.test.js)
- [backend/test/oralExamGrounding.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrounding.test.js)
- [backend/test/oralExamInitialRecovery.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamInitialRecovery.test.js)
- [backend/test/oralExamLegacy.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLegacy.test.js)
- [backend/test/oralExamLifecycle.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLifecycle.test.js)
- [backend/test/oralExamMaterial.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamMaterial.test.js)
- [backend/test/oralExamModel.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamModel.test.js)
- [backend/test/oralExamQuota.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamQuota.test.js)
- [backend/test/oralExamVoice.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamVoice.test.js)
- [backend/test/oralVoice.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralVoice.test.js)
- [backend/test/platform.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js)
- [backend/test/protectedAuthMigration.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/protectedAuthMigration.test.js)
- [backend/test/providerAuth.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/providerAuth.test.js)
- [backend/test/publicLearner.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/publicLearner.test.js)
- [backend/test/quizText.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/quizText.test.js)
- [backend/test/upstream.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/upstream.test.js)
- [deploy/staging-cicd/test_backend_migrations.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_backend_migrations.py)
- [deploy/staging-cicd/test_backup_shared_storage.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_backup_shared_storage.py)
- [deploy/staging-cicd/test_guarded_release.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_guarded_release.py)
- [deploy/staging-cicd/test_lecture_snapshot.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_lecture_snapshot.py)
- [deploy/staging-cicd/test_pin_bindings.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_pin_bindings.py)
- [frontend/src/test/AdminWorkspace.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AdminWorkspace.test.jsx)
- [frontend/src/test/AuthFlow.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AuthFlow.test.jsx)
- [frontend/src/test/BrandedLoader.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/BrandedLoader.test.jsx)
- [frontend/src/test/ChatbotWorkspace.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/ChatbotWorkspace.test.jsx)
- [frontend/src/test/DashboardHome.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/DashboardHome.test.jsx)
- [frontend/src/test/Landing.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/Landing.test.jsx)
- [frontend/src/test/LectureScribePage.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureScribePage.test.jsx)
- [frontend/src/test/LectureStudy.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureStudy.test.jsx)
- [frontend/src/test/LectureTools.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureTools.test.jsx)
- [frontend/src/test/LegalPage.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LegalPage.test.jsx)
- [frontend/src/test/OralExam.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExam.test.jsx)
- [frontend/src/test/OralExamLectureHandoff.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamLectureHandoff.test.jsx)
- [frontend/src/test/OralExamReport.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamReport.test.jsx)
- [frontend/src/test/OralExamUpload.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamUpload.test.jsx)
- [frontend/src/test/OralExamVoice.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamVoice.test.jsx)
- [frontend/src/test/ProtectedRoute.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/ProtectedRoute.test.jsx)
- [frontend/src/test/PublicLearner.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/PublicLearner.test.jsx)
- [frontend/src/test/QuestionGenerator.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/QuestionGenerator.test.jsx)
- [frontend/src/test/Refinement.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/Refinement.test.jsx)
- [frontend/src/test/SharedKnowledge.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/SharedKnowledge.test.jsx)
- [frontend/src/test/StudentPredictionPage.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/StudentPredictionPage.test.jsx)
- [frontend/src/test/UxWalkthrough.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/UxWalkthrough.test.jsx)
- [frontend/src/test/VisualNotesSection.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/VisualNotesSection.test.jsx)
- [frontend/src/test/api.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/api.test.js)
- [frontend/src/test/apiDiagnostics.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/apiDiagnostics.test.js)
- [frontend/src/test/chatbotGateway.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/chatbotGateway.test.js)
- [frontend/src/test/scenario.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/scenario.test.js)
- [frontend/src/test/warmup.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/warmup.test.jsx)
- [services/lecture-study/test_engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py)

## Appendix K: Requirements traceability matrix

This matrix links each feature to its main implementation files, its automated tests, the chapter that documents it and the verification result at commit 14d0063.

| Feature | Implementation | Automated tests | Documentation | Verification |
| --- | --- | --- | --- | --- |
| Public learner and email signup | [auth signup](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js), [Google completion](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) | [learner tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/publicLearner.test.js), [registration grants](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleRegistrationPrivileges.test.js) | [registration reference](../../docs/api/registration-and-learner-access.md) | Backend suite passed |
| Visual study notes | [gateway route](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js), [notes section](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx) | [route tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js), [section tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/VisualNotesSection.test.jsx) | [visual study notes](../../docs/ai/visual-study-notes.md) | Backend and frontend suites passed |
| Accounts and Google sign-in | [Google routes](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js) | [Google sign-in tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleAuth.test.js) | [API overview](../../docs/api/overview.md) | Backend suite passed |
| Academic prediction and scenarios | [student routes](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js) | [platform tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js) | [EduPredict](../../docs/ai/edupredict.md) | Backend suite passed |
| Chatbot and documents | [chatbot routes](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js) | [chatbot route tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotCanonicalRoutes.test.js) | [chatbot](../../docs/ai/chatbot.md) | Backend suite passed |
| Lecture library | [lecture library](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js) | [lecture library tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureLibrary.test.js) | [LectureScribe and Quiz Generator](../../docs/ai/lecturescribe-and-question-generator.md) | Backend suite passed |
| Question generation | [gateway route](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js), [Quiz Generator page](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Placeholders.jsx), [practice quiz](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/quiz/PracticeQuiz.jsx) | [platform tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js), [page tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/QuestionGenerator.test.jsx), [service key tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/providerAuth.test.js) | [LectureScribe and Quiz Generator](../../docs/ai/lecturescribe-and-question-generator.md) | Backend and frontend suites passed; live end-to-end run on 9 October 2026 (commit 74da53c, before the difficulty slider) returned 88 questions in 8 workflows |
| Lecture Study | [study engine](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py) | [engine tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py) | [Lecture Study](../../docs/ai/lecture-study.md) | Python suite passed |
| Oral Exam | [realtime session](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js) | [lifecycle tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLifecycle.test.js) | [Oral Exam](../../docs/ai/oral-exam.md) | Backend and frontend suites passed; live sessions on 1 and 2 October 2026 scored 75, 93.2 and 96 out of 100 |
| Administration and academic clock | [admin routes](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js) | [platform tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js) | [administrator guide](../../docs/guides/administrator-and-advisor-guide.md) | Backend suite passed |
| Frontend and Arabic interface | [translations](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/index.jsx) | [sign-in flow tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AuthFlow.test.jsx) | [frontend architecture](../../docs/frontend/architecture.md) | Frontend suite passed |
| Guarded deployment | [release controller](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py) | [controller tests](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_guarded_release.py) | [deployment and runbooks](../../docs/operations/deployment-and-runbooks.md) | Controller suite passed; 2 Linux-only tests skipped on Windows |

Note: the automated suites replace AI services, Google OAuth and email delivery with mocks. A live result appears only where a dated live run exists; the testing chapter gives the details.

The documentation validator checks the 121 HTTP operations in the endpoint reference against route registration in the code. The schema appendix lists every table, constraint and index that the 25 migration files create.

## Appendix L: Glossary

| Term | Meaning |
| --- | --- |
| Actual prediction | An EduPredict risk prediction made from a student's current academic records, or the stored result for the same day |
| Baseline | The source commit (14d0063) that this document describes |
| C4 container | A deployable runtime building block in an architecture view; not necessarily a Docker container |
| Canonical chatbot mode | The chatbot integration in which the gateway sends a signed identity and the chatbot service keeps a separate workspace for each account |
| Difficulty | Two separate scales. Quiz Generator difficulty (Easy, Medium, Hard) is chosen by the student for each generated quiz and applies to the Quiz Generator only; lecture-transcript quizzes and Lecture Study quizzes do not take a difficulty level. Oral Exam turn difficulty (foundation, application, analysis) is set internally by the examiner for each turn. The two scales are not mapped to each other |
| EduFusion services | The services the team built, each in its own repository and deployed separately behind the gateway: the gateway itself, EduPredict, LectureScribe, the Quiz Generator and the university chatbot |
| Entitlement | An account's saved right to access a lecture job or shared content |
| Grounding | Limiting the context, citations and criteria a model uses to the selected source material |
| Hypothetical prediction | The result of an isolated what-if scenario; it never changes academic records |
| Learning domain | The separately configured database and worker state used by Lecture Study |
| Lease fence | A rotating database token that rejects writes from an outdated worker or socket |
| Lecture Study summary | Section summaries and concepts produced from the text of a stored lecture transcript |
| LectureScribe | The team's lecture-processing service; it transcribes YouTube lectures and builds visual study notes |
| Owner key | A namespaced identifier (`student:ID` or `user:ID`) that scopes data to one account |
| PGlite | A PostgreSQL-compatible engine that runs inside the automated tests |
| Quiz Generator | The EduFusion service and page (Arabic: «مولّد الاختبارات») that builds multiple-choice, true/false and essay questions from an uploaded document |
| Third-party API | An external service that EduFusion calls but does not build, such as Google OAuth, YouTube, ElevenLabs, Groq, OpenRouter, hosted language model APIs and email delivery |
| Visual study notes | LectureScribe notes built from a lecture video: the lecturer's explanation beside lettered slide frames, with key takeaways, review questions, the transcript and a PDF |

## Appendix M: Source file index and build record

### M.1 Build record

| Item | Value |
| --- | --- |
| Repository | GraduationGroup101/EduFusion-AI |
| Source commit | 14d0063ec6696f6f83d692abda06131ffc3abf28 |
| Documentation branch | docs/edufusion-comprehensive-documentation |
| Build | scripts/documentation/build_documentation.py from the chapter list in scripts/documentation/manifest.json |

### M.2 Source files by chapter

Each chapter was written from the following source and test files at the source commit.

**1 Introduction**

- [frontend/src/App.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx)
- [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js)
- [backend/src/db/queries.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/queries.js)
- [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js)
- [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js)
- [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js)
- [backend/test/platform.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js)
- [backend/test/publicLearner.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/publicLearner.test.js)
- [.github/workflows/ci.yml](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/.github/workflows/ci.yml)

**2 Background and related work**

- [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js)
- [backend/src/db/scenarios.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarios.js)
- [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js)
- [backend/src/lectureLibrary/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js)
- [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js)
- [services/lecture-study/engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py)
- [backend/src/lectureTools/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureTools/index.js)
- [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js)
- [backend/src/oralExam/grading.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/grading.js)
- [backend/src/oralExam/realtime.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js)

**3 Requirements and use cases**

- [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js)
- [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js)
- [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js)
- [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js)
- [frontend/src/components/lectures/VisualNotesSection.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx)
- [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js)
- [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js)
- [backend/src/oralExam/realtime.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js)
- [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js)
- [backend/test/lectureVisual.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js)
- [backend/test/platform.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js)
- [frontend/src/test/QuestionGenerator.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/QuestionGenerator.test.jsx)

**4 Project methodology**

- [.github/workflows/ci.yml](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/.github/workflows/ci.yml)
- [package.json](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/package.json)
- [backend/package.json](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/package.json)
- [frontend/package.json](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/package.json)
- [deploy/staging-cicd/guarded_release.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py)
- [deploy/staging-cicd/README.md](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/README.md)
- [backend/test/platform.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js)
- [services/lecture-study/test_engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py)

**5 System architecture and technology**

- [backend/src/app.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js)
- [backend/src/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/index.js)
- [backend/src/config.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js)
- [backend/src/middleware/csrf.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/csrf.js)
- [backend/src/db/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/index.js)
- [backend/src/lectureStudy/database.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/database.js)
- [backend/scripts/lectureStudyWorker.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/lectureStudyWorker.js)
- [services/lecture-study/engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py)
- [backend/src/oralExam/voice.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/voice.js)
- [backend/src/lib/mailer.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/mailer.js)
- [package.json](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/package.json)
- [backend/package.json](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/package.json)
- [frontend/package.json](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/package.json)

**6 Architecture decisions**

- [backend/src/lib/session.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/session.js)
- [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js)
- [backend/src/lectureLibrary/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js)
- [backend/src/lectureStudy/store.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/store.js)
- [backend/src/oralExam/realtime.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js)
- [deploy/staging-cicd/guarded_release.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py)

**7 Data architecture: ownership and lifecycle**

- [backend/src/db/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/index.js)
- [backend/src/db/queries.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/queries.js)
- [backend/src/db/appStore.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/appStore.js)
- [backend/src/db/scenarios.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarios.js)
- [backend/src/db/clocks.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/clocks.js)
- [backend/src/lectureStudy/store.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/store.js)
- [backend/scripts/migrate.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrate.js)
- [backend/scripts/migrateLearning.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrateLearning.js)
- [backend/scripts/cleanup.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/cleanup.js)
- [backend/scripts/cleanupLearning.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/cleanupLearning.js)
- [docs/operations/BACKEND_STAGING_MIGRATIONS.md](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/BACKEND_STAGING_MIGRATIONS.md)

**8 HTTP API: authentication and contracts**

- [backend/src/app.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js)
- [backend/src/middleware/csrf.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/csrf.js)
- [backend/src/lib/session.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/session.js)
- [backend/src/lib/legacySession.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/legacySession.js)
- [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js)
- [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js)
- [backend/src/lib/chatbotIdentity.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotIdentity.js)
- [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js)
- [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js)
- [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js)
- [frontend/src/services/api.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/api.js)

**9 Registration and learner access**

- [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js)
- [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js)
- [backend/src/routes/authSignup.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js)
- [backend/src/db/queries.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/queries.js)
- [backend/src/lib/mailer.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/mailer.js)
- [backend/src/middleware/limits.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js)
- [backend/migrations/019_student_registration.sql](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/019_student_registration.sql)
- [backend/migrations/020_email_verification.sql](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/020_email_verification.sql)
- [backend/migrations/021_public_learners.sql](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/021_public_learners.sql)

**10 Oral Exam WebSocket protocol**

- [backend/src/oralExam/realtime.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js)
- [backend/src/oralExam/voice.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/voice.js)
- [backend/src/oralExam/store.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/store.js)
- [frontend/src/hooks/useOralExamVoice.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/hooks/useOralExamVoice.js)
- [frontend/src/services/oralExamResume.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/oralExamResume.js)

**11 Security, privacy and threat assessment**

- [backend/src/lib/session.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/session.js)
- [backend/src/lib/studentPin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/studentPin.js)
- [backend/src/lib/googleOAuth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/googleOAuth.js)
- [backend/src/middleware/csrf.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/csrf.js)
- [backend/src/middleware/limits.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js)
- [backend/src/lib/rateLimitStore.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/rateLimitStore.js)
- [backend/src/lib/providerAuth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/providerAuth.js)
- [backend/src/oralExam/realtime.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js)
- [backend/migrations/017_auth_runtime_compatibility.sql](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/migrations/017_auth_runtime_compatibility.sql)

**12 EduPredict: academic risk prediction**

- [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js)
- [backend/src/db/queries.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/queries.js)
- [backend/src/db/scenarios.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarios.js)
- [backend/src/db/scenarioActual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/scenarioActual.js)
- [backend/test/platform.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js)
- [frontend/src/pages/StudentPredictionPage.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/StudentPredictionPage.jsx)

**13 LectureScribe transcription and the Quiz Generator**

- [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js)
- [backend/src/lib/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/lectureScribe.js)
- [backend/src/lectureLibrary/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js)
- [backend/scripts/syncLectureJobs.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/syncLectureJobs.js)
- [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js)
- [backend/src/lectureTools/quizText.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureTools/quizText.js)
- [backend/src/lectureTools/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureTools/index.js)
- [frontend/src/pages/Placeholders.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Placeholders.jsx)
- [frontend/src/components/quiz/PracticeQuiz.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/quiz/PracticeQuiz.jsx)
- [frontend/src/services/api.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/api.js)
- [backend/test/lectureLibrary.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureLibrary.test.js)
- [backend/test/lectureReliability.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureReliability.test.js)
- [backend/test/platform.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js)
- [frontend/src/test/QuestionGenerator.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/QuestionGenerator.test.jsx)

**14 LectureScribe visual study notes: from lecture video to illustrated notes**

- [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js)
- [backend/src/lib/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/lectureScribe.js)
- [frontend/src/components/lectures/VisualNotesSection.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx)
- [backend/test/lectureVisual.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js)
- [frontend/src/test/VisualNotesSection.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/VisualNotesSection.test.jsx)

**15 Academic Chatbot**

- [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js)
- [backend/src/academicAssistant/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/academicAssistant/index.js)
- [backend/src/lib/chatbotIdentity.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotIdentity.js)
- [backend/src/lib/chatScope.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatScope.js)
- [backend/src/lib/chatbotErrors.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotErrors.js)
- [backend/test/chatbotAuthDeadline.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotAuthDeadline.test.js)
- [backend/test/chatbotCanonicalRoutes.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotCanonicalRoutes.test.js)
- [frontend/src/hooks/useChatbotConnection.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/hooks/useChatbotConnection.js)

**16 Lecture Study: local retrieval and practice**

- [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js)
- [backend/src/lectureStudy/store.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/store.js)
- [backend/src/lectureStudy/contracts.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/contracts.js)
- [backend/scripts/lectureStudyWorker.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/lectureStudyWorker.js)
- [services/lecture-study/engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py)
- [services/lecture-study/test_engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py)

**17 Oral Exam: adaptive voice practice and scoring**

- [backend/src/oralExam/material.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/material.js)
- [backend/src/oralExam/ingest/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/ingest/index.js)
- [backend/src/oralExam/examiner.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/examiner.js)
- [backend/src/oralExam/modelProvider.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/modelProvider.js)
- [backend/src/oralExam/grounding.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/grounding.js)
- [backend/src/oralExam/grading.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/grading.js)
- [backend/src/oralExam/voice.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/voice.js)
- [backend/src/oralExam/realtime.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js)
- [backend/test/oralExamGrading.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrading.test.js)

**18 Frontend: routing, state and accessibility**

- [frontend/src/main.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/main.jsx)
- [frontend/src/App.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx)
- [frontend/src/context/AuthContext.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/context/AuthContext.jsx)
- [frontend/src/services/api.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/api.js)
- [frontend/src/services/lectureTools.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/lectureTools.js)
- [frontend/src/components/layout/Sidebar.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/layout/Sidebar.jsx)
- [frontend/src/pages/Placeholders.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Placeholders.jsx)
- [frontend/src/components/lectures/VisualNotesSection.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx)
- [frontend/src/i18n/index.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/index.jsx)
- [frontend/src/hooks/useOralExamVoice.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/hooks/useOralExamVoice.js)
- [frontend/src/components/Brand.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/Brand.jsx)

**19 Runtime interaction sequences**

- [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js)
- [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js)
- [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js)
- [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js)
- [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js)
- [frontend/src/components/lectures/VisualNotesSection.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx)
- [backend/scripts/lectureStudyWorker.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/lectureStudyWorker.js)
- [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js)
- [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js)
- [backend/src/oralExam/realtime.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js)
- [deploy/staging-cicd/guarded_release.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py)

**20 Deployment, operations and recovery**

- [.github/workflows/ci.yml](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/.github/workflows/ci.yml)
- [backend/Dockerfile](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/Dockerfile)
- [frontend/vite.config.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/vite.config.js)
- [deploy/staging-cicd/README.md](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/README.md)
- [deploy/staging-cicd/guarded_release.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py)
- [deploy/staging-cicd/backend_migrations.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/backend_migrations.py)
- [docs/operations/BACKEND_STAGING_MIGRATIONS.md](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/operations/BACKEND_STAGING_MIGRATIONS.md)
- [docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md)
- [backend/scripts/backupLearning.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/backupLearning.js)

**21 Testing, results and limitations**

- [backend/package.json](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/package.json)
- [frontend/package.json](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/package.json)
- [.github/workflows/ci.yml](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/.github/workflows/ci.yml)
- [backend/test/platform.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js)
- [backend/test/chatbotReliability.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotReliability.test.js)
- [services/lecture-study/test_engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py)
- [deploy/staging-cicd/test_guarded_release.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_guarded_release.py)
- [docs/security/QUIZ_REAL_E2E_VERIFICATION.md](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/security/QUIZ_REAL_E2E_VERIFICATION.md)
- [docs/reviews/oral-exam-evaluation-2026-10-01.md](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/docs/reviews/oral-exam-evaluation-2026-10-01.md)

**Appendix A: Student guide (university-enrolled)**

- [frontend/src/pages/Auth.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Auth.jsx)
- [frontend/src/pages/AccountPage.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/AccountPage.jsx)
- [frontend/src/pages/StudentPredictionPage.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/StudentPredictionPage.jsx)
- [frontend/src/pages/LectureScribePage.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/LectureScribePage.jsx)
- [frontend/src/components/lectures/VisualNotesSection.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx)
- [frontend/src/components/lectures/LectureWorkspace.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/LectureWorkspace.jsx)
- [frontend/src/pages/Placeholders.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Placeholders.jsx)
- [frontend/src/pages/ChatbotPage.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/ChatbotPage.jsx)
- [frontend/src/pages/OralExamPage.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/OralExamPage.jsx)
- [frontend/src/i18n/en.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/en.js)
- [backend/src/routes/authSignup.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js)

**Appendix B: Independent learner guide**

- [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js)
- [frontend/src/pages/LearnerSignup.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/LearnerSignup.jsx)
- [frontend/src/pages/LearnerHome.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/LearnerHome.jsx)
- [backend/src/middleware/limits.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js)
- [frontend/src/App.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx)
- [frontend/src/i18n/en.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/en.js)

**Appendix C: Administrator guide**

- [frontend/src/App.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx)
- [frontend/src/components/layout/Sidebar.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/layout/Sidebar.jsx)
- [frontend/src/pages/AdminPages.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/AdminPages.jsx)
- [frontend/src/pages/Placeholders.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Placeholders.jsx)
- [frontend/src/components/SharedKnowledge.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/SharedKnowledge.jsx)
- [frontend/src/components/lectures/AdminLectureSaves.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/AdminLectureSaves.jsx)
- [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js)
- [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js)
- [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js)

**Appendix D: Arabic user guide (دليل المستخدم باللغة العربية)**

- [frontend/src/i18n/ar.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/ar.js)
- [frontend/src/i18n/index.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/index.jsx)
- [frontend/src/App.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/App.jsx)
- [frontend/src/components/layout/Sidebar.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/layout/Sidebar.jsx)
- [frontend/src/components/lectures/VisualNotesSection.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx)
- [frontend/src/pages/Placeholders.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Placeholders.jsx)
- [frontend/src/pages/AdminPages.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/AdminPages.jsx)
- [backend/src/middleware/limits.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js)

**Appendix E: Developer onboarding and repository structure**

- [package.json](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/package.json)
- [backend/.env.example](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/.env.example)
- [backend/scripts/seed.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/seed.js)
- [backend/scripts/migrate.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrate.js)
- [backend/scripts/migrateLearning.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/migrateLearning.js)
- [frontend/vite.config.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/vite.config.js)
- [backend/src/app.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js)
- [backend/src/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/index.js)

**Appendix H: HTTP endpoint inventory**

- [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js)
- [backend/src/routes/auth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/auth.js)
- [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js)
- [backend/src/routes/authSignup.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js)
- [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js)
- [backend/src/routes/dashboard.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/dashboard.js)
- [backend/src/app.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js)
- [backend/src/routes/lectureScribe.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureScribe.js)
- [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js)
- [backend/src/routes/lectureStudy.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureStudy.js)
- [backend/src/routes/oralExam.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/oralExam.js)
- [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js)
- [backend/src/routes/services.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/services.js)
- [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js)

**Appendix I: Configuration variable reference**

- [backend/.env.example](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/.env.example)
- [backend/src/config.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/config.js)
- [backend/src/app.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/app.js)
- [backend/src/db/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/db/index.js)
- [backend/src/lib/session.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/session.js)
- [backend/src/lib/providerAuth.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/providerAuth.js)
- [backend/src/lib/chatbotIdentity.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lib/chatbotIdentity.js)
- [backend/src/middleware/limits.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/middleware/limits.js)
- [backend/src/lectureStudy/database.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureStudy/database.js)
- [backend/src/oralExam/modelProvider.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/modelProvider.js)
- [backend/scripts/renderKeepAlive.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/scripts/renderKeepAlive.js)
- [services/lecture-study/engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py)
- [frontend/src/services/api.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/services/api.js)

**Appendix J: Test file inventory**

- [backend/test/academicAssistant.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/academicAssistant.test.js)
- [backend/test/authMigration.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/authMigration.test.js)
- [backend/test/chatScope.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatScope.test.js)
- [backend/test/chatbotAuthDeadline.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotAuthDeadline.test.js)
- [backend/test/chatbotCanonicalRoutes.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotCanonicalRoutes.test.js)
- [backend/test/chatbotIdentity.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotIdentity.test.js)
- [backend/test/chatbotReliability.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotReliability.test.js)
- [backend/test/chatbotRoute.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotRoute.test.js)
- [backend/test/config.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/config.test.js)
- [backend/test/cors.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/cors.test.js)
- [backend/test/dbConnection.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/dbConnection.test.js)
- [backend/test/googleAuth.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleAuth.test.js)
- [backend/test/googleRegistrationPrivileges.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleRegistrationPrivileges.test.js)
- [backend/test/lectureLibrary.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureLibrary.test.js)
- [backend/test/lectureReliability.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureReliability.test.js)
- [backend/test/lectureStudy.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureStudy.test.js)
- [backend/test/lectureTools.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureTools.test.js)
- [backend/test/lectureVisual.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js)
- [backend/test/oralExam.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExam.test.js)
- [backend/test/oralExamConversation.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamConversation.test.js)
- [backend/test/oralExamDiagnostics.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamDiagnostics.test.js)
- [backend/test/oralExamGrading.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrading.test.js)
- [backend/test/oralExamGrounding.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamGrounding.test.js)
- [backend/test/oralExamInitialRecovery.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamInitialRecovery.test.js)
- [backend/test/oralExamLegacy.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLegacy.test.js)
- [backend/test/oralExamLifecycle.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLifecycle.test.js)
- [backend/test/oralExamMaterial.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamMaterial.test.js)
- [backend/test/oralExamModel.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamModel.test.js)
- [backend/test/oralExamQuota.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamQuota.test.js)
- [backend/test/oralExamVoice.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamVoice.test.js)
- [backend/test/oralVoice.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralVoice.test.js)
- [backend/test/platform.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js)
- [backend/test/protectedAuthMigration.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/protectedAuthMigration.test.js)
- [backend/test/providerAuth.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/providerAuth.test.js)
- [backend/test/publicLearner.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/publicLearner.test.js)
- [backend/test/quizText.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/quizText.test.js)
- [backend/test/upstream.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/upstream.test.js)
- [deploy/staging-cicd/test_backend_migrations.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_backend_migrations.py)
- [deploy/staging-cicd/test_backup_shared_storage.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_backup_shared_storage.py)
- [deploy/staging-cicd/test_guarded_release.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_guarded_release.py)
- [deploy/staging-cicd/test_lecture_snapshot.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_lecture_snapshot.py)
- [deploy/staging-cicd/test_pin_bindings.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_pin_bindings.py)
- [frontend/src/test/AdminWorkspace.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AdminWorkspace.test.jsx)
- [frontend/src/test/AuthFlow.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AuthFlow.test.jsx)
- [frontend/src/test/BrandedLoader.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/BrandedLoader.test.jsx)
- [frontend/src/test/ChatbotWorkspace.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/ChatbotWorkspace.test.jsx)
- [frontend/src/test/DashboardHome.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/DashboardHome.test.jsx)
- [frontend/src/test/Landing.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/Landing.test.jsx)
- [frontend/src/test/LectureScribePage.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureScribePage.test.jsx)
- [frontend/src/test/LectureStudy.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureStudy.test.jsx)
- [frontend/src/test/LectureTools.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LectureTools.test.jsx)
- [frontend/src/test/LegalPage.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/LegalPage.test.jsx)
- [frontend/src/test/OralExam.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExam.test.jsx)
- [frontend/src/test/OralExamLectureHandoff.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamLectureHandoff.test.jsx)
- [frontend/src/test/OralExamReport.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamReport.test.jsx)
- [frontend/src/test/OralExamUpload.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamUpload.test.jsx)
- [frontend/src/test/OralExamVoice.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/OralExamVoice.test.jsx)
- [frontend/src/test/ProtectedRoute.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/ProtectedRoute.test.jsx)
- [frontend/src/test/PublicLearner.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/PublicLearner.test.jsx)
- [frontend/src/test/QuestionGenerator.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/QuestionGenerator.test.jsx)
- [frontend/src/test/Refinement.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/Refinement.test.jsx)
- [frontend/src/test/SharedKnowledge.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/SharedKnowledge.test.jsx)
- [frontend/src/test/StudentPredictionPage.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/StudentPredictionPage.test.jsx)
- [frontend/src/test/UxWalkthrough.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/UxWalkthrough.test.jsx)
- [frontend/src/test/VisualNotesSection.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/VisualNotesSection.test.jsx)
- [frontend/src/test/api.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/api.test.js)
- [frontend/src/test/apiDiagnostics.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/apiDiagnostics.test.js)
- [frontend/src/test/chatbotGateway.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/chatbotGateway.test.js)
- [frontend/src/test/scenario.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/scenario.test.js)
- [frontend/src/test/warmup.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/warmup.test.jsx)
- [services/lecture-study/test_engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py)

**Appendix K: Requirements traceability matrix**

- [backend/src/routes/authSignup.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authSignup.js)
- [backend/src/routes/authGoogle.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/authGoogle.js)
- [backend/test/publicLearner.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/publicLearner.test.js)
- [backend/test/googleRegistrationPrivileges.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleRegistrationPrivileges.test.js)
- [backend/src/routes/lectureVisual.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/lectureVisual.js)
- [frontend/src/components/lectures/VisualNotesSection.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/lectures/VisualNotesSection.jsx)
- [backend/test/lectureVisual.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureVisual.test.js)
- [frontend/src/test/VisualNotesSection.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/VisualNotesSection.test.jsx)
- [backend/test/googleAuth.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/googleAuth.test.js)
- [backend/src/routes/student.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/student.js)
- [backend/test/platform.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/platform.test.js)
- [backend/src/routes/chatbot.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/chatbot.js)
- [backend/test/chatbotCanonicalRoutes.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/chatbotCanonicalRoutes.test.js)
- [backend/src/lectureLibrary/index.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/lectureLibrary/index.js)
- [backend/test/lectureLibrary.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/lectureLibrary.test.js)
- [backend/src/routes/questionGenerator.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/questionGenerator.js)
- [frontend/src/pages/Placeholders.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/pages/Placeholders.jsx)
- [frontend/src/components/quiz/PracticeQuiz.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/components/quiz/PracticeQuiz.jsx)
- [frontend/src/test/QuestionGenerator.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/QuestionGenerator.test.jsx)
- [backend/test/providerAuth.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/providerAuth.test.js)
- [services/lecture-study/engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/engine.py)
- [services/lecture-study/test_engine.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/services/lecture-study/test_engine.py)
- [backend/src/oralExam/realtime.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/oralExam/realtime.js)
- [backend/test/oralExamLifecycle.test.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/test/oralExamLifecycle.test.js)
- [backend/src/routes/admin.js](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/backend/src/routes/admin.js)
- [frontend/src/i18n/index.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/i18n/index.jsx)
- [frontend/src/test/AuthFlow.test.jsx](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/frontend/src/test/AuthFlow.test.jsx)
- [deploy/staging-cicd/guarded_release.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/guarded_release.py)
- [deploy/staging-cicd/test_guarded_release.py](https://github.com/GraduationGroup101/EduFusion-AI/blob/14d0063ec6696f6f83d692abda06131ffc3abf28/deploy/staging-cicd/test_guarded_release.py)

