# Frontend routing state and accessibility

## Application composition

main.jsx mounts the React application. App.jsx composes LanguageProvider, AuthProvider, BrowserRouter, lazy-loaded pages, Suspense and a global toast surface. DashboardLayout keeps the workspace shell while individual pages load. Reusable components include Brand, BrandedLoader, PageHeader, StatusBadge, EmptyState, ConfirmDialog, MarkdownText, ErrorBoundary and the lecture/oral workspaces.

The approved visual identity is the transparent image artwork in frontend/public/brand. Brand.jsx explicitly uses those crops rather than recreating typography. This report cover uses the same approved mark and wordmark. Screenshot evidence remains in historical review directories; no fictional screenshots were created for this document.

## Routes and role boundaries

| Route | View and access |
| --- | --- |
| / | Public landing page |
| /login and /register | Public account entry; registration depends on Google feature settings |
| /auth/google/complete | Public learner profile completion after Google verification |
| /register/student | Email-verified student academic-profile completion |
| /privacy and /terms | Public bilingual legal information pages |
| /dashboard/edupredict | Learner-only institutional information page; no prediction permission |
| /dashboard | Authenticated workspace home |
| /dashboard/chatbot | Authenticated university/academic/document assistant |
| /dashboard/my-prediction | Student-only actual evidence and scenario workspace |
| /dashboard/admin/at-risk | Admin-only risk inspection |
| /dashboard/admin/clock | Admin-only academic clocks |
| /dashboard/admin/chatbot-files | Admin-only shared knowledge |
| /dashboard/ai-tool | Admin-only AIToolPage; inspect page behavior before treating its name as a separate model |
| /dashboard/question-gen | Authenticated document question generation |
| /dashboard/lecturescribe | Authenticated lecture library and study tools |
| /dashboard/youtube/* | Legacy redirect preserving query/hash to LectureScribe |
| /dashboard/oral-exam | Authenticated voice practice |
| /dashboard/account | Authenticated sessions, credentials and linked identity |

Unknown workspace paths return to /dashboard; other unknown paths return to the public home. Sidebar visibility is role-specific but does not replace backend guards. LearnerHome provides a learner workspace and EduPredictInstitutions is informational; student prediction routes reject learners. New quiz components offer language/difficulty selection, structured practice and an original-text fallback. VisualNotesSection embeds the proxied upstream reader. An advisor account does not gain admin routes because it is staff. A role string in a SQL check does not prove a complete role-specific product journey.

## Authentication and state

AuthContext restores /auth/me before protected pages render. The user is held in memory. A BroadcastChannel synchronizes authentication transitions between tabs. A bounded migration path exchanges a legacy localStorage token only after an unauthenticated session lookup; legacy keys are removed after cookie-session success. An outage during restore creates a retry state rather than a false sign-out.

Axios defaults to relative /api and X-Requested-With. A 401 normally clears local account state and remembers a safe same-app return path; callers can suppress redirects when handling account bootstrap or login themselves. Chatbot service methods explicitly keep the same-origin /api base. Frontend timeouts are module-specific and must be reconciled with gateway/proxy budgets.

Module state is held through React hooks and service helpers rather than an assumed global Redux store. Scenario helpers distinguish actual and hypothetical results. Lecture workspaces use job state/polling; the oral voice hook and resume helpers coordinate microphone, audio playback, reconnect capability and saved sessions. Cleanup on account changes is required because retained browser state is not authorization.

## Language responsive behavior and accessibility

English and Arabic dictionaries are implemented. LanguageProvider persists a language preference and falls back to browser language; useLanguage returns rtl for Arabic. Generated content language is a separate provider/module setting. The Arabic user guide retains API identifiers unchanged.

CSS and component tests cover responsive layouts and selected motion/focus/loading states. Semantic controls, labels, focus behavior, keyboard navigation, reduced motion, contrast, screen-reader announcements and Arabic reading order need a complete manual accessibility review. Test names and responsive screenshots alone do not establish WCAG 2.2 compliance. Microphone permissions and audible output also need accessible fallback review in a working browser environment.

Evidence: [frontend/src/main.jsx](../../frontend/src/main.jsx), [frontend/src/App.jsx](../../frontend/src/App.jsx), [frontend/src/context/AuthContext.jsx](../../frontend/src/context/AuthContext.jsx), [frontend/src/services/api.js](../../frontend/src/services/api.js), [frontend/src/components/layout/Sidebar.jsx](../../frontend/src/components/layout/Sidebar.jsx), [frontend/src/i18n/index.jsx](../../frontend/src/i18n/index.jsx), [frontend/src/hooks/useOralExamVoice.js](../../frontend/src/hooks/useOralExamVoice.js), [frontend/src/components/Brand.jsx](../../frontend/src/components/Brand.jsx).

[Documentation index](../README.md)
