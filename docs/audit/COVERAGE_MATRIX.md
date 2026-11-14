# Requirements traceability matrix

This matrix links each feature to its main implementation files, its automated tests, the chapter that documents it and the verification result at commit 14d0063.

| Feature | Implementation | Automated tests | Documentation | Verification |
| --- | --- | --- | --- | --- |
| Public learner and email signup | [auth signup](../../backend/src/routes/authSignup.js), [Google completion](../../backend/src/routes/authGoogle.js) | [learner tests](../../backend/test/publicLearner.test.js), [registration grants](../../backend/test/googleRegistrationPrivileges.test.js) | [registration reference](../api/registration-and-learner-access.md) | Backend suite passed |
| Visual study notes | [gateway route](../../backend/src/routes/lectureVisual.js), [notes section](../../frontend/src/components/lectures/VisualNotesSection.jsx) | [route tests](../../backend/test/lectureVisual.test.js), [section tests](../../frontend/src/test/VisualNotesSection.test.jsx) | [visual study notes](../ai/visual-study-notes.md) | Backend and frontend suites passed |
| Accounts and Google sign-in | [Google routes](../../backend/src/routes/authGoogle.js) | [Google sign-in tests](../../backend/test/googleAuth.test.js) | [API overview](../api/overview.md) | Backend suite passed |
| Academic prediction and scenarios | [student routes](../../backend/src/routes/student.js) | [platform tests](../../backend/test/platform.test.js) | [EduPredict](../ai/edupredict.md) | Backend suite passed |
| Chatbot and documents | [chatbot routes](../../backend/src/routes/chatbot.js) | [chatbot route tests](../../backend/test/chatbotCanonicalRoutes.test.js) | [chatbot](../ai/chatbot.md) | Backend suite passed |
| Lecture library | [lecture library](../../backend/src/lectureLibrary/index.js) | [lecture library tests](../../backend/test/lectureLibrary.test.js) | [LectureScribe and Quiz Generator](../ai/lecturescribe-and-question-generator.md) | Backend suite passed |
| Question generation | [gateway route](../../backend/src/routes/questionGenerator.js), [Quiz Generator page](../../frontend/src/pages/Placeholders.jsx), [practice quiz](../../frontend/src/components/quiz/PracticeQuiz.jsx) | [platform tests](../../backend/test/platform.test.js), [page tests](../../frontend/src/test/QuestionGenerator.test.jsx), [service key tests](../../backend/test/providerAuth.test.js) | [LectureScribe and Quiz Generator](../ai/lecturescribe-and-question-generator.md) | Backend and frontend suites passed; live end-to-end run on 9 October 2026 (commit 74da53c, before the difficulty slider) returned 88 questions in 8 workflows |
| Lecture Study | [study engine](../../services/lecture-study/engine.py) | [engine tests](../../services/lecture-study/test_engine.py) | [Lecture Study](../ai/lecture-study.md) | Python suite passed |
| Oral Exam | [realtime session](../../backend/src/oralExam/realtime.js) | [lifecycle tests](../../backend/test/oralExamLifecycle.test.js) | [Oral Exam](../ai/oral-exam.md) | Backend and frontend suites passed; live sessions on 1 and 2 October 2026 scored 75, 93.2 and 96 out of 100 |
| Administration and academic clock | [admin routes](../../backend/src/routes/admin.js) | [platform tests](../../backend/test/platform.test.js) | [administrator guide](../guides/administrator-and-advisor-guide.md) | Backend suite passed |
| Frontend and Arabic interface | [translations](../../frontend/src/i18n/index.jsx) | [sign-in flow tests](../../frontend/src/test/AuthFlow.test.jsx) | [frontend architecture](../frontend/architecture.md) | Frontend suite passed |
| Guarded deployment | [release controller](../../deploy/staging-cicd/guarded_release.py) | [controller tests](../../deploy/staging-cicd/test_guarded_release.py) | [deployment and runbooks](../operations/deployment-and-runbooks.md) | Controller suite passed; 2 Linux-only tests skipped on Windows |

Note: the automated suites replace AI services, Google OAuth and email delivery with mocks. A live result appears only where a dated live run exists; the testing chapter gives the details.

The documentation validator checks the 121 HTTP operations in the endpoint reference against route registration in the code. The schema appendix lists every table, constraint and index that the 25 migration files create.

[Documentation index](../README.md)
