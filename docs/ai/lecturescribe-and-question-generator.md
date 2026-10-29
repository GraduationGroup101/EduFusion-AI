# LectureScribe and document question generation

## LectureScribe purpose and pipeline

LectureScribe converts a single supported YouTube video into raw and optionally cleaned text. The gateway accepts HTTPS URLs only from an allowlist of YouTube hosts, extracts one video identifier and submits a canonical watch URL. Language is auto, ar or en; clean is boolean. Playlists and arbitrary host fetching are outside the accepted contract.

The gateway first seeks compatible durable text by video, requested language, processing mode and known format provenance. It can attach a new owner entitlement to reused content or join an in-flight job. Compatibility prevents a historical translated/unknown-format result from being presented as a fresh native-language transcription. A reused job is still scoped to the caller's saved entitlement.

New work is sent to the external provider with a gateway credential and callback URL when configured. The browser polls gateway saved-job routes. A signed timestamp/job/status callback triggers synchronous persistence of completed text, and syncLectureJobs.js offers a separate recovery path for unwatched jobs. A failed transcript fetch must not be acknowledged as a durably stored completion. Provider job eviction does not remove text already stored by EduFusion.

## LectureScribe outputs ownership and limits

Saved jobs expose status, progress, mode, title, language and available transcript kinds. Transcript reads return text/plain. Non-admin access requires an entitlement; admins can inspect the saved library. Ownership is not inferred from the provider's former global job listing. The external transcription and cleaning implementations, their current speech models and accuracy are not verified from this checkout.

Risks include incorrect transcript words, speaker ambiguity, translated historical material, unavailable videos, provider loss before persistence, permission to process supplied content and provider retention. No word-error rate or multilingual accuracy conclusion is established. Gateway library/reliability tests verify canonicalization, compatible reuse, owned access, callbacks and persistence through mocked provider states.

## Question Generator purpose and pipeline

Document question generation accepts a nonempty PDF, DOCX, TXT or PPTX file, at most 4 MiB, through a multipart request. num_mcq, num_tf and num_essay are integers from zero to ten with a positive combined count. The gateway validates the container request and forwards it to the configured quiz service with server-side provider authentication. The request budget is 170 seconds.

The gateway validates optional difficulty easy/medium/hard and output language auto/ar/en, forwards them and adds a parsed quiz on a successful supported response. The practice UI scores objective items locally and displays essay model answers; unsupported text formatting falls back to the original question text. The gateway relays the remaining provider JSON. A fully versioned provider response schema and provider-side extraction/model internals are not established by this source. Document-based generation must not be described as local model training. Its visible UI supports selecting counts and reviewing generated results; output usability does not prove factual or pedagogical validity.

## Saved transcript tools are a distinct path

lectureTools/index.js provides grounded chat and practice questions over stored transcript text. Canonical mode calls configured chatbot and quiz services. Its alternate provider path uses Groq-compatible model transport. The context budget is 60000 characters; long transcript selections use lexical relevance rather than claiming full-document context. Per-owner quizzes are stored separately. These tools differ from the queued local Lecture Study engine documented next.

Generated questions can contain wrong answers, weak distractors or unsupported premises. Counts, parsing and citation validation are functional checks, not human-reviewed academic quality. Source material must be treated as untrusted data. Provider-mocked tests and historical real-provider screenshots must be reported with their own dates and scope.

Evidence: [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js), [backend/src/lectureLibrary/index.js](../../backend/src/lectureLibrary/index.js), [backend/scripts/syncLectureJobs.js](../../backend/scripts/syncLectureJobs.js), [backend/src/routes/questionGenerator.js](../../backend/src/routes/questionGenerator.js), [backend/src/lectureTools/index.js](../../backend/src/lectureTools/index.js), [backend/test/lectureLibrary.test.js](../../backend/test/lectureLibrary.test.js), [backend/test/lectureReliability.test.js](../../backend/test/lectureReliability.test.js), [frontend/src/pages/Placeholders.jsx](../../frontend/src/pages/Placeholders.jsx).

[Documentation index](../README.md)
