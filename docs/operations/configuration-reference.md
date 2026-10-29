# Configuration variable reference

Values are intentionally omitted. This reference lists literal environment names consumed by source, with separate notes for computed provider fields and build variables. Not every optional feature is needed to start the core application. Provider URL defaults in code are historical fallback configuration rather than proof of active hosting.

| Variable | Purpose and requirement | Sensitivity | Source |
| --- | --- | --- | --- |
| ADMIN_API_KEY | Admin EduPredict batch credential | private | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) |
| CHATBOT_API_URL | Optional module endpoint override | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| CHATBOT_HEALTH_URL | Component-specific option; required status and default are defined in referenced source | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| CHATBOT_IDENTITY_MODE | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js) |
| CHATBOT_JWT_AUDIENCE | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js) |
| CHATBOT_JWT_ISSUER | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js) |
| CHATBOT_SIGNING_KEY_FILE | Canonical identity signing key file path | private | [backend/src/lectureTools/index.js](../../backend/src/lectureTools/index.js) |
| DATABASE_URL | Main PostgreSQL connection; required for gateway startup | private | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| DB_LOG_QUERIES | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/db/index.js](../../backend/src/db/index.js) |
| DB_QUERY_RETRIES | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/db/index.js](../../backend/src/db/index.js) |
| DB_SSL | TLS enablement; false only where intentionally configured | configuration | [backend/src/db/index.js](../../backend/src/db/index.js) |
| DB_SSL_CA | Private database CA trust | private | [backend/src/db/index.js](../../backend/src/db/index.js) |
| DEMO_ADMIN_PASSWORD | Component-specific option; required status and default are defined in referenced source | private | [backend/scripts/seed.js](../../backend/scripts/seed.js) |
| EDUPREDICT_API_URL | Optional module endpoint override | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| EDUPREDICT_HEALTH_URL | Component-specific option; required status and default are defined in referenced source | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| ELEVENLABS_API_KEY | Component-specific option; required status and default are defined in referenced source | private | [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js) |
| ELEVENLABS_AR_VOICE_ID | Required voice identity when Oral Exam is enabled | configuration | [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js) |
| ELEVENLABS_EN_VOICE_ID | Required voice identity when Oral Exam is enabled | configuration | [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js) |
| FRONTEND_URL | Canonical frontend origin | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| GROQ_API_KEY | Optional Groq model credential | private | [backend/src/academicAssistant/index.js](../../backend/src/academicAssistant/index.js) |
| JWT_SECRET | Component-specific option; required status and default are defined in referenced source | private | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| KEEP_ALIVE_TIMEOUT_MS | Component-specific option; required status and default are defined in referenced source | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| LEARNING_BACKUP_KEY | Component-specific option; required status and default are defined in referenced source | private | [backend/scripts/backupLearning.js](../../backend/scripts/backupLearning.js) |
| LEARNING_DATABASE_URL | Separate optional learning PostgreSQL connection | private | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LEARNING_DB_SSL | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LEARNING_DB_SSL_CA | Component-specific option; required status and default are defined in referenced source | private | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LECTURESCRIBE_API_URL | Optional module endpoint override | configuration | [backend/src/lib/lectureScribe.js](../../backend/src/lib/lectureScribe.js) |
| LECTURESCRIBE_HEALTH_URL | Component-specific option; required status and default are defined in referenced source | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| LECTURE_STUDY_EMBEDDINGS | Enable normalized multilingual E5 embeddings | configuration | [services/lecture-study/engine.py](../../services/lecture-study/engine.py) |
| LECTURE_STUDY_ENABLED | Optional queued learning feature | configuration | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LECTURE_STUDY_GPU_LAYERS | Optional learning worker or resource policy; inspect referenced default | configuration | [services/lecture-study/engine.py](../../services/lecture-study/engine.py) |
| LECTURE_STUDY_MAX_DB_MB | Optional learning worker or resource policy; inspect referenced default | configuration | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LECTURE_STUDY_MODEL | Ollama model identifier | configuration | [services/lecture-study/engine.py](../../services/lecture-study/engine.py) |
| LECTURE_STUDY_OLLAMA_URL | Local generation endpoint | configuration | [services/lecture-study/engine.py](../../services/lecture-study/engine.py) |
| LECTURE_STUDY_PYTHON | Worker Python executable | configuration | [backend/scripts/lectureStudyWorker.js](../../backend/scripts/lectureStudyWorker.js) |
| LECTURE_SYNC_BUDGET_MS | Component-specific option; required status and default are defined in referenced source | configuration | [backend/scripts/syncLectureJobs.js](../../backend/scripts/syncLectureJobs.js) |
| NODE_ENV | Runtime security and development behavior | configuration | [backend/scripts/seed.js](../../backend/scripts/seed.js) |
| ORAL_EXAM_CORE_CONCEPTS | Optional oral runtime/model policy; inspect referenced default | configuration | [backend/src/oralExam/grading.js](../../backend/src/oralExam/grading.js) |
| ORAL_EXAM_DIAGNOSTICS | Optional oral runtime/model policy; inspect referenced default | configuration | [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js) |
| ORAL_EXAM_ENABLED | Oral practice feature gate | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_LEGACY_CLAIM | Optional oral runtime/model policy; inspect referenced default | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_PORT | Optional oral runtime/model policy; inspect referenced default | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_REPORTS | Optional oral runtime/model policy; inspect referenced default | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_SLOW_ANSWERS | Optional oral runtime/model policy; inspect referenced default | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_PREPARE_FIRST | Optional oral runtime/model policy; inspect referenced default | configuration | [backend/src/oralExam/opening.js](../../backend/src/oralExam/opening.js) |
| PORT | Gateway listen port | configuration | [backend/src/index.js](../../backend/src/index.js) |
| QUESTION_GENERATOR_API_URL | Optional module endpoint override | configuration | [backend/src/lectureTools/index.js](../../backend/src/lectureTools/index.js) |
| QUESTION_GENERATOR_SERVICE_KEY | Component-specific option; required status and default are defined in referenced source | private | [backend/src/lectureTools/index.js](../../backend/src/lectureTools/index.js) |
| RENDER | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/app.js](../../backend/src/app.js) |
| RENDER_GIT_COMMIT | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/app.js](../../backend/src/app.js) |
| TRUST_PROXY | Explicit proxy hop count from 0 to 3 | configuration | [backend/src/app.js](../../backend/src/app.js) |
| VERCEL | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/app.js](../../backend/src/app.js) |
| VERCEL_GIT_COMMIT_SHA | Component-specific option; required status and default are defined in referenced source | configuration | [backend/src/app.js](../../backend/src/app.js) |

