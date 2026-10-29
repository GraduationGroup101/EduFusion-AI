# Oral Exam WebSocket reference

## Establishment and identity

The exact upgrade URL is /api/oral-exam/realtime. It accepts the session cookie sent by the browser. Query tokens are not required. The upgrade checks feature configuration, Origin against the configured origins or same Host, exact URL and a 100-client limit. The server then requires a JSON hello within ten seconds, authenticates the cookie and resolves ownership of the named active exam. A successful HTTP upgrade alone does not establish an authenticated oral session.

Client hello fields are type='hello', sessionId UUID and optional connectionKey UUID plus connectionAttempt integer from 1 to 2147483647. Supplying a capability requires its monotonic attempt counter. An atomic claim rotates the lease token. A previous local socket is closed with 4001; writes from old processes are fenced by the database token. A busy claim can close with 4429. Reconnection preserves expires_at, current question, stored answer and assessment.

## Message contract

| Direction | Type or frame | Essential fields and meaning |
| --- | --- | --- |
| Client to server | hello JSON | sessionId, optional connectionKey/connectionAttempt |
| Client to server | Binary audio | Signed 16-bit PCM 16 kHz; even byte count; at most 6400 bytes accepted per frame while listening |
| Client to server | played JSON | sequence acknowledges current question playback; closing playback also accepts played |
| Client to server | playback_failed JSON | sequence; fall back to readable question and microphone |
| Client to server | end JSON | Requests completion with student_ended reason |
| Server to client | welcome JSON | session and connectionId after claim |
| Server to client | state JSON | state such as thinking, speaking, listening, connecting_audio, closing, ended or error |
| Server to client | question JSON | question, sequence, kind, remark, transition |
| Server to client | audio JSON | Base64 encoded MP3; sequence or kind='closing' |
| Server to client | clock JSON | expires_at and server_now, sent during lease heartbeat |
| Server to client | audio_unavailable JSON | sequence; persisted text remains the question |
| Server to client | error JSON | message, retryable and retry_after_ms where supplied |
| Server to client | closing JSON | text before final closure |
| Server to client | ended JSON | Final public session view |

The server maxPayload is 12000 bytes and compressed messages are disabled. Per-second incoming traffic above 100000 bytes closes with 4508. A send buffer above 3 MiB closes with 4503. Ping/lease renewal runs every five seconds; no pong for more than thirty seconds terminates the socket. These are implemented bounds, not measured latency targets.

## Lifecycle and close semantics

The exam deadline is fixed at ten minutes after start. Playback may wait up to sixty seconds before text fallback. Voice transcription uses ElevenLabs realtime STT and forwards final text to the examiner; interim text is kept ephemeral. TTS failure permits a text question while microphone transcription continues. A recoverable provider error preserves progress; persistent generation errors may stay connected and explicitly failed to avoid futile reconnection loops.

Normal completion closes with 1000. Other server meanings include 4001 resumed connection, 4400 repeated handshake, 4403 unavailable session/authentication failure, 4408 initial timeout, 4409 conflicting ownership, 4429 busy lease, 4500 connection/provider failure, 4503 slow client and 4508 excessive audio rate. Code 4401 has a conditional authentication-expiry timer, but the default cookie identity resolver does not return an expiry timestamp; continuous HTTP-style cookie revalidation during an established socket is not demonstrated. Do not promise that logout instantly terminates every established oral socket.

A five-second process sweep expires disconnected sessions and retries pending evaluations while enabled. Browser and server reconnect behavior must be evaluated together with proxy lifetime, mobile network changes and provider quotas. Stored sessions and old reports can be queried by HTTP after the transport ends.

Evidence: [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js), [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js), [backend/src/oralExam/store.js](../../backend/src/oralExam/store.js), [frontend/src/hooks/useOralExamVoice.js](../../frontend/src/hooks/useOralExamVoice.js), [frontend/src/services/oralExamResume.js](../../frontend/src/services/oralExamResume.js).

[Documentation index](../README.md)
