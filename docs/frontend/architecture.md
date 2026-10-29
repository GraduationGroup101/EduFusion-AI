# Frontend: routing, state and accessibility

## Application composition

main.jsx mounts the React application. App.jsx composes LanguageProvider, AuthProvider, BrowserRouter, lazy-loaded pages, Suspense and a global toast surface. DashboardLayout keeps the workspace shell while individual pages load. Reusable components include Brand, BrandedLoader, PageHeader, StatusBadge, EmptyState, ConfirmDialog, MarkdownText, ErrorBoundary and the lecture and oral exam workspaces.

The approved visual identity is the transparent image artwork in frontend/public/brand. Brand.jsx uses those image crops directly rather than recreating the typography.

## Routes and role boundaries

| Route | View and access |
| --- | --- |
| / | Public landing page |
| /login and /register | Public account entry; registration depends on Google feature settings |
| /auth/google/complete | Public learner profile completion after Google verification |
| /register/student | Email-verified student academic-profile completion |
| /privacy and /terms | Public bilingual legal information pages |
| /dashboard/edupredict | Learner-only institutional information page; no prediction access |
| /dashboard | Authenticated workspace home |
| /dashboard/chatbot | Authenticated university, academic and document assistant |
| /dashboard/my-prediction | Student-only actual-evidence and scenario workspace |
| /dashboard/admin/at-risk | Admin-only risk inspection |
| /dashboard/admin/clock | Admin-only academic clocks |
| /dashboard/admin/chatbot-files | Admin-only shared knowledge |
| /dashboard/ai-tool | Admin-only AIToolPage: EduPredict prediction lookup by student ID and optional course |
| /dashboard/question-gen | Authenticated Quiz Generator (document question generation) |
| /dashboard/lecturescribe | Authenticated lecture library and study tools |
| /dashboard/youtube/* | Legacy redirect to LectureScribe that preserves the query and hash |
| /dashboard/oral-exam | Authenticated voice practice |
| /dashboard/account | Authenticated sessions, credentials and linked identity |

Unknown workspace paths return to /dashboard. Other unknown paths return to the public home. The sidebar shows role-specific entries, and the gateway enforces the same role guards on every request. LearnerHome provides the learner workspace, and EduPredictInstitutions is an information page; student prediction routes reject learners.

The Quiz Generator page offers a three-step difficulty slider (Easy, Medium, Hard; default Medium), question-language selection, interactive practice and an original-text fallback. VisualNotesSection lists the user's visual-note requests and opens the LectureScribe reader, proxied through the gateway, in a new tab. An advisor account is a staff account but does not gain admin routes. Advisors can sign in and use the common study tools; dedicated advisor dashboards are planned future work.

## Authentication and state

AuthContext restores /auth/me before protected pages render. The user is held in memory. A BroadcastChannel synchronizes sign-in and sign-out between tabs. A bounded migration path exchanges a legacy localStorage token only after an unauthenticated session lookup. The client removes legacy keys after the cookie session succeeds. An outage during restore creates a retry state rather than a false sign-out.

Axios defaults to the relative /api base and sends the X-Requested-With header. A 401 response normally clears local account state and remembers a safe same-app return path. Callers that handle account bootstrap or login themselves can suppress this redirect. Chatbot service methods keep the same-origin /api base. Each module sets its own request timeout; for example, a lecture chat question waits up to 60,000 ms.

Module state lives in React hooks and service helpers; the application does not use a global Redux store. Scenario helpers keep actual and hypothetical prediction results apart. Lecture workspaces poll job state. The oral voice hook and resume helpers coordinate the microphone, audio playback, reconnection and saved sessions. The gateway authorizes every request, so retained browser state grants no access.

## Language, responsive behavior and accessibility

The frontend ships English and Arabic dictionaries. LanguageProvider persists the language preference and falls back to the browser language. useLanguage returns right-to-left (RTL) direction for Arabic. The language of generated content is a separate per-module setting. The Arabic user guide keeps API identifiers in English.

CSS and component tests cover responsive layouts and selected motion, focus and loading states. A full manual accessibility review against the Web Content Accessibility Guidelines (WCAG) 2.2, covering keyboard navigation, screen readers, contrast, Arabic reading order and microphone fallbacks, is planned work.

Sources: [frontend/src/main.jsx](../../frontend/src/main.jsx), [frontend/src/App.jsx](../../frontend/src/App.jsx), [frontend/src/context/AuthContext.jsx](../../frontend/src/context/AuthContext.jsx), [frontend/src/services/api.js](../../frontend/src/services/api.js), [frontend/src/services/lectureTools.js](../../frontend/src/services/lectureTools.js), [frontend/src/components/layout/Sidebar.jsx](../../frontend/src/components/layout/Sidebar.jsx), [frontend/src/pages/Placeholders.jsx](../../frontend/src/pages/Placeholders.jsx), [frontend/src/components/lectures/VisualNotesSection.jsx](../../frontend/src/components/lectures/VisualNotesSection.jsx), [frontend/src/i18n/index.jsx](../../frontend/src/i18n/index.jsx), [frontend/src/hooks/useOralExamVoice.js](../../frontend/src/hooks/useOralExamVoice.js), [frontend/src/components/Brand.jsx](../../frontend/src/components/Brand.jsx).

[Documentation index](../README.md)
