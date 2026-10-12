# VPS sizing and continuity decision — 2026-10-12

Recommend **8 vCPU, 32GB RAM, 400GB NVMe, Ubuntu24.04 amd64** for the complete core stack with hosted AI providers. This is a planning estimate, not a measured capacity guarantee or purchase authorization. Obtain real state sizes and concurrency measurements first.

| Component | Prepared RAM ceiling | CPU ceiling |
|---|---:|---:|
| Frontend | 256MB | 0.5 |
| Backend / Oral Exam | 1536MB | 1.5 |
| Lecture API / Chromium | 3GB | 2 |
| Quiz / OCR | 1536MB | 1.5 |
| Predict | 1536MB | 1.5 |
| Chatbot | 2GB | 1.5 |
| PostgreSQL18 | 2GB | 2 |
| MongoDB | 1536MB | 1 |
| Qdrant | 1536MB | 1 |

Core memory ceilings total 14.75GiB. Leave 2–3GiB for OS/Dokploy/Traefik plus file cache, media bursts, restore work and free headroom. CPU limits are per-service ceilings and may sum above host capacity; control heavy-job concurrency and measure contention. A 24GB / 4–8vCPU / 250GB host is a conditional lower bound only after live-state and peak-memory measurements; 16GB is suitable only for reduced/sequential synthetic experiments, not full-stack acceptance. Do not use swap as a substitute for this headroom.

Build immutable application images in GitHub Actions and deploy their digests. If a build is ever authorized on the VPS, serialize it and reserve 8–12GB free RAM plus 40–60GB scratch; pause builds when stores are under pressure. No build should contend with a backup/restore or exams.

Storage budget: at least 20GB OS/control plane + 30–60GB images/cache + 3 times inventoried authoritative state (live, isolated rehearsal and headroom) + concurrent media scratch + retention growth. 400GB is provisional: unknown Mongo/Qdrant/lecture histories can exceed it. Keep 25% free and alert before exhaustion; off-server backups are additional storage. Prune only reviewed expendable image caches, never named data volumes.

Optional visual and lecture-study workers each need separately measured budgets (the prepared study worker caps at 4GB). Local Whisper/Ollama/7B models can require 64GB RAM and/or a separately budgeted GPU; the core recommendation does not certify these modes. Preserve their current model/backend behavior and keep their gates explicit.

## October28 continuity

Render PostgreSQL expiry recorded by Phase0 evidence: **2026-10-28 19:34:52.070797 UTC**. Same-VPS PostgreSQL18 remains the approved eventual target. Decide by October21; demonstrate continuity by October26 19:34UTC, retaining a 48-hour margin. If Linux restore, state reconciliation, writer fencing and recovery gates cannot pass, request a separately approved Render continuity extension/upgrade before expiry. Do not rush a multi-provider migration to meet the deadline. No purchase or hosting change was performed here.

The October10 verified encrypted snapshot remains untouched. Execute the proposed daily encrypted off-server backup and monthly isolated restore policy only after separate scheduling/credential authorization; verify freshness and independent-copy checksum, alert after 26 hours, and rehearse loss of the entire VPS. See STATE_AND_RECOVERY.md for retention, RPO/RTO acceptance and key custody. A one-time successful snapshot does not satisfy ongoing recovery or expiry continuity.

## October 12 observed Linux CI samples

At published EduFusion commit 8fbcfb47ca979a19220b29a3e8b91d61029b61c0, an idle synthetic CI snapshot measured backend 38.41 MiB (0% CPU), frontend 3.391 MiB (0%) and empty PG18 29.64 MiB (5.85%). These are not peak/concurrent load or production DB measurements; retain the recommendation above. Provider/store/image sizes remain unmeasured. Local host has about 7.76 GiB RAM and 1.13 GiB free, insufficient for the assumed 8–12 GiB free build budget. Exact run evidence: LINUX_CI_PUBLICATION_REPORT.md.
