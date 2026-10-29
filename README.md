# EduFusion AI

EduFusion AI integrates academic risk views, university and academic assistance, lecture transcription and study, document question generation and timed oral practice, visual study notes and interactive quizzes in an authenticated React workspace.

The Express gateway uses revocable server-side cookie sessions and owns access checks, durable state and local learning/oral orchestration. External services supply predictive inference, university chatbot functions, transcription and independent quiz generation. The optional Lecture Study worker includes a local Python retrieval and generation engine.

## Documentation

- [Documentation index](docs/README.md)
- [Complete official project documentation](docs/official/EDUFUSION_PROJECT_DOCUMENTATION.md)
- [Architecture and technology](docs/architecture/overview.md)
- [Database domains and full schema](docs/database/overview.md)
- [HTTP API and OpenAPI](docs/api/overview.md)
- [Developer onboarding](docs/guides/developer-onboarding.md)
- [Student guide](docs/guides/student-and-learner-guide.md) and [Arabic guide](docs/guides/user-guide-ar.md)
- [Operations and recovery](docs/operations/deployment-and-runbooks.md)
- [Audit and verification record](docs/audit/DOCUMENTATION_VALIDATION_REPORT.md)

The documentation baseline is 14d0063ec6696f6f83d692abda06131ffc3abf28, prepared on 29 October 2026. Dated review and staging reports remain historical evidence; they do not establish current provider or deployment health.

## Local development

Use Node 22.13+ within the root supported ranges, or Node 24+, and install from the committed lockfiles:

~~~sh
npm run install:all
~~~

Copy backend/.env.example to a private backend/.env and configure an authorized development PostgreSQL instance. Use DB_SSL=false only for a deliberately unencrypted local connection; remote database TLS verifies certificates by default. Keep frontend and /api on one origin: Vite proxies /api on localhost:3000 to the backend on localhost:5000, including WebSocket upgrades.

After confirming the database is disposable or authorized for development:

~~~sh
npm run migrate --prefix backend
npm run dev:backend
npm run dev:frontend
~~~

The last two commands run in separate terminals. Optional demo seeding requires a locally chosen DEMO_ADMIN_PASSWORD; no default password is committed. Google, external AI, Oral Exam and the separate Lecture Study database/worker each require their documented optional configuration. Do not use production credentials for local tests.

## Safe checks

~~~sh
npm run check
python -m unittest discover -s services/lecture-study -p "test_*.py"
python -m unittest discover -s deploy/staging-cicd -p "test_*.py"
~~~

The JavaScript integration tests use isolated PGlite databases and provider mocks. These checks do not prove real provider availability or educational answer correctness. Live verification, migrations, cleanup, backups and deployment operations require their own authorized environment.

## Accounts and data boundaries

Students access their own enrollments and actual predictions. What-if scenarios remain separate from academic records. Administrators manage risk views, clocks and shared knowledge. Advisors can authenticate but have no dedicated advisor dashboard in this baseline. Google signup creates a public learner without academic records. Optional student-ID signup verifies email before creating a student/enrollment. Learners can use learning tools within configured budgets, while EduPredict academic access remains student/admin only.

Saved lecture entitlements govern shared transcript access. Lecture Study uses a separately configured database; its enrollment references are logical. Oral Exam uses cookie-authenticated WebSockets with durable lease fencing and a continuing ten-minute deadline.

## Document exports

The complete editable DOCX and matching PDF are local artifacts under output/documentation using the requested EduFusion_AI_Complete_Project_Documentation filenames. They are generated from the full official Markdown, excluded from Git and provided separately from the documentation pull request. See the [maintenance guide](docs/contributing/documentation-maintenance.md) for rebuilding and verification.
