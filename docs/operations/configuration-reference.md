# Configuration variable reference

Variable names only; no private values are included. Required status is conditional on the enabled module. The following combines literal env/process.env reads, Python env names and explicit computed provider/budget fields. Build-time VITE options are distinct from server configuration.

| Variable | Purpose and conditional requirement | Sensitivity | Source |
| --- | --- | --- | --- |
| ADMIN_API_KEY | Admin EduPredict batch credential | private | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) |
| APP_ORIGIN | Public same-origin application callback origin | configuration | [backend/src/config.js](../../backend/src/config.js) |
| CHATBOT_API_URL | Optional endpoint override; defaults in referenced component | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| CHATBOT_HEALTH_URL | Component-specific option; review required status and default in referenced source | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| CHATBOT_IDENTITY_MODE | Component-specific option; review required status and default in referenced source | configuration | [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js) |
| CHATBOT_JWT_AUDIENCE | Component-specific option; review required status and default in referenced source | configuration | [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js) |
| CHATBOT_JWT_ISSUER | Component-specific option; review required status and default in referenced source | configuration | [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js) |
| CHATBOT_SERVICE_KEY | Required secret for relevant provider; at least 32 characters | private | [backend/src/lib/providerAuth.js](../../backend/src/lib/providerAuth.js) |
| CHATBOT_SIGNING_KEY_FILE | Canonical identity signing key file path | private | [backend/src/lectureTools/index.js](../../backend/src/lectureTools/index.js) |
| DATABASE_URL | Main PostgreSQL connection; required for gateway startup | private | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| DB_LOG_QUERIES | Component-specific option; review required status and default in referenced source | configuration | [backend/src/db/index.js](../../backend/src/db/index.js) |
| DB_QUERY_RETRIES | Component-specific option; review required status and default in referenced source | configuration | [backend/src/db/index.js](../../backend/src/db/index.js) |
| DB_SSL | TLS enablement; false only where intentionally configured | configuration | [backend/src/config.js](../../backend/src/config.js) |
| DB_SSL_CA | Private database CA trust | private | [backend/src/db/index.js](../../backend/src/db/index.js) |
| DEMO_ADMIN_PASSWORD | Component-specific option; review required status and default in referenced source | private | [backend/scripts/seed.js](../../backend/scripts/seed.js) |
| EDUPREDICT_API_URL | Optional endpoint override; defaults in referenced component | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| EDUPREDICT_HEALTH_URL | Component-specific option; review required status and default in referenced source | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| EDUPREDICT_SERVICE_KEY | Required secret for relevant provider; at least 32 characters | private | [backend/src/lib/providerAuth.js](../../backend/src/lib/providerAuth.js) |
| ELEVENLABS_API_KEY | Component-specific option; review required status and default in referenced source | private | [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js) |
| ELEVENLABS_AR_VOICE_ID | Component-specific option; review required status and default in referenced source | configuration | [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js) |
| ELEVENLABS_EN_VOICE_ID | Component-specific option; review required status and default in referenced source | configuration | [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js) |
| FRONTEND_URL | Canonical frontend origin | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| FRONTEND_URLS | Additional exact trusted origins | configuration | [backend/src/lib/corsOrigins.js](../../backend/src/lib/corsOrigins.js) |
| GOOGLE_ALLOWED_DOMAINS | Optional Google identity policy; paired client ID/secret required when enabled | configuration | [backend/src/lib/googleOAuth.js](../../backend/src/lib/googleOAuth.js) |
| GOOGLE_CLIENT_ID | Google OAuth client identity | configuration | [backend/src/config.js](../../backend/src/config.js) |
| GOOGLE_CLIENT_SECRET | Google OAuth client credential | private | [backend/src/config.js](../../backend/src/config.js) |
| GOOGLE_SIGNUP_ENABLED | Optional public Google learner signup gate | configuration | [backend/src/config.js](../../backend/src/config.js) |
| GROQ_API_KEY | Optional Groq model credential | private | [backend/src/academicAssistant/index.js](../../backend/src/academicAssistant/index.js) |
| JWT_SECRET | Legacy-session cutover verification only; no current bearer API authentication | private | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| KEEP_ALIVE_TIMEOUT_MS | Component-specific option; review required status and default in referenced source | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| LEARNERS_DAILY_AI_REQUESTS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js) |
| LEARNERS_DAILY_LECTURES | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js) |
| LEARNERS_DAILY_ORAL_EXAMS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js) |
| LEARNERS_DAILY_UPLOADS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js) |
| LEARNER_DAILY_AI_REQUESTS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js) |
| LEARNER_DAILY_LECTURES | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js) |
| LEARNER_DAILY_ORAL_EXAMS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js) |
| LEARNER_DAILY_UPLOADS | Optional daily public learner limit; defaults and per-account/shared scope in limits.js | configuration | [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js) |
| LEARNING_BACKUP_KEY | Component-specific option; review required status and default in referenced source | private | [backend/scripts/backupLearning.js](../../backend/scripts/backupLearning.js) |
| LEARNING_DATABASE_URL | Separate optional learning PostgreSQL connection | private | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LEARNING_DB_SSL | Component-specific option; review required status and default in referenced source | configuration | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LEARNING_DB_SSL_CA | Component-specific option; review required status and default in referenced source | private | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LECTURESCRIBE_API_URL | Optional endpoint override; defaults in referenced component | configuration | [backend/src/lib/lectureScribe.js](../../backend/src/lib/lectureScribe.js) |
| LECTURESCRIBE_CALLBACK_URL | Component-specific option; review required status and default in referenced source | configuration | [backend/src/lectureLibrary/index.js](../../backend/src/lectureLibrary/index.js) |
| LECTURESCRIBE_GATEWAY_KEY | Provider/callback gateway credential | private | [backend/src/config.js](../../backend/src/config.js) |
| LECTURESCRIBE_HEALTH_URL | Component-specific option; review required status and default in referenced source | configuration | [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js) |
| LECTURE_STUDY_EMBEDDINGS | Enable normalized multilingual E5 embeddings | configuration | [services/lecture-study/engine.py](../../services/lecture-study/engine.py) |
| LECTURE_STUDY_ENABLED | Optional queued learning feature | configuration | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LECTURE_STUDY_GPU_LAYERS | Component-specific option; review required status and default in referenced source | configuration | [services/lecture-study/engine.py](../../services/lecture-study/engine.py) |
| LECTURE_STUDY_MAX_DB_MB | Component-specific option; review required status and default in referenced source | configuration | [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js) |
| LECTURE_STUDY_MODEL | Ollama model identifier | configuration | [services/lecture-study/engine.py](../../services/lecture-study/engine.py) |
| LECTURE_STUDY_OLLAMA_URL | Local generation endpoint | configuration | [services/lecture-study/engine.py](../../services/lecture-study/engine.py) |
| LECTURE_STUDY_PYTHON | Worker Python executable | configuration | [backend/scripts/lectureStudyWorker.js](../../backend/scripts/lectureStudyWorker.js) |
| LECTURE_SYNC_BUDGET_MS | Component-specific option; review required status and default in referenced source | configuration | [backend/scripts/syncLectureJobs.js](../../backend/scripts/syncLectureJobs.js) |
| MAIL_FROM | Sender address; required with SMTP_HOST | configuration | [backend/src/config.js](../../backend/src/config.js) |
| NODE_ENV | Runtime security and development behavior | configuration | [backend/scripts/seed.js](../../backend/scripts/seed.js) |
| ORAL_EXAM_API_BASE_URL | Optional validated oral model endpoint | configuration | [backend/src/oralExam/modelProvider.js](../../backend/src/oralExam/modelProvider.js) |
| ORAL_EXAM_API_KEY | Oral language provider credential | private | [backend/src/oralExam/config.js](../../backend/src/oralExam/config.js) |
| ORAL_EXAM_APP_TITLE | Component-specific option; review required status and default in referenced source | configuration | [backend/src/oralExam/modelProvider.js](../../backend/src/oralExam/modelProvider.js) |
| ORAL_EXAM_APP_URL | Component-specific option; review required status and default in referenced source | configuration | [backend/src/oralExam/modelProvider.js](../../backend/src/oralExam/modelProvider.js) |
| ORAL_EXAM_CORE_CONCEPTS | Component-specific option; review required status and default in referenced source | configuration | [backend/src/oralExam/grading.js](../../backend/src/oralExam/grading.js) |
| ORAL_EXAM_DIAGNOSTICS | Component-specific option; review required status and default in referenced source | configuration | [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js) |
| ORAL_EXAM_ENABLED | Oral practice feature gate | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_LEGACY_CLAIM | Component-specific option; review required status and default in referenced source | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_PORT | Component-specific option; review required status and default in referenced source | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_REPORTS | Component-specific option; review required status and default in referenced source | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_FIXTURE_SLOW_ANSWERS | Component-specific option; review required status and default in referenced source | configuration | [backend/scripts/verifyOralExam.js](../../backend/scripts/verifyOralExam.js) |
| ORAL_EXAM_MODEL | Optional oral model identifier | configuration | [backend/src/oralExam/modelProvider.js](../../backend/src/oralExam/modelProvider.js) |
| ORAL_EXAM_PREPARE_FIRST | Component-specific option; review required status and default in referenced source | configuration | [backend/src/oralExam/opening.js](../../backend/src/oralExam/opening.js) |
| ORAL_EXAM_PROVIDER_SORT | Component-specific option; review required status and default in referenced source | configuration | [backend/src/oralExam/modelProvider.js](../../backend/src/oralExam/modelProvider.js) |
| PIN_SIGNUP_ENABLED | Optional student-ID signup gate; requires available mail delivery | configuration | [backend/src/config.js](../../backend/src/config.js) |
| PORT | Gateway listen port | configuration | [backend/src/index.js](../../backend/src/index.js) |
| PREDICTION_SEED_TIMEOUT_MS | Component-specific option; review required status and default in referenced source | configuration | [backend/src/config.js](../../backend/src/config.js) |
| QUESTION_GENERATOR_API_URL | Optional endpoint override; defaults in referenced component | configuration | [backend/src/lectureTools/index.js](../../backend/src/lectureTools/index.js) |
| QUESTION_GENERATOR_SERVICE_KEY | Required secret for relevant provider; at least 32 characters | private | [backend/src/lib/providerAuth.js](../../backend/src/lib/providerAuth.js) |
| RENDER | Component-specific option; review required status and default in referenced source | configuration | [backend/src/app.js](../../backend/src/app.js) |
| RENDER_GIT_COMMIT | Component-specific option; review required status and default in referenced source | configuration | [backend/src/app.js](../../backend/src/app.js) |
| SESSION_COOKIE_SECURE | Secure cookie selection; must not disable in production | configuration | [backend/src/config.js](../../backend/src/config.js) |
| SMTP_HOST | SMTP server; required with MAIL_FROM for production mail | configuration | [backend/src/config.js](../../backend/src/config.js) |
| SMTP_PASS | Private SMTP credential | private | [backend/src/lib/mailer.js](../../backend/src/lib/mailer.js) |
| SMTP_PORT | SMTP port, default 587 | configuration | [backend/src/config.js](../../backend/src/config.js) |
| SMTP_SECURE | SMTP TLS transport mode, explicit true/false | configuration | [backend/src/config.js](../../backend/src/config.js) |
| SMTP_USER | Optional SMTP authentication user | configuration | [backend/src/lib/mailer.js](../../backend/src/lib/mailer.js) |
| TRUST_PROXY | Explicit proxy hop count from 0 to 3 | configuration | [backend/src/app.js](../../backend/src/app.js) |
| VERCEL | Component-specific option; review required status and default in referenced source | configuration | [backend/src/app.js](../../backend/src/app.js) |
| VERCEL_GIT_COMMIT_SHA | Component-specific option; review required status and default in referenced source | configuration | [backend/src/app.js](../../backend/src/app.js) |
| VITE_API_DIAGNOSTICS | Component-specific option; review required status and default in referenced source | configuration | [frontend/src/services/apiDiagnostics.js](../../frontend/src/services/apiDiagnostics.js) |
| VITE_API_URL | Frontend build-time base, normally /api | configuration | [frontend/src/services/api.js](../../frontend/src/services/api.js) |
| VITE_LECTURE_TOOLS_API_URL | Optional endpoint override; defaults in referenced component | configuration | [frontend/src/services/lectureTools.js](../../frontend/src/services/lectureTools.js) |
| VITE_ORAL_EXAM_API_URL | Optional endpoint override; defaults in referenced component | configuration | [frontend/src/services/lectureTools.js](../../frontend/src/services/lectureTools.js) |
| VITE_ORAL_EXAM_DIAGNOSTICS | Component-specific option; review required status and default in referenced source | configuration | [frontend/src/services/oralExamDiagnostics.js](../../frontend/src/services/oralExamDiagnostics.js) |
| VITE_SERVICE_WARMUP_ENABLED | Component-specific option; review required status and default in referenced source | configuration | [frontend/src/services/warmup.js](../../frontend/src/services/warmup.js) |

[Documentation index](../README.md)
