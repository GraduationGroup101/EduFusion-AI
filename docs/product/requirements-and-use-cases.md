# Requirements and use cases

The team defined the following functional requirements from the project objectives and verified each against the implementation and its tests.

## Terms

- **EduFusion services** are the components the team builds: the gateway, EduPredict, LectureScribe, the Quiz Generator and the university chatbot. Each service other than the gateway has its own repository and deployment.
- **Third-party APIs** are external services that EduFusion calls: Google OAuth, YouTube, ElevenLabs, Groq, OpenRouter, other hosted language-model APIs and email delivery.

## Functional requirements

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

## Non-functional requirements

| ID | Non-functional requirement | How the system meets it |
| --- | --- | --- |
| NFR-001 | Enforce account and owner boundaries on the server | Every module checks ownership on the server; negative-access tests cover each module |
| NFR-002 | Bound request sizes and waits | JSON bodies are limited to 128 KiB; each module sets its own upload limit and service time budget |
| NFR-003 | Keep state across browser reconnects | Sessions, scenarios, lecture jobs and Oral Exam state are stored in PostgreSQL; deployment durability depends on database backups |
| NFR-004 | Offer English and Arabic interfaces | Translation dictionaries with right-to-left direction handling; the visual study notes section labels are English only at this baseline |
| NFR-005 | Preserve academic records during simulations | Scenarios are stored as separate JSON with revision and evidence conflict checks |
| NFR-006 | Release only reviewed code | Deployment requires a successful push CI run for the exact commit and an immutable image check |
| NFR-007 | Keep the documentation reproducible | A pinned baseline commit, generated inventories and a reproducible export script |

## Use cases

### UC-01 Student sign-in

- **Actor:** University-enrolled student.
- **Trigger:** The student opens /login.
- **Main flow:** The student enters a student identifier and PIN. The server validates the credentials, checks that the account is active and creates a session. The workspace requests /auth/me before it shows protected content.
- **Exceptions:** Invalid credentials return 401. A database or account-service failure shows a separate unavailable state. If the session lookup times out, the workspace keeps the restored session and does not sign the student out.

### UC-02 Google registration

- **Actor:** Independent learner.
- **Trigger:** The learner selects Google signup while it is enabled.
- **Main flow:** The server verifies the Google identity and holds a pending profile. It then creates the learner account, the learner profile and the Google identity in one transaction. The account has no academic enrollment.
- **Exceptions:** A student whose Google account is already linked signs in through that identity. Optional student registration is a separate flow: the student proves email ownership with a six-digit code, and a restricted database function then creates the student and enrollment.

### UC-03 What-if plan

- **Actor:** University-enrolled student.
- **Trigger:** The student opens EduPredict for one of their enrollments.
- **Main flow:** The student inspects the actual evidence, saves simulated changes and requests a hypothetical prediction. The gateway verifies ownership and evidence freshness and calls the EduPredict scenario endpoint. It stores the result only if the scenario revision and the academic evidence are still current. The student can adopt the plan as a personal plan or delete the scenario.
- **Exceptions:** Stale or invalid evidence is rejected. The endpoint for applying a scenario to actual records returns 403, so a scenario never changes academic records.

### UC-04 Lecture practice

- **Actor:** Student or independent learner.
- **Trigger:** The user submits a YouTube lecture on the LectureScribe page.
- **Main flow:** The page polls the saved job and opens the stored transcript. The user then studies the lecture with lecture chat, quizzes or Oral Exam. Reusing a lecture that another account already processed still creates or checks this account's own access record.
- **Exceptions:** Removing a study membership removes the user's access and personal study items. The record that the source was saved remains.

### UC-05 Administrator clock operation

- **Actor:** Administrator.
- **Trigger:** The administrator advances or resets the academic clock.
- **Main flow:** The administrator inspects the risk lists and the current clocks. The page sends an idempotency key with each clock change. The gateway commits the change and refreshes predictions.
- **Exceptions:** If the prediction refresh fails after the clock update succeeds, the clock change stays committed and the response carries warnings. Repeating a request with the same key does not advance the clock twice.

### UC-06 Oral Exam recovery

- **Actor:** Student or independent learner.
- **Trigger:** The connection drops during a started Oral Exam.
- **Main flow:** The browser reconnects with the session identifier and, when it has one, its connection capability and a higher attempt number. The newest connection takes over the session, and the server rejects writes from the old connection. The exam continues with the original deadline and the stored progression; it does not restart the ten minutes.
- **Exceptions:** A report retry is available only after the exam has ended.

### UC-07 Visual study notes

- **Actor:** Student or independent learner.
- **Trigger:** The user pastes a YouTube lecture link in the Visual study notes section of the LectureScribe page.
- **Main flow:** The user chooses the lecture language (Detect automatically, Arabic or English) and selects Make visual notes. The list shows the stage each lecture has reached: downloading the video, writing out what the lecturer says, finding the slides, matching the speech to the slides, planning the explanation, explaining each slide, saving the notes and printing the PDF. While work is in progress, the list refreshes every six seconds. When the status is Ready, Open notes opens the notes reader in a new tab, and the user can download the PDF.
- **Exceptions:** A stopped lecture can be retried with Try again. A lecture can be cancelled while it is queued or awaiting approval; the Cancel button appears only in those states. An invalid link returns 400. A LectureScribe outage shows a temporary-unavailability message. For independent learners, daily budgets apply to creating, retrying and opening notes.

### UC-08 Quiz generation with difficulty

- **Actor:** Student or independent learner.
- **Trigger:** The user opens the Quiz Generator page and chooses a document.
- **Main flow:** The user uploads a PDF, DOCX, TXT or PPTX file of at most 4 MiB and sets the number of multiple-choice, true/false and essay questions. The user moves the Difficulty slider to Easy, Medium or Hard and chooses the question language, then selects the Generate button, which shows the total count (for example, Generate 13 Questions). The gateway validates the request and forwards the file, counts, difficulty and language to the Quiz Generator service. The page shows the generated questions in an interactive practice view. Multiple-choice and true/false answers are checked in the browser, and essay questions show a model answer for comparison.
- **Exceptions:** A missing, empty or unsupported file returns 400, and a file over 4 MiB returns 413. A request with no questions, or with a difficulty or language value outside the allowed lists, returns 400 before any call to the Quiz Generator service. A service failure shows a temporary-unavailability message. If the questions do not parse into practice items, the page shows the generated text. The page sends the selected level; the Quiz Generator service's handling of it is planned work.

Sources: [student routes](../../backend/src/routes/student.js), [authentication routes](../../backend/src/routes/auth.js), [LectureScribe gateway](../../backend/src/routes/lectureScribe.js), [visual notes gateway](../../backend/src/routes/lectureVisual.js), [visual notes section](../../frontend/src/components/lectures/VisualNotesSection.jsx), [Quiz Generator gateway](../../backend/src/routes/questionGenerator.js), [Oral Exam routes](../../backend/src/routes/oralExam.js), [Oral Exam realtime](../../backend/src/oralExam/realtime.js), [administrator routes](../../backend/src/routes/admin.js), [visual notes tests](../../backend/test/lectureVisual.test.js), [platform tests](../../backend/test/platform.test.js), [Quiz Generator page tests](../../frontend/src/test/QuestionGenerator.test.jsx).

[Documentation index](../README.md)
