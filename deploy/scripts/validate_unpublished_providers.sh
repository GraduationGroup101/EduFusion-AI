#!/usr/bin/env bash
# Local disposable validation only. No registry push, hosted provider calls or job submission.
set -euo pipefail
if [[ "${1:-}" != --isolated ]]; then
  exec env -i HOME="$HOME" PATH="$PATH" bash "$0" --isolated "$@"
fi
shift
if [[ $# != 2 ]]; then echo 'Usage: validate_unpublished_providers.sh LECTURE_FILTERED_CONTEXT CHAT_FILTERED_CONTEXT' >&2; exit 2; fi
lecture_context=$(realpath "$1")
chat_context=$(realpath "$2")
for context in "$lecture_context" "$chat_context"; do
  [[ -f "$context/Dockerfile.dokploy.dockerignore" && -f "$context/Dockerfile.dokploy" ]]
  if find "$context" -type f \( -name '.env' -o -name '*.age' -o -name 'identity.txt' -o -name '*.dump' -o -name '*.sqlite' \) -print -quit | grep -q .; then echo 'Private material in validation context; refusing' >&2; exit 2; fi
done
docker info >/dev/null
docker build -f "$lecture_context/Dockerfile.dokploy" -t lecture-local-fixture "$lecture_context"
docker build --build-arg LECTURE_TEST_IMAGE=lecture-local-fixture -f "$lecture_context/Dockerfile.dokploy.tests" -t lecture-tests-local-fixture "$lecture_context"
docker run --rm --network none --memory 1536m --memory-swap 1536m --cpus 1.5 --shm-size=512m --cap-drop ALL --security-opt no-new-privileges:true --entrypoint python lecture-local-fixture -c "from visual_notes.export_pdf import ChromeSession; c=ChromeSession(); c.__enter__(); assert c.evaluate('1+1')==2; c.__exit__(None,None,None)"
docker run --rm --network none --memory 1536m --memory-swap 1536m --cap-drop ALL --security-opt no-new-privileges:true lecture-tests-local-fixture python -m pytest -q -p no:cacheprovider tests/test_runtime_paths.py tests/test_store_startup_policy.py tests/test_api_contract.py tests/test_api_rate_limit.py tests/test_api_pipeline_integration.py
docker run --rm --memory 1536m --memory-swap 1536m --cpus 1.5 --shm-size=512m --cap-drop ALL --security-opt no-new-privileges:true lecture-tests-local-fixture python -m pytest -q -p no:cacheprovider tests/test_visual_notes_phase5_review.py tests/test_visual_notes_languages.py
docker build -f "$chat_context/Dockerfile.dokploy" -t chat-local-fixture "$chat_context"
docker build --build-arg TEST_IMAGE=chat-local-fixture -f "$chat_context/Dockerfile.container-tests" -t chat-tests-local-fixture "$chat_context"
docker run --rm --network none --memory 640m --memory-swap 640m --cpus 1 --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true -e API_ENV=testing -e SESSION_BACKEND=memory -e INDEX_BACKEND=disk -e INDEX_CACHE_DIR=/tmp/index -e CACHE_ENABLED=false -e JWT_SECRET=synthetic-local-only-key-0000000000000 chat-tests-local-fixture python -m pytest -q -p no:cacheprovider tests/test_gateway_service_auth.py
# Two complete browser-suite runs are independent reliability samples, never retries to waive failure.
for attempt in 1 2; do
  docker run --rm --memory 1536m --memory-swap 1536m --cpus 1.5 --shm-size=512m --cap-drop ALL --security-opt no-new-privileges:true lecture-tests-local-fixture sh -c 'python tests/run_browser_suite.py -q -p no:cacheprovider tests/test_browser_readiness_diagnostics.py tests/test_visual_notes_languages.py tests/test_visual_notes_phase5.py tests/test_visual_notes_phase5_review.py tests/test_browser_launch_diagnostics.py -rs -W error::pytest.PytestUnhandledThreadExceptionWarning; result=$?; printf "memory.peak(bytes): "; cat /sys/fs/cgroup/memory.peak; cat /sys/fs/cgroup/memory.events; exit "$result"'
done
docker run --rm --network none --memory 1536m --entrypoint python lecture-local-fixture -m pip check
docker run --rm --network none --memory 640m --entrypoint python chat-local-fixture -m pip check
docker image inspect --format '{{.RepoTags}} {{.Size}}' lecture-local-fixture chat-local-fixture
# Tests above make no paid AI calls. PDF tests use public CDN assets only.
echo 'PASS: unpublished-provider synthetic validation; run validate_provider_state.sh next; target proxy/recovery acceptance remains separate'
