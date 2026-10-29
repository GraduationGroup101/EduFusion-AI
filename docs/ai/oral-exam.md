# Oral Exam adaptive voice practice and scoring

## Material and preparation

Oral Exam is locally orchestrated practice over a ready owned study lecture, an entitled transcript or pasted normalized text from 100 to 90000 characters with a title. Document extraction runs through a bounded ingestion worker before session creation; the extraction route returns normalized text for review and does not itself persist an exam. Source resolution and private context construction happen server-side.

Feature readiness requires ORAL_EXAM_ENABLED and the configured language-model key, ElevenLabs key and both Arabic and English voice identifiers. The model transport defaults to OpenRouter with openai/gpt-oss-120b and permits a validated base/model override. The default is a configuration fact, not proof of the effective provider or model on a deployment. Other modules also expose a Groq transport; do not confuse it with the oral-exam default.

## Interaction and adaptive control

Starting creates a fixed ten-minute stored deadline. A prepared first question can be generated while instructions are read, before active voice interaction. The socket claims an owner-scoped lease and sends persisted questions, audio and clock updates. ElevenLabs STT uses scribe_v2_realtime with pcm_16000 audio and VAD commit. Speech generation uses eleven_flash_v2_5 and MP3 output. Audio/provider internals remain external.

The examiner classifies answers and conversational controls such as repeat, clarify, dont_know and unclear. Control exchanges remain attached to the current question without being scored as new answers. Allowances and progression prevent unlimited clarification loops. Core, follow-up and bonus questions are tracked separately. A malformed next proposal can be recovered after saving the accepted assessment; reconnect must not re-grade a saved answer simply because its next question failed.

## Grounding and grading

Structured outputs are validated with Zod-derived schemas. New grounded questions select evidence-backed criteria and citation IDs from the server context. Assessment validation checks evidence scope and rebuilds stored assessments; cited identifiers are a provenance check, not a proof that the model's semantic judgment is correct. Grounding versions preserve compatibility with earlier sessions.

The final core report is computed in grading.js. Understanding and accuracy each weigh 35%, completeness 20% and communication 10%. For a concept with follow-ups, the initial assessment contributes 60% and the mean follow-up assessment 40%; otherwise the initial assessment stands alone. Concept scores are averaged. Valid answered turns only contribute, and incomplete coverage and unassessed answers are reported explicitly. Required concepts default to five, bounded from one to eight by configuration.

An optional bonus uses the best completed bonus assessment only, requires all core concepts completed and is capped at five points; the final score is capped at 100. A model-generated narrative does not replace the deterministic aggregate. Core results and narrative evaluation have separate states so provider failure can leave useful saved evidence and retryable feedback.

## Data and limits

Sessions store source metadata, private material context, language, status, timestamps, leases, interruptions and evaluations; turns store questions, transcripts, assessments, exchanges and rubric references. Upload bytes are not stored by the extraction endpoint. The code does not establish a provider-side deletion or zero-retention guarantee for submitted text or audio.

The realtime protocol has bounded frames, traffic, reconnect fencing and heartbeat checks described in the separate WebSocket reference. The sweep depends on a running enabled process. TTS failure can fall back to displayed question text while STT remains available. A provider quota is shared across accounts; changing accounts does not increase the provider allocation.

## Evidence and educational limits

Tests cover material extraction, deterministic grading, grounding validation, conversation controls, leases, resume, model failures, quota handling and voice contracts with fakes. Historical browser/mobile reports provide dated observations only. No controlled human-grader agreement, speech recognition error study, accent fairness evaluation, construct validity or student learning gain result is established. Scores are practice feedback and should not be treated as validated academic marks.

Evidence: [backend/src/oralExam/material.js](../../backend/src/oralExam/material.js), [backend/src/oralExam/ingest/index.js](../../backend/src/oralExam/ingest/index.js), [backend/src/oralExam/examiner.js](../../backend/src/oralExam/examiner.js), [backend/src/oralExam/modelProvider.js](../../backend/src/oralExam/modelProvider.js), [backend/src/oralExam/grounding.js](../../backend/src/oralExam/grounding.js), [backend/src/oralExam/grading.js](../../backend/src/oralExam/grading.js), [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js), [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js), [backend/test/oralExamGrading.test.js](../../backend/test/oralExamGrading.test.js).

[Documentation index](../README.md)
