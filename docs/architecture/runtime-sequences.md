# Runtime interaction sequences

The diagrams in this chapter show the main runtime interactions between the browser, the gateway, the databases and the EduFusion services.

## Google sign-in and registration

A linked Google identity signs in directly. An unlinked Google account can sign up only when registration is enabled, and signup creates an independent learner profile. Google login never matches an email address to an existing student. Student-ID signup verifies the email address separately.

![Google sign-in and registration](../diagrams/seq-google.svg)

## Student sign-in

Invalid credentials return 401. When account storage is unavailable, the gateway returns a separate service error.

![Student sign-in](../diagrams/seq-student-login.svg)

## Actual academic prediction

A POST refresh bypasses the gateway cache but still requests read-only inference from EduPredict. The gateway resolves the enrollment from the signed-in account, so the browser never chooses whose record is read.

![Actual academic prediction](../diagrams/seq-actual.svg)

## Hypothetical scenario evaluation

Evaluation stops when the saved evidence is stale or invalid. Simulated values never change the academic source records.

![Hypothetical scenario evaluation](../diagrams/seq-scenario.svg)

## Lecture transcription and persistence

LectureScribe sends its completion callback asynchronously after submission. The gateway acknowledges the callback only after it has saved the transcript.

![Lecture transcription and persistence](../diagrams/seq-transcript.svg)

## Visual study notes

The student submits one YouTube lecture link and a lecture language (auto, ar or en). The gateway checks the session, accepts only an HTTPS link to a single YouTube video and applies the learner lecture budget. It then forwards a standard watch URL to LectureScribe with an opaque digest of the account, so each student sees only their own lectures.

While a lecture is in progress, the page polls the student's requests every six seconds. Open notes asks LectureScribe to assemble a notes job, waits until the job completes and loads the reader in a new tab. The gateway serves the reader on the EduFusion origin and rewrites its file links to `/api/lecture-scribe/visual`. It relays only allowlisted files: note JSON up to 16 MiB, images and reader files up to 8 MiB, and PDFs up to 48 MiB within 170 seconds.

![Visual study notes](../diagrams/seq-visual-notes.svg)

## Lecture Study queue and retrieval

The Node worker exchanges JSON Lines (JSONL) messages with the Python engine, which calls the configured model. The gateway validates the enrollment in the main database before it links a lecture to a course. No foreign key crosses the two databases.

![Lecture Study queue and retrieval](../diagrams/seq-study.svg)

## Chatbot question routing

The academic assistant inside the gateway answers questions about the student's own records. Other questions go to the EduFusion chatbot service, which stores the general conversation history. Academic and private history stays in the gateway and is not included in general chatbot requests.

![Chatbot question routing](../diagrams/seq-chatbot.svg)

## Quiz Generator question generation

The browser sends the document, the question counts, the difficulty and, unless the student keeps Same as file, the question language. The gateway checks the session, the file type (PDF, DOCX, TXT or PPTX) and the 4 MiB limit. It accepts 0 to 10 questions per type, with at least one in total. It accepts only the exact values easy, medium and hard for difficulty, and auto, ar and en for language. Any other value returns 400 before any call to the Quiz Generator service.

Generation is synchronous under a 170-second gateway budget. The gateway parses the returned questions into a practice quiz, or sets the quiz to null when the text does not match the expected format.

![Quiz Generator question generation](../diagrams/seq-quiz.svg)

## Oral Exam voice session and evaluation

The gateway holds a session lease, a database record that lets only one connection drive an exam at a time. Third-party speech and model calls never hold this lease. A reconnect keeps the original deadline and every saved assessment.

![Oral Exam voice session and evaluation](../diagrams/seq-oral.svg)

## Guarded staging release

The release controller deploys only an image built from a commit whose continuous integration (CI) run passed. It verifies the new runtime and restores the verified previous image when a release fails.

![Guarded staging release](../diagrams/seq-release.svg)

Sources: [Google sign-in routes](../../backend/src/routes/authGoogle.js), [student sign-in routes](../../backend/src/routes/auth.js), [prediction and scenario routes](../../backend/src/routes/student.js), [LectureScribe routes](../../backend/src/routes/lectureScribe.js), [visual study notes routes](../../backend/src/routes/lectureVisual.js), [visual study notes section](../../frontend/src/components/lectures/VisualNotesSection.jsx), [Lecture Study worker](../../backend/scripts/lectureStudyWorker.js), [chatbot routes](../../backend/src/routes/chatbot.js), [Quiz Generator routes](../../backend/src/routes/questionGenerator.js), [Oral Exam realtime session](../../backend/src/oralExam/realtime.js), [release controller](../../deploy/staging-cicd/guarded_release.py).

[Documentation index](../README.md)
