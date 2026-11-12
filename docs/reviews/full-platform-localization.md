# Arabic and English localization

## Route coverage

The table uses the routes in `frontend/src/App.jsx`. Browser checks run against the local frontend with synthetic responses. Existing unit and browser coverage also exercise the underlying workflow and authorization behavior.

| Route | Interface coverage | Verification |
| --- | --- | --- |
| `/` | Landing copy, navigation, toolkit, language switch | Both locales at 360 px and 1280 px |
| `/login`, `/register` | Sign-in tabs, Google and institutional PIN controls, registration availability | Auth unit tests, browser sign-in and locale persistence |
| `/beta/request` | Existing bilingual intake, validation and confirmation | Both locales at 360 px, synthetic submission |
| `/beta/activate` | Existing bilingual activation and held states | Existing Beta suites |
| `/auth/google/complete`, `/register/student` | Existing completion flows and localized education choices | Auth unit tests, live Google redirect outside this verification |
| `/privacy`, `/terms` | Existing bilingual policy and terms | Legal page unit tests |
| `/dashboard` | Shared navigation, student and learner home, Admin summary and chart labels | Student and learner in both locales at 360 px and 1280 px. Admin summary covered by frontend tests |
| `/dashboard/account` | Existing bilingual account security, Google linking and session management | Account and identity unit tests |
| `/dashboard/chatbot` | Composer, examples, saved documents and request states | Both locales at 360 px and 1280 px, mixed-direction draft retention and zero submissions on switch |
| `/dashboard/question-gen` | Existing bilingual generator, result controls and validation | Both locales at 360 px and 1280 px, existing quiz tests |
| `/dashboard/lecturescribe`, `/dashboard/youtube/*` | Transcription controls, saved library, status, reader controls and study dialogs | Both locales at 360 px and 1280 px for the main route. Existing transcript, lecture study and legacy routing tests |
| `/dashboard/oral-exam` | Setup, upload, voice status, evaluation and report labels | Both locales at 360 px and 1280 px, independent exam language and existing session tests |
| `/dashboard/my-prediction`, `/dashboard/edupredict` | Student risk, scenario controls, plans and existing institutional information | Student route in both locales at 360 px and 1280 px. Existing learner and scenario tests |
| `/dashboard/ai-tool`, `/dashboard/admin/at-risk`, `/dashboard/admin/clock`, `/dashboard/admin/chatbot-files` | Institutional prediction, reports, clock controls and shared files | Existing Admin and tool unit coverage. Live institution data outside this verification |
| `/dashboard/admin/beta` | Existing bilingual campaign and review interface | Both locales at 360 px and 1280 px, queue visibility and non-Admin denial |
| `/dashboard/admin/beta-feedback`, `/dashboard/admin/beta-reports` | Existing bilingual feedback, audit and reporting controls | Existing feedback and Beta test coverage |
| `/dashboard/beta`, `/dashboard/beta/feedback` | Existing bilingual account, gated tools, feedback and consent | Existing Beta and consent test coverage |
| Fallback routes and shared UI | Existing redirects, localized loading and error boundary, dialogs, toasts, status badges and the shared shell | Existing routing and accessibility tests plus localized browser checks |

## Implementation

- `LanguageProvider` continues to read and write `edufusion:lang`. It synchronizes the document language and direction before paint after a language change. `useT` resolves feature keys from the same catalogs and falls back to English. Interpolation substitutes named values without rendering HTML.
- The shell and selected tool layouts use logical spacing and direction-aware navigation. Mixed-direction user input and technical identifiers use their own direction where applicable. Transcripts and stored academic records keep their content and language.
- Educational tools retain the same request paths and payload structures. The Oral Exam setup starts with the interface language when the student has not chosen a content language. Lecture transcription keeps its independent language control. Chat and lecture study examples follow the selected interface locale.
- Known error codes and HTTP statuses map to translated feedback. The tests check catalog parity, interpolation, duplicate keys and visible JSX copy in the changed components.

## Terminology

| English | العربية |
| --- | --- |
| Dashboard | لوحة التحكم |
| Sign in | تسجيل الدخول |
| Early Access | الوصول المبكر |
| Saved lectures | المحاضرات المحفوظة |
| Generate questions | توليد الأسئلة |
| Oral Exam | الاختبار الشفهي |
| Learning progress | التقدّم في التعلّم |
| Account & security | الحساب والأمان |
| Submit application | إرسال الطلب |
| Pending | قيد المراجعة |
| Approved | مقبول |
| Rejected | مرفوض |

EduFusion AI, EduPredict and LectureScribe retain their product names.

## Review boundaries

- Backend-generated prediction explanations, recommendations, and previously stored study material are displayed as supplied. Provider-generated text can appear in its original language.
- EduFusion localizes the Visual Notes launch controls and status. The separate reader and PDF are supplied by LectureScribe upstream through the [visual notes proxy](../../backend/src/routes/lectureVisual.js). Their interface strings, PDF headings, RTL layout and Arabic font rendering remain outside PR #88 and need upstream implementation and verification.
- Legal content and bilingual email templates keep their existing wording. Live Google sign-in, email delivery and paid providers require an authorized environment for end-to-end verification.
- The localization browser suite saves paired captures of the landing page, student home, chatbot, learner home, and Admin review to `output/playwright/localization/`.
