# Administrator and advisor user guide

## Administrator prerequisites and navigation

Use an active app_users account with admin role and an assigned private password or linked Google identity. Sign in through the same /login page; do not use database hashes as passwords. The admin workspace exposes risk views, academic clocks and shared chatbot files in addition to common authenticated tools. Password updates require at least twelve characters and at most 72 UTF-8 bytes unless the account flow explicitly rejects an unsupported role.

Review At-risk students using the available risk/at-risk filters and bounded list limit. Results reflect current academic clock days and saved prediction data. Inspect an individual prediction when authorized, keeping student information private. A missing or outdated result is a dependency/data freshness issue, not permission to change academic evidence through a scenario.

## Academic clock operations

Inspect the selected module/presentation and current day. Choose tick or reset, confirm the intended scope and use the interface's request key. Global commands affect all selected course clocks. A repeated request must retain the same key to avoid duplicate action. After a successful clock update, a regeneration warning means the clock changed even if predictions could not refresh. Do not keep ticking merely to retry generation.

Batch demo prediction is an admin operation with a bounded limit and configured provider admin credential. It can cause external work and should be run only under the institution's operational authorization. The documentation task did not invoke it.

## Shared content and lecture oversight

Shared chatbot document management is available only in canonical identity mode. Use supported uploads and plain filenames, review the document before sharing, and keep personal student material out of shared knowledge. Admins can inspect saved lecture content and memberships where the relevant module is enabled. Visibility into historical removed memberships must not be confused with active student access.

## Advisor capability boundary

An advisor can authenticate because the database role value and application-account path support it. This baseline has no dedicated advisor route hierarchy. Admin-only dashboards, clock commands and shared-file writes reject advisor accounts. Common owner-scoped tools are governed by their backend rules. An advisor-specific case-management or intervention workflow is not verified from available evidence.

To request additional advisor functions, record explicit access requirements, update both backend and frontend guards, add negative tests and revise the role matrix. This is future engineering guidance, not an authorization to change roles or permissions in the current documentation work.

Evidence: [frontend/src/App.jsx](../../frontend/src/App.jsx), [frontend/src/components/layout/Sidebar.jsx](../../frontend/src/components/layout/Sidebar.jsx), [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js), [backend/src/routes/admin.js](../../backend/src/routes/admin.js), [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js), [backend/src/routes/auth.js](../../backend/src/routes/auth.js).

[Documentation index](../README.md)