Additional computed provider configuration names are defined by providerAuth and chatbotIdentity, including service keys and identity issuer/audience/signing fields. VITE_API_URL is a frontend build-time variable and normally remains /api; VITE_API_DIAGNOSTICS and VITE_ORAL_EXAM_DIAGNOSTICS control opt-in browser diagnostics. Inspect backend/.env.example and the referenced provider factories when enabling a module. A literal-name inventory alone is not proof that every runtime option was enumerated.

Evidence: [backend/.env.example](../../backend/.env.example), [backend/src/lib/providerAuth.js](../../backend/src/lib/providerAuth.js), [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js), [frontend/src/services/api.js](../../frontend/src/services/api.js).
## Computed provider and build configuration

| Variable | Purpose and conditional requirement | Sensitivity | Source |
| --- | --- | --- | --- |
| EDUPREDICT_SERVICE_KEY | Required by EduPredict provider calls; at least 32 characters | private | [backend/src/lib/providerAuth.js](../../backend/src/lib/providerAuth.js) |
| CHATBOT_SERVICE_KEY | Required by legacy authenticated chatbot provider calls; at least 32 characters | private | [backend/src/lib/providerAuth.js](../../backend/src/lib/providerAuth.js) |
| ORAL_EXAM_API_BASE_URL | Optional validated model transport base; defaults to OpenRouter | configuration | [backend/src/oralExam/modelProvider.js](../../backend/src/oralExam/modelProvider.js) |
| ORAL_EXAM_MODEL | Optional configured oral model identifier | configuration | [backend/src/oralExam/modelProvider.js](../../backend/src/oralExam/modelProvider.js) |
| VITE_API_URL | Build-time browser base; normally /api for cookie sessions | configuration | [frontend/src/services/api.js](../../frontend/src/services/api.js) |
| VITE_API_DIAGNOSTICS | Optional browser API diagnostics | configuration | [frontend/src/services/apiDiagnostics.js](../../frontend/src/services/apiDiagnostics.js) |
| VITE_ORAL_EXAM_DIAGNOSTICS | Optional browser oral diagnostics | configuration | [frontend/src/services/oralExamDiagnostics.js](../../frontend/src/services/oralExamDiagnostics.js) |


[Documentation index](../README.md)
