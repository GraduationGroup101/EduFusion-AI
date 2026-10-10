# EduFusion Quiz: real browser verification, 2026-10-09

The actual EduFusion student application generated and displayed **88 questions across eight successful live workflows**. Authentication used two fictional students in a disposable native PostgreSQL database. Successful generation used the deployed Render service and real OpenRouter responses; identity and AI responses were not mocked.

## Exact revisions and deployment

| Component | Revision |
| --- | --- |
| EduFusion frontend | `74da53ce173779819642020e5ba004d543e5bbab` |
| EduFusion backend | `74da53ce173779819642020e5ba004d543e5bbab` |
| Quiz Render source | `d357100c56a7f3491b3265330bbfb8b1aa4de6b3` |
| Quiz deployment | `dep-db4j90mi0phs73ct0jk0` — live |
| Quiz service | `srv-db4e6dm0tbcc73e33oj0` — free Docker service |

Later commits containing this report/evidence do not change the tested frontend or backend trees. PR #38 remains draft, open and unmerged.

## Isolated environment and configuration

- Actual Vite frontend: `http://127.0.0.1:3000`, with `/api` proxied to the actual Express backend on port 5000.
- Native PostgreSQL 18: `127.0.0.1:15438/quiz_e2e`, a separate cluster under the ignored local test-artifact directory. Existing migrations and demo seeding ran only against this disposable database. Two database-backed students, Sara Ahmad (Quiz Test), ID 900101, and Omar Khalil (Quiz Test), ID 900102, authenticated through the real login form and bcrypt PIN verification.
- `QUESTION_GENERATOR_API_URL=https://edufusion-quiz-generator.onrender.com`.
- `QUESTION_GENERATOR_SERVICE_KEY`: present in backend process memory; matches the new Render service configuration. Forwarded as `X-Service-Key` by the gateway, never supplied by the browser.
- Render: `QUIZ_AI_PROVIDER=openrouter`, `QUIZ_AI_URL=https://openrouter.ai/api/v1/chat/completions`, `QUIZ_AI_MODEL=nvidia/nemotron-3-super-120b-a12b:free`, `QUIZ_AI_API_KEY` server side only. The previously verified source credential is Oral Exam's `ORAL_EXAM_API_KEY`; it is not `GROQ_API_KEY`. Oral Exam was not modified.
- Other external services were disabled or pointed at a closed loopback port in the test process. No production database, environment variable, student record, or EduFusion deployment was changed.

The successful workflow: log in → select **Quiz Generator** in the actual sidebar → upload the lecture file → select counts → click Generate → observe disabled/loading state → receive and read generated questions in the UI.

## Real browser generation results

Lecture fixtures contain educational biology content about photosynthesis and respiration. They are genuine UTF-8 TXT, one-page PDF, DOCX and PPTX documents on disk; these files pass the live extraction pipeline. They contain no production student material.

Counts are MCQ / True-False / Essay. The UI's retained defaults are 5/5/3; the provider's omitted-field defaults remain 5/2/2. EduFusion always sends all three selected fields, so the UI defaults reach the model unchanged.

| Browser case | File | Counts | Actual questions | HTTP | Seconds |
| --- | --- | --- | --- | --- | --- |
| english-default-txt | english.txt | 5/5/3 | 13 | 200 | 12.61 |
| arabic-combined | arabic.txt | 2/2/1 | 5 | 200 | 15.12 |
| pdf-mcq | english.pdf | 3/0/0 | 3 | 200 | 19.61 |
| docx-tf | english.docx | 0/4/0 | 4 | 200 | 7.34 |
| pptx-essay | english.pptx | 0/0/2 | 2 | 200 | 9.35 |
| maximum-combined | english.txt | 10/10/10 | 30 | 200 | 19.47 |
| arabic-maximum | arabic.txt | 10/10/10 | 30 | 200 | 32.11 |
| exact-file-limit | english-4mb.txt | 1/0/0 | 1 | 200 | 72.7 |

Every successful response contained exactly `success`, `questions`, `filename`, and `message`; `success=true`. Each section's question numbers were checked against the complete sequence 1 through its requested count. Arabic cases contain Arabic question text and render right to left. Results remained usable at 390, 768 and 1440 pixels, with no document-level horizontal overflow.

