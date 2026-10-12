# Current VPS target — 2026-10-12

User-selected budget target: **4vCPU / 8GB RAM / 75GB NVMe, Ubuntu24.04 amd64 + Dokploy**, no current production traffic and external generative AI APIs. Recommend it conditionally for access-restricted synthetic staging, with off-VPS GitHub builds and bounded workload. This does not certify importing all historical provider state or production capacity. Existing EduPredict LightGBM remains local CPU inference, unchanged.

The earlier 8vCPU/32GB/400GB recommendation assumed a larger concurrently active stack, unmeasured historical stores, optional workers and substantial build/recovery headroom. It is retained as historical planning in LINUX_CI_PUBLICATION_REPORT.md, not a purchase requirement for this narrower zero-traffic lab. No Astra milestone has been changed; deployment resource tuning is early Phase4 preparation.

Current concrete profile: LOW_RESOURCE_STAGING.md and deploy/dokploy/low-resource/. Ten application/store units have 5632MiB total limits; 2560MiB remains if actual RAM is8192MiB. Verify advertised bytes versus actual MemTotal and Dokploy's own PG/Redis/Traefik use. CPUs are ceilings, not exclusive reservations. No swap reliance, VPS builds, optional workers or local large-model inference.

Measured evidence: earlier Ubuntu idle backend38.41MiB/frontend3.391MiB/emptyPG29.64MiB; fresh source PG28,915,391bytes, table/index20,250,624bytes; prior ciphertext1,301,139bytes. No provider peak/corpus/image size or target control-plane consumption has been measured. Resource caps are estimates until low-resource CI and target-host tests pass. Chromium's512MiB shm allocation belongs inside the Lecture limit.

Disk75GB is approximately69.85GiB before partitioning. Provisional budget14GiB OS/controlplane +12GiB retained images +12GiB authoritative state +4GiB scratch +4GiB WAL/logs +18GiB free/restore margin. Do not squeeze unknown Mongo/Qdrant/media history into this assumption; measure exports and block imports that exceed it. No image/volume pruning or paid storage was performed.

Remaining acceptance: actual image bytes and full-SHA capped Linux tests; sandbox/AppArmor; bounded PDF/OCR/lecture overlap; Oral WSS/reconnect; actual provider/state memory; persistence/backup/restore; headroom and OOM/disk monitoring. See PRE_VPS_READINESS.md. If a safe stage cannot meet those limits, review a larger capacity or narrower explicitly labelled experiment rather than weaken safeguards.

Expiry still2026-10-28T19:34:52.070797Z. Decide continuity byOct21, verify byOct26 19:34UTC. A separately approved existing-Render bridge is preferable to rushing incomplete recovery/cutover if OVH availability or acceptance is delayed. No purchase/hosting change occurred.
