# Configuration variable reference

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

Sources: [backend/.env.example](../../backend/.env.example), [backend/src/config.js](../../backend/src/config.js), [backend/src/app.js](../../backend/src/app.js), [backend/src/db/index.js](../../backend/src/db/index.js), [backend/src/lib/session.js](../../backend/src/lib/session.js), [backend/src/lib/providerAuth.js](../../backend/src/lib/providerAuth.js), [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js), [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js), [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js), [backend/src/oralExam/modelProvider.js](../../backend/src/oralExam/modelProvider.js), [backend/scripts/renderKeepAlive.js](../../backend/scripts/renderKeepAlive.js), [services/lecture-study/engine.py](../../services/lecture-study/engine.py), [frontend/src/services/api.js](../../frontend/src/services/api.js).

[Documentation index](../README.md)