![Real English generation in EduFusion](quiz-e2e-2026-10-09/english-default.png)

![Real Arabic generation in EduFusion](quiz-e2e-2026-10-09/arabic-combined.png)

![Mobile results](quiz-e2e-2026-10-09/final-mobile.png)

## Actual network and model evidence

`Frontend → authenticated EduFusion backend → NEW Render /generate → OpenRouter → Render → EduFusion backend → frontend`

The browser submitted multipart `file`, `num_mcq`, `num_tf`, and `num_essay` to the local EduFusion API. The observer forwarded the original backend `fetch` unchanged and recorded only method, URL, status and elapsed time. All recorded external Quiz requests targeted the new Render hostname. The old Quiz endpoint was not used.

Render logs recorded eight successful POSTs and **16 sanitized OpenRouter response IDs** for the final successful cases. A subsequent authenticated read of OpenRouter's generation metadata confirmed every ID, provider **Nvidia**, finish reason `stop`, and total cost **0**. The resolved model was `nvidia/nemotron-3-super-120b-a12b-20230311:free`. This proves the model leg independently of the browser's returned text. No prompts, answers or credentials were added to Render model logs.

Example: `gen-1791571353-31PvQlxHIkgGjgEtSYao` at `2026-10-09T18:42:33.235Z`, OpenRouter metadata HTTP 200, model finish `stop`, cost 0. [Full sanitized network correlation](quiz-e2e-2026-10-09/network.json) associates the IDs with the serialized browser cases.

Both model catalog prices were zero. The transport requires an explicit `:free` model and caps provider prompt/completion price at zero. Verified calls cost zero, charged daily usage remained zero, and the credit limit remaining was unchanged. The final account check showed 72/1000 free requests used and 928 remaining; this account-wide counter also includes earlier test requests. No top-up, spending-limit change, paid fallback, or paid Render plan was authorized.

The browser's generation requests contained no service-key header. Comparing the real service/model credentials in memory against tracked files and served frontend assets found no credential exposure. Raw HAR/authentication traces were not captured.

## Failure, limits and timeout verification

| Case | Result and evidence |
| --- | --- |
| Incorrect PIN | Actual browser login returned 401 and showed its account error; valid PIN returned 200 for a database-backed student. |
| Missing / invalid session | Backend returned 401. Invalidating the browser session before Generate redirected to `/login?expired=1`; real login restored access. |
| Missing file | Generate disabled; bypassing the UI returned 400. |
| Empty / oversized / legacy DOC upload | UI rejected the file, cleared any previously selected lecture, and disabled Generate. DOC/PPT are no longer advertised. |
| File above 4 MiB | Gateway returned 413. Exactly 4 MiB passed real browser generation. |
| Malformed PDF | Live Render returned 422; its extraction error appeared in EduFusion, with no result section. |
| Invalid UTF-8 | Live provider returned 400 before model work. |
| Counts 11, -1 or 1.5 | Gateway returned 400 before reaching Render. UI limits values to whole numbers 0–10. A real authenticated provider call above 10 returned 422; all-zero counts returned 400. |
| Incorrect service credential | Separate local failure-test backend relayed its deliberately invalid key to the live Render service: Render 401 → gateway 502 → visible UI error. Student stayed signed in. |
| Live provider rate limit | Ten invalid-text requests were rejected before model work; the eleventh returned live 429 with `Max 10 requests per 60 seconds`, displayed in the UI. |
| Actual gateway rate limit | Authenticated local requests reached the 30/15-minute per-owner budget; a subsequent Generate returned 429 and displayed its error. No model was called by these invalid requests. |
| Model unavailable / capacity | Controlled local HTTP relay returned the provider's 503 error contract. The real gateway/UI displayed it, cleared results, and kept the student signed in. This did not induce or claim a live OpenRouter outage. |
| Invalid upstream JSON | Controlled HTTP 200 with malformed JSON became gateway 502 and a visible safe error. |
| Gateway deadline | Controlled relay held the request open. The actual 170-second gateway deadline returned 504 after 170.7 seconds, with a visible error and no partial questions. Browser budget is 180 seconds. |
| Render cold start | Real startup logs and backend timings recorded approximately 30 seconds initially, and a later 22-second wake-up exceeded the old dedicated 20-second health deadline. After the fix, a controlled 25-second HTTP health delay remained “Checking” beyond 20 seconds, then became online with HTTP 200. Gateway health budget is now 60 seconds; frontend health budget is 65 seconds. |
| Loading / responsive UI | Generate disabled while real generation ran, including the 72.7-second exact-size upload case. Loading text now states up to three minutes. Desktop, tablet and mobile results were visible without document-level horizontal overflow. |

