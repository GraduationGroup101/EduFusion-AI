# Implementation traceability matrix

Coverage is tied to code and validation scope, not to the number of files produced. The route and schema appendices give measured source inventories. No full behavioral or line-coverage percentage is claimed.

| Feature | Implementation | Test evidence | Documentation | Verification and gap |
| --- | --- | --- | --- | --- |
| Accounts and Google | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) | [backend/test/googleAuth.test.js](../../backend/test/googleAuth.test.js) | [docs/api/overview.md](../api/overview.md) | Source and offline checks; live provider or environment unverified |
| Academic prediction and scenarios | [backend/src/routes/student.js](../../backend/src/routes/student.js) | [backend/test/platform.test.js](../../backend/test/platform.test.js) | [docs/ai/edupredict.md](../ai/edupredict.md) | Source and offline checks; live provider or environment unverified |
| Chatbot and documents | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) | [backend/test/chatbotCanonicalRoutes.test.js](../../backend/test/chatbotCanonicalRoutes.test.js) | [docs/ai/chatbot.md](../ai/chatbot.md) | Source and offline checks; live provider or environment unverified |
| Lecture library | [backend/src/lectureLibrary/index.js](../../backend/src/lectureLibrary/index.js) | [backend/test/lectureLibrary.test.js](../../backend/test/lectureLibrary.test.js) | [docs/ai/lecturescribe-and-question-generator.md](../ai/lecturescribe-and-question-generator.md) | Source and offline checks; live provider or environment unverified |
| Question generation | [backend/src/routes/questionGenerator.js](../../backend/src/routes/questionGenerator.js) | [backend/test/providerAuth.test.js](../../backend/test/providerAuth.test.js) | [docs/ai/lecturescribe-and-question-generator.md](../ai/lecturescribe-and-question-generator.md) | Source and offline checks; live provider or environment unverified |
| Lecture Study | [services/lecture-study/engine.py](../../services/lecture-study/engine.py) | [services/lecture-study/test_engine.py](../../services/lecture-study/test_engine.py) | [docs/ai/lecture-study.md](../ai/lecture-study.md) | Source and offline checks; live provider or environment unverified |
| Oral Exam | [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js) | [backend/test/oralExamLifecycle.test.js](../../backend/test/oralExamLifecycle.test.js) | [docs/ai/oral-exam.md](../ai/oral-exam.md) | Source and offline checks; live provider or environment unverified |
| Admin and clock | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) | [backend/test/platform.test.js](../../backend/test/platform.test.js) | [docs/guides/administrator-and-advisor-guide.md](../guides/administrator-and-advisor-guide.md) | Source and offline checks; live provider or environment unverified |
| Frontend and Arabic | [frontend/src/i18n/index.jsx](../../frontend/src/i18n/index.jsx) | [frontend/src/test/AuthFlow.test.jsx](../../frontend/src/test/AuthFlow.test.jsx) | [docs/frontend/architecture.md](../frontend/architecture.md) | Source and offline checks; live provider or environment unverified |
| Guarded deployment | [deploy/staging-cicd/guarded_release.py](../../deploy/staging-cicd/guarded_release.py) | [deploy/staging-cicd/test_guarded_release.py](../../deploy/staging-cicd/test_guarded_release.py) | [docs/operations/deployment-and-runbooks.md](../operations/deployment-and-runbooks.md) | Source and offline checks; live provider or environment unverified |

The 104 HTTP operation inventory is checked against registration, and every table/constraint/index produced by 22 isolated migrations appears in the schema appendix. This does not establish live-catalog equivalence. Research provenance and external model correctness remain gaps even where contract tests pass.

[Documentation index](../README.md)
