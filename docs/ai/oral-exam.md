# Oral Exam: adaptive voice practice and scoring

## Material and preparation

Oral Exam is a timed voice conversation in which an AI examiner asks questions about a lecture and adapts its follow-up questions to the student's answers. The gateway orchestrates the whole session. A student can practice on a ready Lecture Study lecture that they own, a saved transcript they have access to, or pasted text of 100 to 90,000 characters with a title.

Uploaded documents pass through a bounded extraction worker before a session starts. The extraction route returns normalized text for the student to review and does not create an exam by itself. The server resolves the source and builds the private examiner context.

The feature needs ORAL_EXAM_ENABLED, a language-model API key, an ElevenLabs API key and both an Arabic and an English voice identifier. By default, the model transport uses the OpenRouter API with openai/gpt-oss-120b. Operators can set a validated base URL and model instead. The Groq transport used by other modules is separate from this default.

## Interaction and adaptive control

Starting an exam stores a fixed ten-minute deadline. The first question can be prepared while the student reads the instructions. The WebSocket connection claims a session lease, an exclusive, time-limited claim on the session, so only one connection drives an exam at a time. It sends the saved questions, audio and clock updates. ElevenLabs speech-to-text (STT) uses scribe_v2_realtime with pcm_16000 audio and commits each answer on voice activity detection (VAD). ElevenLabs text-to-speech (TTS) uses eleven_flash_v2_5 with MP3 output.

The examiner classifies each response as an answer or a conversational control: repeat, clarify, dont_know or unclear. Control exchanges stay attached to the current question and are not scored. Allowances limit how often a student can ask for clarification on one question. The examiner tracks core, follow-up and bonus questions separately. If the model proposes a malformed next question, the session recovers after saving the accepted assessment. A reconnect does not re-grade a saved answer when only its next question failed.

## Grounding and grading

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

## Data and runtime behavior

Sessions store source metadata, the private material context, language, status, timestamps, leases, interruptions and evaluations. Turns store questions, transcripts, assessments, exchanges and rubric references. The extraction endpoint does not store uploaded file bytes. Submitted text is processed by the configured language-model API and audio by ElevenLabs, under those third-party services' own retention terms.

The realtime protocol bounds frame size and traffic, fences stale reconnects and checks heartbeats; the [WebSocket reference](../api/websocket-reference.md) describes it. While the feature is enabled, a background sweep expires sessions past their deadline and retries pending final reports. If TTS fails, the question appears as text and STT keeps working. The language-model API quota is shared by all accounts, so switching accounts does not increase it.

## Evaluation

Tests cover material extraction, deterministic grading, grounding validation, conversation controls, leases, resume, model failures, quota handling and voice contracts with test doubles. Dated live sessions are reported in the [testing chapter](../testing/testing-and-validation.md). Agreement with human graders and speech recognition accuracy across accents have not yet been studied. Oral Exam scores are practice feedback, not academic marks.

Sources: [material](../../backend/src/oralExam/material.js), [ingestion](../../backend/src/oralExam/ingest/index.js), [examiner](../../backend/src/oralExam/examiner.js), [model transport](../../backend/src/oralExam/modelProvider.js), [grounding](../../backend/src/oralExam/grounding.js), [grading](../../backend/src/oralExam/grading.js), [voice](../../backend/src/oralExam/voice.js), [realtime](../../backend/src/oralExam/realtime.js), [grading tests](../../backend/test/oralExamGrading.test.js).

[Documentation index](../README.md)