Controlled negative tests ran against a separate local backend and relay, using real database authentication. They were never substituted for successful live generation. The main successful environment routed directly to the new Render API. Their exact results are labeled in [results.json](quiz-e2e-2026-10-09/results.json).

## Bugs fixed and regression coverage

1. **Count mismatch:** frontend/gateway previously allowed 50 while provider silently clamped to 10. All layers now enforce 0–10 whole questions per type; provider rejects out-of-range values instead of returning fewer questions.
2. **Unsupported uploads:** UI/gateway advertised DOC and PPT while provider supports DOCX/PPTX. Formats now match TXT/PDF/DOCX/PPTX.
3. **Stale file after rejection:** choosing an invalid file left an earlier valid lecture selected. Rejection now clears the file and results.
4. **Exact-size mismatch:** gateway counted multipart overhead against the 4 MiB file allowance. It now permits bounded multipart overhead and separately enforces the file-size ceiling.
5. **Arabic content loss:** the metadata cleaner treated `درجة` (degree) in `درجة الحرارة` (temperature) as grade metadata. A failing real Arabic rerun had only 28 of 480 lecture characters left after cleaning and returned 502 for incorrect question count. The filter now targets exam/quiz-grade phrases. A regression preserves temperature facts; repaired real Arabic cases returned 5 and 30 questions.
6. **Cold-start health timeout:** the old 20-second deadline falsely marked a booting Render instance unavailable. Matching 60/65-second gateway/frontend health budgets now pass the delayed-health regression.
7. **Loading estimate:** the old two-minute text understated the 170-second deadline; it now says three minutes.

Provider logging now records only sanitized response IDs, numeric token counts and cost, allowing verification without changing the public response contract.

Commits: EduFusion `efafc2b` (counts/formats/file bounds), `59394f0` (loading estimate), `74da53c` (health budgets); Quiz `c7be112` (count rejection), `5696463` (safe model metadata), `d357100` (Arabic filtering).

CI on the exact application revisions passed:

- [EduFusion verification](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/37974645182): complete check/build/test pipeline and both production dependency audits passed; audits reported zero vulnerabilities on the tested PR branch.
- [Quiz verification](https://github.com/nezarYousef/question-generator-ai/actions/runs/37974536747): 57 tests passed on Linux, including required real PDF/image OCR. Local Windows run: 55 passed, 2 OCR tests skipped because local Tesseract is unavailable; CI covers them.

The regression suite includes UI count/file behavior, gateway count/format/exact-size boundaries, provider out-of-range rejection before work, safe model logging and preservation of Arabic temperature content. CI's isolated tests supplement the real browser evidence; they are not its basis.

## Limits and production safety

- Verification covers authored lecture fixtures, one-page PDF, and the recorded browser sizes. It does not certify every encrypted, corrupt, large-slide, image-only Arabic, or multi-page document, or every browser/accessibility scenario.
- The provider bounds extracted material and model input; very long lectures are not guaranteed complete coverage. Free Render/OpenRouter capacity can still become unavailable. Health reports API liveness, not guaranteed model capacity. [OpenRouter documents variable availability for free models](https://openrouter.ai/docs/guides/routing/model-variants/free).
- Live model-capacity exhaustion was not deliberately induced. 503, malformed-JSON and deadline handling were tested with an explicitly controlled local relay. Real service-auth rejection, provider 429, extraction failure and cold-start observations were separately recorded against Render.
- Existing production PostgreSQL, production environments and traffic, other AI services, Oral Exam settings, Phase 2 and the pending Phase 0 operational gates remain unchanged. **This verifies review/local integration and does not authorize a production traffic switch.**
- Test servers and the disposable database are cleaned up after saving the evidence; sanitized lecture, JSON and screenshot artifacts remain reviewable.

**PASS — Real EduFusion-to-Quiz end-to-end integration verified.**
