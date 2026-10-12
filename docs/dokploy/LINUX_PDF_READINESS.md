# LectureScribe Linux/PDF readiness — 2026-10-12

Status: packaging prepared; Linux acceptance BLOCKED pending execution.

The legacy Render image lacked Chromium even though visual_notes/export_pdf.py uses ChromeSession. Dockerfile.dokploy supplies Debian Chromium, Noto fonts, Node, ffmpeg and websocket-client, with CHROME_PATH=/usr/bin/chromium. It runs as UID10001 with a 512MB shared-memory allocation. Existing rendering logic, layouts and model behavior are unchanged. The legacy Dockerfile only gains runtime_paths.py so existing builds remain import-compatible.

The fresh Windows suite passed 478 tests and 165 subtests. Eight earlier browser/PDF failures did not recur. Seven PostgreSQL skips were covered separately by 30 passing PostgreSQL18 tests; the remaining private L01/L08 artifact fixture is unavailable. This is evidence of a successful local run, not proof of Linux behavior or a conclusive explanation of the earlier failures. The renderer still depends on external Mermaid/KaTeX/font assets; CDN availability remains a documented reproducibility risk.

The new Container validation workflow builds the actual Linux image, probes ChromeSession without network, then runs existing PDF/DOM regression tests with normal asset access. No workflow has been dispatched. This Windows host has no Docker engine or WSL distribution. Ubuntu24.04 AppArmor/user-namespace policy and Docker seccomp may block Chromium sandbox creation: test the exact image with the supplied non-root, cap-drop and no-new-privileges settings. Do not resolve failure with privileged mode, blanket SYS_ADMIN, --no-sandbox or globally disabled AppArmor. If a targeted user-namespace/seccomp policy is necessary, review and test it as a separate explicit host/image change before certifying readiness.

Acceptance requires real synthetic Arabic/English PDFs, fonts, page breaks, tables, diagrams and math; no missing/blank assets; successful download after container replacement; bounded CPU/RAM; and successful execution with the final restricted Linux security profile. Local Whisper/GPU visual-worker mode is not included in the remote-provider image: preserve the actual mode and mark that worker blocked until its dependencies/model artifact are packaged and tested. No feature is silently removed.

References: [Chromium Ubuntu user-namespace restrictions](https://chromium.googlesource.com/chromium/src/+/main/docs/security/apparmor-userns-restrictions.md), [browser container sandbox guidance](https://playwright.dev/docs/next/docker).
