#!/usr/bin/env bash
# Disposable stores only; no host ports, registry publication, private data or paid AI.
set -euo pipefail
if [[ "${1:-}" != --isolated ]]; then exec env -i HOME="$HOME" PATH="$PATH" bash "$0" --isolated "$@"; fi
shift
if [[ $# != 7 ]]; then echo 'Usage: validate_provider_state.sh LECTURE_IMAGE CHAT_IMAGE CHAT_TEST_IMAGE LECTURE_TEST_IMAGE MONGO_IMAGE QDRANT_IMAGE PG18_IMAGE' >&2; exit 2; fi
lecture_image=$1; chat_image=$2; chat_tests=$3; lecture_tests=$4; mongo_image=$5; qdrant_image=$6; pg_image=$7
for image in "$@"; do docker image inspect "$image" >/dev/null; done
prefix="edufusion-fixture-$(date -u +%Y%m%dT%H%M%S)-$$"
network="$prefix-net"
created_containers=()
cleanup() { for name in "${created_containers[@]}"; do docker rm -f "$name" >/dev/null 2>&1 || true; done; docker network rm "$network" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker network create --internal --label edufusion.disposable=true "$network" >/dev/null
for suffix in mongo qdrant chat-index lecture-state visual-state pg; do docker volume create --label edufusion.disposable=true "$prefix-$suffix" >/dev/null; done
# Retain these uniquely named synthetic volumes for evidence; no prune/down -v.
common=(--network "$network" --cap-drop ALL --security-opt no-new-privileges:true --label edufusion.disposable=true)
chat_env=(-e EDUFUSION_DISPOSABLE_FIXTURE=true -e API_ENV=production -e ALLOW_PUBLIC_REGISTRATION=false -e LEGACY_UNCATALOGUED_FILES_PUBLIC=false -e TRACE_INCLUDE_QUERY_TEXT=false -e JWT_SECRET=synthetic-only-jwt-00000000000000000000 -e CHATBOT_SERVICE_KEY=synthetic-only-service-0000000000000000 -e MONGO_URI=mongodb://mongo-fixture:27017 -e MONGO_DB_NAME=fixture_main -e UPLOADED_DB_NAME=fixture_uploaded -e RUNTIME_DB_NAME=fixture_runtime -e SESSION_BACKEND=mongo -e INDEX_BACKEND=mongo -e INDEX_CACHE_DIR=/var/lib/chatbot/index -e VECTOR_BACKEND=qdrant -e QDRANT_URL=http://qdrant-fixture:6333 -e QDRANT_PRIVATE_NETWORK=true -e QDRANT_API_KEY=synthetic-only-qdrant-000000000000000000 -e QDRANT_COLLECTION=fixture_dense -e QDRANT_COLLECTION_ALIAS=fixture_active -e QDRANT_FAIL_OPEN=false -e EMBED_API_KEY=synthetic-not-a-provider-key -e EMBED_DIMENSIONS=1024 -e CACHE_ENABLED=false -e RERANK_ENABLED=false -e RAG_MAX_INFLIGHT=1 -e ADMIN_BOOTSTRAP_ID= -e ADMIN_BOOTSTRAP_PASSWORD= -e CHAT_API_URL= -e EMBED_API_URL= -e PROMPT_WIRE_DUMP_DIR=)
start_mongo() {
  created_containers+=("$prefix-mongo")
  docker run -d --name "$prefix-mongo" --network "$network" --network-alias mongo-fixture --memory 512m --memory-swap 512m -v "$prefix-mongo:/data/db" --label edufusion.disposable=true "$mongo_image" --wiredTigerCacheSizeGB 0.25 >/dev/null
}
start_qdrant() {
  created_containers+=("$prefix-qdrant")
  docker run -d --name "$prefix-qdrant" --network "$network" --network-alias qdrant-fixture --memory 512m --memory-swap 512m -v "$prefix-qdrant:/qdrant/storage" -e QDRANT__SERVICE__API_KEY=synthetic-only-qdrant-000000000000000000 --label edufusion.disposable=true "$qdrant_image" >/dev/null
}
wait_mongo() { for n in {1..60}; do if docker exec "$prefix-mongo" mongosh --quiet --eval 'quit(db.adminCommand({ping:1}).ok ? 0 : 1)' >/dev/null 2>&1; then return; fi; sleep 2; done; return 1; }
probe_chat() {
  docker run --rm "${common[@]}" --memory 640m --memory-swap 640m --cpus 1 --read-only --tmpfs /tmp:rw,noexec,nosuid,size=128m "${chat_env[@]}" -v "$prefix-chat-index:/var/lib/chatbot/index" "$chat_tests" python tests/container_state_fixture.py "$1"
}
start_mongo; wait_mongo; start_qdrant
# Qdrant startup is checked with a bounded authenticated readiness request.
for n in {1..60}; do if docker run --rm "${common[@]}" --entrypoint python "$chat_image" -c "import requests; r=requests.get('http://qdrant-fixture:6333/readyz',headers={'api-key':'synthetic-only-qdrant-000000000000000000'},timeout=2); assert r.status_code==200" >/dev/null 2>&1; then break; fi; [[ $n != 60 ]]; sleep 2; done
probe_chat seed
created_containers+=("$prefix-chat")
docker run -d --name "$prefix-chat" --network-alias chat-fixture "${common[@]}" --memory 640m --memory-swap 640m --cpus 1 --read-only --tmpfs /tmp:rw,noexec,nosuid,size=128m "${chat_env[@]}" -v "$prefix-chat-index:/var/lib/chatbot/index" "$chat_image" >/dev/null
for n in {1..90}; do if docker exec "$prefix-chat" python -c "import urllib.request; assert urllib.request.urlopen('http://127.0.0.1:8000/ready',timeout=3).status==200" >/dev/null 2>&1; then break; fi; [[ $n != 90 ]]; sleep 2; done
docker exec "$prefix-chat" python -c "import requests; u='http://127.0.0.1:8000'; assert requests.get(u+'/live',timeout=3).status_code==200; assert requests.post(u+'/api/chat/gateway',json={'question':'synthetic'},timeout=3).status_code==401; assert requests.post(u+'/api/chat/gateway',json={'question':'synthetic'},headers={'X-Service-Key':'wrong'},timeout=3).status_code==401; assert requests.post(u+'/api/chat/gateway',json={},headers={'X-Service-Key':'synthetic-only-service-0000000000000000'},timeout=3).status_code==422; print('PASS: real production entrypoint live/ready/auth; no inference request')"
docker stop "$prefix-chat" >/dev/null
docker rm -f "$prefix-mongo" "$prefix-qdrant" >/dev/null
start_mongo; wait_mongo; start_qdrant
# Verify after replacement, not just within the original process.
for n in {1..60}; do if docker run --rm "${common[@]}" --entrypoint python "$chat_image" -c "import requests; assert requests.get('http://qdrant-fixture:6333/readyz',headers={'api-key':'synthetic-only-qdrant-000000000000000000'},timeout=2).status_code==200" >/dev/null 2>&1; then break; fi; [[ $n != 60 ]]; sleep 2; done
probe_chat verify
docker start "$prefix-chat" >/dev/null
for n in {1..90}; do if docker exec "$prefix-chat" python -c "import urllib.request; assert urllib.request.urlopen('http://127.0.0.1:8000/ready',timeout=3).status==200" >/dev/null 2>&1; then break; fi; [[ $n != 90 ]]; sleep 2; done
lecture_env=(-e GATEWAY_KEYS=synthetic-only-lecture-key-00000000000000 -e KEEPALIVE_DISABLED=true -e JOB_MAX_ACTIVE=1 -e VISUAL_NOTES_AUTO_INIT_SCHEMA=false)
docker run --rm "${common[@]}" --memory 1536m --memory-swap 1536m "${lecture_env[@]}" -v "$prefix-lecture-state:/var/lib/lecturescribe" -v "$prefix-visual-state:/var/lib/visual-notes" --entrypoint python "$lecture_image" -c "from pathlib import Path; import os; assert os.getuid()!=0; p=Path('/var/lib/lecturescribe/synthetic-permission.tmp'); p.write_text('synthetic English / عربي',encoding='utf-8'); p.replace(p.with_suffix('.txt')); p=Path('/var/lib/visual-notes/synthetic-permission.txt'); p.write_text('synthetic',encoding='utf-8'); assert Path('/app/OutputForWhisper').is_dir(); print('PASS: non-root mounted-volume writes and atomic replacement')"
created_containers+=("$prefix-lecture")
docker run -d --name "$prefix-lecture" "${common[@]}" --memory 1536m --memory-swap 1536m --cpus 1.5 --shm-size=512m "${lecture_env[@]}" -v "$prefix-lecture-state:/var/lib/lecturescribe" -v "$prefix-visual-state:/var/lib/visual-notes" "$lecture_image" >/dev/null
for n in {1..60}; do if docker exec "$prefix-lecture" python -c "import urllib.request; assert urllib.request.urlopen('http://127.0.0.1:10000/health',timeout=3).status==200" >/dev/null 2>&1; then break; fi; [[ $n != 60 ]]; sleep 2; done
docker exec "$prefix-lecture" python -c "import requests; from pathlib import Path; u='http://127.0.0.1:10000'; assert requests.get(u+'/jobs',timeout=3).status_code==401; assert requests.get(u+'/jobs',headers={'X-Gateway-Key':'wrong'},timeout=3).status_code==401; assert requests.get(u+'/jobs',headers={'X-Gateway-Key':'synthetic-only-lecture-key-00000000000000','X-Gateway-User':'fixture-owner'},timeout=3).status_code==200; assert Path('/var/lib/lecturescribe/synthetic-permission.txt').read_text(encoding='utf-8')=='synthetic English / عربي'; print('PASS: real Lecture startup/health/auth/persisted marker; no transcription')"
created_containers+=("$prefix-pg")
docker run -d --name "$prefix-pg" --network "$network" --network-alias pg-fixture --memory 512m --memory-swap 512m -v "$prefix-pg:/var/lib/postgresql" -e POSTGRES_PASSWORD=synthetic-only-pg -e POSTGRES_DB=fixture "$pg_image" >/dev/null
for n in {1..60}; do if docker exec "$prefix-pg" pg_isready -U postgres -d fixture >/dev/null; then break; fi; [[ $n != 60 ]]; sleep 2; done
docker run --rm "${common[@]}" --memory 1536m --memory-swap 1536m -e VISUAL_NOTES_AUTO_INIT_SCHEMA=true -e TEST_DATABASE_URL=postgresql://postgres:synthetic-only-pg@pg-fixture/fixture "$lecture_tests" python -m pytest -q -p no:cacheprovider tests/test_visual_notes_new_lectures.py
docker run --rm "${common[@]}" --memory 512m -e VISUAL_NOTES_AUTO_INIT_SCHEMA=false -e PGOPTIONS='-c default_transaction_read_only=on' "$lecture_tests" python -c "from visual_notes.store import Store; s=Store('postgresql://postgres:synthetic-only-pg@pg-fixture/fixture'); assert s.conn.execute('SHOW default_transaction_read_only').fetchone()[0]=='on'; s.close(); print('PASS: prepared PG18 schema opened read-only')"
for name in "$prefix-chat" "$prefix-lecture" "$prefix-mongo" "$prefix-qdrant" "$prefix-pg"; do
  docker stats --no-stream --format '{{.Name}} {{.MemUsage}} {{.CPUPerc}} {{.PIDs}}' "$name"
  docker exec "$name" sh -c 'test ! -f /sys/fs/cgroup/memory.peak || cat /sys/fs/cgroup/memory.peak; test ! -f /sys/fs/cgroup/memory.events || cat /sys/fs/cgroup/memory.events'
  docker inspect --format '{{.Name}} OOMKilled={{.State.OOMKilled}}' "$name"
done
echo "PASS: disposable state/startup contract. Retained synthetic volume prefix: $prefix"
