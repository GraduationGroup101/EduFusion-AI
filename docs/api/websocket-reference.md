# Oral Exam WebSocket protocol

## Establishment and identity

The upgrade URL is exactly /api/oral-exam/realtime. It accepts the session cookie that the browser sends; no query token is used. The upgrade checks the feature configuration, the Origin against the configured origins or the same Host, the exact URL and a 100-client limit. The server then requires a JSON hello within ten seconds. It authenticates the cookie and resolves ownership of the named active exam. A successful HTTP upgrade alone does not establish an authenticated oral session.

Client hello fields are type='hello', a sessionId UUID and an optional connectionKey UUID with a connectionAttempt integer from 1 to 2,147,483,647. A client that supplies a connectionKey must also supply its increasing attempt counter. Each connection holds a connection lease: a short-lived database claim that records which socket owns the exam. An atomic claim rotates the lease token. The server closes a previous local socket with 4001, and the database token fences out writes from older processes. A busy claim can close with 4429. Reconnection preserves expires_at, the current question, the stored answer and the assessment.

## Message contract

| Direction | Type or frame | Essential fields and meaning |
| --- | --- | --- |
| Client to server | hello JSON | sessionId, optional connectionKey/connectionAttempt |
| Client to server | Binary audio | Signed 16-bit PCM at 16 kHz; even byte count; at most 6,400 bytes accepted per frame while listening |
| Client to server | played JSON | sequence acknowledges playback of the current question; closing playback also accepts played |
| Client to server | playback_failed JSON | sequence; the client falls back to the readable question and the microphone |
| Client to server | end JSON | Requests completion with the student_ended reason |
| Server to client | welcome JSON | session and connectionId after the claim |
| Server to client | state JSON | state such as thinking, speaking, listening, connecting_audio, closing, ended or error |
| Server to client | question JSON | question, sequence, kind, remark, transition |
| Server to client | audio JSON | Base64-encoded MP3; sequence or kind='closing' |
| Server to client | clock JSON | expires_at and server_now, sent with each lease heartbeat |
| Server to client | audio_unavailable JSON | sequence; the persisted text remains the question |
| Server to client | error JSON | message, retryable and retry_after_ms where supplied |
| Server to client | closing JSON | text before the final closure |
| Server to client | ended JSON | Final public session view |

The server maxPayload is 12,000 bytes, and compressed messages are disabled. Incoming traffic above 100,000 bytes per second closes the socket with 4508. A send buffer above 3 MiB closes it with 4503. Ping and lease renewal run every five seconds. A socket with no pong for more than thirty seconds is terminated. These values are configured limits, not measured latency.

## Lifecycle and close semantics

The exam deadline is fixed at ten minutes after the start. Playback may wait up to sixty seconds before the client falls back to text. Voice transcription uses the third-party ElevenLabs realtime speech-to-text (STT) API and forwards the final text to the examiner; interim text is never stored. When text-to-speech (TTS) fails, the question appears as text while microphone transcription continues. A recoverable speech or model service error preserves progress. A persistent generation error can keep the socket connected in an explicit failed state, so the client does not enter a futile reconnection loop.

Normal completion closes with 1000. The other server close codes are 4001 resumed connection, 4400 repeated handshake, 4403 unavailable session or authentication failure, 4408 initial timeout, 4409 conflicting ownership, 4429 busy lease, 4500 connection or service failure, 4503 slow client and 4508 excessive audio rate. Code 4401 belongs to a conditional authentication-expiry timer. The default cookie identity resolver returns no expiry timestamp, so this timer does not start. The socket authenticates the cookie once, at hello; logging out does not immediately close an open oral socket.

A five-second process sweep expires disconnected sessions and retries pending evaluations while the feature is enabled. Reconnection behavior also depends on proxy connection lifetime, mobile network changes and service quotas. Stored sessions and earlier reports remain available over HTTP after the socket closes.

Sources: [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js), [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js), [backend/src/oralExam/store.js](../../backend/src/oralExam/store.js), [frontend/src/hooks/useOralExamVoice.js](../../frontend/src/hooks/useOralExamVoice.js), [frontend/src/services/oralExamResume.js](../../frontend/src/services/oralExamResume.js).

[Documentation index](../README.md)
