#!/usr/bin/env python3
"""Root-owned staging image promotion; no ordinary Dokploy Reload.

Configuration, token broker, baseline specs and this program must be installed
outside application checkouts and writable only by root. No repository script
is ever executed on the host; a fixed Dockerfile is built by BuildKit without
runtime secrets. The caller must install a reviewed policy before enabling it.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import http.client
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import socket
import stat
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request


SHA = re.compile(r"^[0-9a-f]{40}$")
IMAGE = re.compile(r"^sha256:[0-9a-f]{64}$")
REPOSITORY = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
MAX_ARCHIVE = 96 * 1024 * 1024
MAX_EXPANDED = 512 * 1024 * 1024
MAX_FILES = 16000


class ReleaseDenied(RuntimeError):
    """Safe, fixed operational classification, never raw provider diagnostics."""


def fail(message):
    raise ReleaseDenied(message)


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def spec_digest(spec):
    value = copy.deepcopy(spec)
    value["TaskTemplate"]["ContainerSpec"]["Image"] = "<immutable-image>"
    return hashlib.sha256(canonical(value).encode()).hexdigest()


def image_only_spec(spec, image):
    if not IMAGE.fullmatch(image):
        fail("candidate_image_not_immutable")
    new = copy.deepcopy(spec)
    new["TaskTemplate"]["ContainerSpec"]["Image"] = image
    if spec_digest(new) != spec_digest(spec):
        fail("unexpected_service_change")
    return new


def private_json(path, value, *, exclusive=False):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    flags = os.O_WRONLY | os.O_CREAT | (os.O_EXCL if exclusive else os.O_TRUNC)
    fd = os.open(path, flags, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        json.dump(value, handle, sort_keys=True)
        handle.flush()
        os.fsync(handle.fileno())


def root_owned(path):
    """Reject writable, group-accessible, symlinked secret/controller files."""
    path = Path(path)
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_uid != 0 or info.st_mode & 0o022:
        fail("unsafe_root_policy_file")
    return path


def command(argv, *, timeout=30, input=None, cwd=None):
    # Capture both streams: subprocess errors may contain secret-bearing config.
    result = subprocess.run(argv, input=input, cwd=cwd, text=True,
                            capture_output=True, timeout=timeout, check=False)
    if result.returncode:
        fail("bounded_command_failed")
    return result.stdout.strip()


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class GitHub:
    def __init__(self, repo, token):
        if not REPOSITORY.fullmatch(repo):
            fail("unreviewed_repository")
        self.repo = repo
        self._token = token
        self.opener = urllib.request.build_opener(NoRedirect())

    def json(self, suffix):
        request = urllib.request.Request("https://api.github.com/repos/" + self.repo + suffix,
                                        headers={"Authorization": "Bearer " + self._token,
                                                 "Accept": "application/vnd.github+json",
                                                 "X-GitHub-Api-Version": "2022-11-28",
                                                 "User-Agent": "EduFusion-Staging-Controller"})
        with self.opener.open(request, timeout=20) as response:
            body = response.read(8 * 1024 * 1024 + 1)
            if len(body) > 8 * 1024 * 1024:
                fail("github_metadata_too_large")
            return json.loads(body)

    def branch_sha(self, branch):
        result = self.json("/branches/" + urllib.parse.quote(branch, safe=""))
        sha = result["commit"]["sha"]
        if not SHA.fullmatch(sha):
            fail("github_invalid_commit")
        return sha

    def archive(self, sha):
        if not SHA.fullmatch(sha):
            fail("invalid_archive_commit")
        request = urllib.request.Request("https://api.github.com/repos/" + self.repo + "/tarball/" + sha,
                                        headers={"Authorization": "Bearer " + self._token,
                                                 "User-Agent": "EduFusion-Staging-Controller"})
        try:
            response = self.opener.open(request, timeout=20)
        except urllib.error.HTTPError as error:
            if error.code not in (301, 302, 303, 307, 308):
                fail("github_archive_unavailable")
            destination = error.headers.get("Location", "")
            parsed = urllib.parse.urlsplit(destination)
            # Codeload's opaque redirect authorizes this exact archive. Never
            # forward the app bearer token to a different host or follow again.
            if parsed.scheme != "https" or parsed.hostname != "codeload.github.com" or parsed.username or parsed.password:
                fail("unsafe_archive_redirect")
            response = self.opener.open(urllib.request.Request(destination, headers={
                "User-Agent": "EduFusion-Staging-Controller"}), timeout=40)
        with response:
            body = response.read(MAX_ARCHIVE + 1)
        if len(body) > MAX_ARCHIVE:
            fail("archive_compressed_limit")
        return body


def trusted_ci(runs, repo, sha, branch, workflow_path):
    """Only the latest same-SHA push run of an exact workflow is authoritative."""
    candidates = [r for r in runs
                  if r.get("head_repository", {}).get("full_name", "").lower() == repo.lower()
                  and r.get("head_sha") == sha and r.get("head_branch") == branch
                  and r.get("path") == workflow_path and r.get("event") == "push"]
    if not candidates:
        return False
    latest = max(candidates, key=lambda r: (r.get("run_number", 0), r.get("run_attempt", 1)))
    return latest.get("status") == "completed" and latest.get("conclusion") == "success"


def ci_ready(github, policy, sha):
    for filename in policy["workflows"]:
        result = github.json("/actions/workflows/" + urllib.parse.quote(filename, safe="")
                             + "/runs?head_sha=" + sha + "&per_page=100")
        if not trusted_ci(result["workflow_runs"], policy["repository"], sha,
                          policy["branch"], ".github/workflows/" + filename):
            return False
    return True


def check_ci(github, policy, sha):
    if not ci_ready(github, policy, sha):
        fail("exact_main_commit_ci_not_successful")


def extract_archive(raw, destination):
    """Do not let a repository archive write links/devices or escape its root."""
    destination = Path(destination)
    used, total, count, root = set(), 0, 0, None
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as archive:
        for member in archive:
            count += 1
            if count > MAX_FILES:
                fail("archive_file_count_limit")
            path = PurePosixPath(member.name)
            if path.is_absolute() or ".." in path.parts or not path.parts:
                fail("unsafe_archive_path")
            if root is None:
                root = path.parts[0]
            if path.parts[0] != root:
                fail("archive_multiple_roots")
            relative = Path(*path.parts[1:])
            if relative == Path("."):
                continue
            key = str(relative)
            if key in used:
                fail("archive_duplicate_path")
            used.add(key)
            target = destination / relative
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            if not member.isfile() or member.size < 0:
                fail("archive_links_or_devices_denied")
            total += member.size
            if total > MAX_EXPANDED:
                fail("archive_expanded_limit")
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(member) as source, target.open("xb") as output:
                while True:
                    block = source.read(65536)
                    if not block:
                        break
                    output.write(block)
            target.chmod(0o755 if member.mode & 0o111 else 0o644)
    # The root controller uses umask 0077 for host custody. Build context
    # directories must nevertheless be traversable after Docker COPY by the
    # image's non-root runtime user. The outer temporary root stays private.
    for directory in destination.rglob("*"):
        if directory.is_dir():
            directory.chmod(0o755)


class DockerSocket(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(25)
        self.sock.connect("/var/run/docker.sock")


class Docker:
    def api(self, method, path, body=None):
        connection = DockerSocket("localhost")
        try:
            connection.request(method, "/v1.56" + path,
                               body=None if body is None else canonical(body),
                               headers={"Content-Type": "application/json"})
            response = connection.getresponse()
            raw = response.read(8 * 1024 * 1024 + 1)
            if response.status >= 300 or len(raw) > 8 * 1024 * 1024:
                fail("docker_api_failed")
            return json.loads(raw) if raw else None
        finally:
            connection.close()

    def image(self, image):
        result = self.api("GET", "/images/" + urllib.parse.quote(image, safe="") + "/json")
        if not IMAGE.fullmatch(result["Id"]):
            fail("image_identity_invalid")
        return result

    def service(self, name):
        return self.api("GET", "/services/" + urllib.parse.quote(name, safe=""))

    def update(self, service, spec):
        return self.api("POST", "/services/" + service["ID"] + "/update?version=" + str(service["Version"]["Index"]), spec)


def image_provenance(image, policy, sha):
    config = image.get("Config", {})
    if config.get("Labels", {}).get("org.opencontainers.image.revision") != sha:
        fail("candidate_revision_mismatch")
    user = config.get("User", "")
    if not user or user.split(":")[0] in ("0", "root"):
        fail("candidate_root_user_denied")
    if policy.get("user") and user != policy["user"]:
        fail("candidate_user_mismatch")


def ensure_quiet_lecture(docker, policy):
    if not policy.get("lecture"):
        return
    # Controller does not import or run application modules on the host. The
    # pure read-only probe is a fixed admin-approved command inside this image.
    service = docker.service(policy["service"])
    image = docker.image(service["Spec"]["TaskTemplate"]["ContainerSpec"]["Image"])
    runtime = current_runtime(docker, policy, image["Id"])
    if runtime is None:
        fail("lecture_runtime_missing")
    command(["docker", "exec", runtime["Id"]] + policy["idle_probe"], timeout=15)


def running_runtimes(docker, policy):
    items = docker.api("GET", "/containers/json?filters=" + urllib.parse.quote(canonical({
        "label": ["com.docker.swarm.service.name=" + policy["service"]]}), safe=""))
    running = []
    for row in items:
        item = docker.api("GET", "/containers/" + row["Id"] + "/json")
        if item.get("State", {}).get("Running"):
            running.append(item)
    return running


def current_runtime(docker, policy, image_id):
    for item in running_runtimes(docker, policy):
        if item["Image"] == image_id:
            return item
    return None


def converged_runtime(docker, policy, image_id, *, allow_rollback_completed=False, cold_start=False):
    """A healthy early task is insufficient while Swarm still monitors an update."""
    service = docker.service(policy["service"])
    spec = service["Spec"]
    allowed_states = ("completed", "rollback_completed") if allow_rollback_completed else ("completed",)
    # An explicit zero-to-one cold start need not create a Swarm UpdateStatus.
    # Rolling promotion callers still require completed monitoring by default.
    if cold_start:
        allowed_states += (None,)
    if ((service.get("UpdateStatus") or {}).get("State") not in allowed_states
            or spec.get("Name") != policy["service"]
            or spec.get("Mode", {}).get("Replicated", {}).get("Replicas") != 1
            or spec["TaskTemplate"]["ContainerSpec"]["Image"] != image_id):
        return None
    tasks = docker.api("GET", "/tasks?filters=" + urllib.parse.quote(canonical({
        "service": [service["ID"]]}), safe=""))
    desired = [task for task in tasks if task.get("DesiredState") == "running"]
    active = [task for task in tasks if task.get("Status", {}).get("State")
              in ("preparing", "ready", "starting", "running")]
    if (len(desired) != 1 or len(active) != 1 or desired[0]["ID"] != active[0]["ID"]
            or desired[0].get("Status", {}).get("State") != "running"
            or desired[0].get("Spec", {}).get("ContainerSpec", {}).get("Image") != image_id):
        return None
    running = running_runtimes(docker, policy)
    if len(running) != 1:
        return None
    runtime = running[0]
    task_container = desired[0]["Status"].get("ContainerStatus", {}).get("ContainerID")
    if runtime["Image"] != image_id or runtime["Id"] != task_container:
        return None
    return runtime


def health_wait(docker, policy, image_id, deadline=150, *, allow_rollback_completed=False, cold_start=False):
    end = time.monotonic() + deadline
    consecutive = 0
    while time.monotonic() < end:
        runtime = converged_runtime(docker, policy, image_id,
                                    allow_rollback_completed=allow_rollback_completed, cold_start=cold_start)
        ok = False
        if runtime and not runtime["State"].get("OOMKilled"):
            health = runtime["State"].get("Health", {}).get("Status")
            if health == "healthy":
                result = subprocess.run(["docker", "exec", runtime["Id"]] + policy["smoke"],
                                        capture_output=True, timeout=15)
                ok = result.returncode == 0
        consecutive = consecutive + 1 if ok else 0
        if consecutive >= 3:
            return runtime
        time.sleep(3)
    fail("candidate_health_smoke_failed")


def validate_service(current, policy, baseline):
    spec = current["Spec"]
    if spec.get("Name") != policy["service"] or "staging" not in spec.get("Name", ""):
        fail("staging_service_identity_mismatch")
    if spec.get("Mode", {}).get("Replicated", {}).get("Replicas") != 1:
        fail("unexpected_runtime_replicas")
    if (current.get("UpdateStatus") or {}).get("State") not in (None, "completed", "rollback_completed"):
        fail("conflicting_service_update")
    if spec_digest(spec) != baseline["spec_digest"]:
        fail("staging_configuration_drift")


def promote_swarm(docker, policy, image_id, sha, baseline, receipt_dir, *, fresh_check):
    """The only mutation is ContainerSpec.Image, and failure restores its old spec."""
    service = docker.service(policy["service"])
    validate_service(service, policy, baseline)
    ensure_quiet_lecture(docker, policy)
    old_spec = copy.deepcopy(service["Spec"])
    old_image = old_spec["TaskTemplate"]["ContainerSpec"]["Image"]
    docker.image(old_image)  # Refuse activation without the rollback image.
    next_spec = image_only_spec(old_spec, image_id)
    private_json(receipt_dir / "previous-service.json", service, exclusive=True)
    fresh_check()
    if policy.get("backend_migrations"):
        from backend_migrations import prepare_backend, MigrationDenied
        try:
            prepare_backend(docker, policy, image_id, sha, receipt_dir, ops=sys.modules[__name__])
        except MigrationDenied as error:
            fail(str(error))
        # Backup/rehearsal takes time. Revalidate branch, CI and service before
        # the image update; a schema expansion remains rollback compatible.
        fresh_check()
        if docker.service(policy["service"])["Spec"] != old_spec:
            fail("backend_service_changed_during_migration")
    try:
        # A transport failure can occur after Docker has accepted the update.
        # Inspect current state and recover even when this call itself raises.
        docker.update(service, next_spec)
        after = docker.service(policy["service"])
        if after["Spec"] != next_spec:
            fail("post_update_spec_mismatch")
        runtime = health_wait(docker, policy, image_id)
        if docker.service(policy["service"])["Spec"] != next_spec:
            fail("post_health_spec_mismatch")
        if policy.get("public_smoke"):
            command(policy["public_smoke"], timeout=30)
        # fixed pin writer is reviewed/root-owned and updates only this known
        # Dokploy application's saved image, never Reload or replicas.
        command(policy["pin_writer"] + [image_id], timeout=20)
        private_json(receipt_dir / "receipt.json", {"status": "accepted", "commit": sha,
                     "image": image_id, "previous_image": old_image,
                     "container_id": runtime["Id"], "service": policy["service"],
                     "health_and_smoke": True, "only_service_change": "image"})
    except Exception:
        latest = docker.service(policy["service"])
        latest_image = latest["Spec"]["TaskTemplate"]["ContainerSpec"]["Image"]
        if (spec_digest(latest["Spec"]) != spec_digest(next_spec)
                or latest_image not in (old_image, image_id)):
            private_json(receipt_dir / "failure.json", {"status": "rollback_blocked_configuration_drift"})
            fail("rollback_blocked_configuration_drift")
        if latest["Spec"] != old_spec:
            docker.update(latest, old_spec)
        health_wait(docker, policy, docker.image(old_image)["Id"], allow_rollback_completed=True)
        command(policy["pin_writer"] + [docker.image(old_image)["Id"]], timeout=20)
        private_json(receipt_dir / "failure.json", {"status": "candidate_failed_rollback_verified",
                     "failed_image": image_id, "restored_image": old_image, "commit": sha})
        fail("candidate_failed_rollback_verified")


def load_policy(path):
    root_owned(path)
    policy = json.loads(Path(path).read_text())
    if policy.get("environment") != "staging" or policy.get("version") != 1:
        fail("policy_not_staging_v1")
    for name, item in policy["targets"].items():
        if not re.fullmatch(r"[a-z][a-z0-9-]{1,30}", name) or not REPOSITORY.fullmatch(item["repository"]):
            fail("invalid_target_policy")
        for field in ("context", "dockerfile"):
            p = PurePosixPath(item[field])
            if p.is_absolute() or ".." in p.parts:
                fail("unsafe_build_policy")
        if item.get("enabled") and (name == "lecture" or item.get("lecture")):
            from lecture_snapshot import policy_supported
            if not policy_supported(item):
                fail("lecture_snapshot_lifecycle_unavailable")
        if item.get("enabled") and not item.get("legacy_connections_safe"):
            fail("legacy_deployment_gate_closed")
        if name == "backend" and item.get("enabled") and item.get("backend_migrations") != "postgres-auth-v1":
            fail("backend_migration_adapter_required")
    return policy


def compose_digest(text, image):
    if not IMAGE.fullmatch(image) or text.count(image) != 1:
        fail("compose_exact_image_binding_missing")
    return hashlib.sha256(text.replace(image, "<immutable-image>").encode()).hexdigest()


def container_health_wait(name, image_id, smoke, deadline=150):
    end = time.monotonic() + deadline
    consecutive = 0
    while time.monotonic() < end:
        current = json.loads(command(["docker", "inspect", name], timeout=10))[0]
        state = current.get("State", {})
        ok = (current["Image"] == image_id and state.get("Running") is True
              and state.get("Health", {}).get("Status") == "healthy" and not state.get("OOMKilled"))
        if ok:
            probe = subprocess.run(["docker", "exec", name] + smoke, capture_output=True, timeout=15)
            ok = probe.returncode == 0
        consecutive = consecutive + 1 if ok else 0
        if consecutive >= 3:
            return current
        time.sleep(3)
    fail("compose_health_smoke_failed")


def same_container_settings(before, after):
    for key in ("ReadonlyRootfs", "CapDrop", "CapAdd", "SecurityOpt", "Memory", "MemorySwap",
                "NanoCpus", "PidsLimit", "PortBindings", "Binds", "Tmpfs", "Privileged"):
        if before["HostConfig"].get(key) != after["HostConfig"].get(key):
            fail("compose_security_or_storage_drift")
    if dict(x.split("=", 1) for x in before["Config"].get("Env", [])) != dict(x.split("=", 1) for x in after["Config"].get("Env", [])):
        fail("compose_identity_or_environment_drift")
    for key in ("User",):
        if before["Config"].get(key) != after["Config"].get(key):
            fail("compose_identity_or_environment_drift")
    if set(before["NetworkSettings"]["Networks"]) != set(after["NetworkSettings"]["Networks"]):
        fail("compose_network_drift")


def promote_compose(docker, policy, image_id, sha, baseline, receipt_dir, *, fresh_check):
    path = root_owned(policy["compose_file"])
    before = json.loads(command(["docker", "inspect", policy["container"]], timeout=10))[0]
    old_image = before["Image"]
    docker.image(old_image)
    previous = path.read_text()
    if compose_digest(previous, old_image) != baseline["compose_digest"]:
        fail("compose_configuration_drift")
    stores = {name: json.loads(command(["docker", "inspect", name], timeout=10))[0]["Id"]
              for name in policy["storage_containers"]}
    private_json(receipt_dir / "previous-container.json", before, exclusive=True)
    rollback_path = receipt_dir / "previous-compose.yaml"
    fd = os.open(rollback_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, "w") as handle:
        handle.write(previous)
    new = previous.replace(old_image, image_id)
    command_base = ["docker", "compose", "-f", str(path), "-p", policy["project"]]
    fresh_check()
    try:
        path.write_text(new)
        path.chmod(0o600)
        command(command_base + ["config", "--quiet"], timeout=15)
        command(command_base + ["up", "-d", "--no-deps", policy["compose_service"]], timeout=60)
        after = container_health_wait(policy["container"], image_id, policy["smoke"])
        same_container_settings(before, after)
        for name, original_id in stores.items():
            if json.loads(command(["docker", "inspect", name], timeout=10))[0]["Id"] != original_id:
                fail("storage_container_replaced")
        if policy.get("public_smoke"):
            command(policy["public_smoke"], timeout=30)
        command(policy["pin_writer"] + [image_id], timeout=20)
        private_json(receipt_dir / "receipt.json", {"status": "accepted", "commit": sha,
                     "image": image_id, "previous_image": old_image,
                     "container_id": after["Id"], "storage_containers_preserved": True})
    except Exception:
        if path.read_text() != new:
            fail("compose_rollback_blocked_file_drift")
        path.write_text(previous)
        path.chmod(0o600)
        command(command_base + ["up", "-d", "--no-deps", policy["compose_service"]], timeout=60)
        container_health_wait(policy["container"], old_image, policy["smoke"])
        command(policy["pin_writer"] + [old_image], timeout=20)
        private_json(receipt_dir / "failure.json", {"status": "candidate_failed_rollback_verified",
                     "failed_image": image_id, "restored_image": old_image, "commit": sha})
        fail("candidate_failed_rollback_verified")


def load_baseline(name, global_policy):
    path = Path(global_policy["baseline_directory"]) / (name + ".json")
    root_owned(path)
    return json.loads(path.read_text())


def verify_accepted_runtime(docker, target, image_id, sha, baseline):
    """Audit an accepted SHA without rebuilding, re-pinning or changing services."""
    if not isinstance(image_id, str) or not IMAGE.fullmatch(image_id):
        fail("accepted_image_identity_invalid")
    image = docker.image(image_id)
    if image["Id"] != image_id:
        fail("accepted_runtime_image_drift")
    image_provenance(image, target, sha)
    if target["kind"] == "swarm":
        current = docker.service(target["service"])
        validate_service(current, target, baseline)
        if current["Spec"]["TaskTemplate"]["ContainerSpec"]["Image"] != image_id:
            fail("accepted_runtime_image_drift")
        if target.get("lecture"):
            runtime = health_wait(docker, target, image_id, deadline=15, cold_start=True)
        else:
            runtime = health_wait(docker, target, image_id, deadline=15)
        current = docker.service(target["service"])
        validate_service(current, target, baseline)
        if current["Spec"]["TaskTemplate"]["ContainerSpec"]["Image"] != image_id:
            fail("accepted_runtime_image_drift")
    else:
        path = root_owned(target["compose_file"])
        if compose_digest(path.read_text(), image_id) != baseline["compose_digest"]:
            fail("compose_configuration_drift")
        runtime = container_health_wait(target["container"], image_id, target["smoke"], deadline=15)
    if target.get("public_smoke"):
        command(target["public_smoke"], timeout=30)
    return runtime


def process_target(name, target, global_policy):
    if not target.get("enabled"):
        return {"target": name, "status": "disabled_gate"}
    if target.get("kind") not in ("swarm", "compose"):
        return {"target": name, "status": "adapter_not_enabled"}
    token = command(global_policy["token_broker"] + [target["repository"]], timeout=30)
    if not token or "\n" in token or len(token) > 2000:
        fail("token_broker_invalid_response")
    github = GitHub(target["repository"], token)
    sha = github.branch_sha(target["branch"])
    state = Path(global_policy["state_directory"])
    last = state / (name + "-accepted.json")
    if last.exists():
        root_owned(last)
        accepted = json.loads(last.read_text())
        if accepted.get("commit") == sha:
            image_id = accepted.get("image")
            verify_accepted_runtime(Docker(), target, image_id, sha, load_baseline(name, global_policy))
            return {"target": name, "status": "unchanged", "commit": sha,
                    "image": image_id, "runtime_and_baseline_verified": True}
    # Pending/failed CI is not a deployment failure. Leave this SHA unattempted
    # so the timer can recheck and independent repositories can proceed now.
    if not ci_ready(github, target, sha):
        return {"target": name, "status": "waiting_for_ci", "commit": sha}
    attempt = state / "attempts" / name / sha
    if attempt.exists():
        fail("previous_commit_attempt_requires_review")
    if os.getloadavg()[0] > (os.cpu_count() or 1) * 1.5:
        fail("host_scheduling_pressure")
    attempt.mkdir(parents=True, mode=0o700)
    private_json(attempt / "attempt.json", {"target": name, "commit": sha, "automatic_retry": False})
    with tempfile.TemporaryDirectory(prefix=name + "-", dir=global_policy["build_directory"]) as temporary:
        extract_archive(github.archive(sha), temporary)
        source = Path(temporary)
        context = source / target["context"]
        dockerfile = source / target["dockerfile"]
        if not context.is_dir() or not dockerfile.is_file() or dockerfile.is_symlink():
            fail("build_paths_missing")
        tag = "edufusion-staging-controller/" + name + ":" + sha
        # No runtime env, SSH socket, cloud key, Docker socket or secrets passed.
        # Store private build output only; do not emit repository-controlled text.
        result = subprocess.run(["docker", "build", "--build-arg", "SOURCE_REVISION=" + sha,
                                 "--label", "org.opencontainers.image.revision=" + sha,
                                 "-f", str(dockerfile), "-t", tag, str(context)],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                timeout=600 if target.get("lecture") else 1200)
        output = attempt / "build.log"
        output.write_bytes(result.stdout)
        output.chmod(0o600)
        if result.returncode:
            fail("candidate_build_failed")
    docker = Docker()
    image = docker.image(tag)
    image_provenance(image, target, sha)
    baseline = load_baseline(name, global_policy)
    def fresh_check():
        if github.branch_sha(target["branch"]) != sha:
            fail("source_advanced_before_activation")
        check_ci(github, target, sha)
    if target.get("lecture"):
        from lecture_snapshot import promote_lecture
        promote_lecture(docker, target, image["Id"], sha, baseline, attempt,
                        fresh_check=fresh_check, ops=sys.modules[__name__])
    else:
        promote = promote_swarm if target["kind"] == "swarm" else promote_compose
        promote(docker, target, image["Id"], sha, baseline, attempt, fresh_check=fresh_check)
    private_json(last, {"commit": sha, "image": image["Id"], "accepted_at": int(time.time())})
    return {"target": name, "status": "accepted", "commit": sha, "image": image["Id"]}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--policy", default="/etc/edufusion-staging-cicd/policy.json")
    parser.add_argument("--target")
    parser.add_argument("--capture-baseline", action="store_true")
    args = parser.parse_args()
    if os.geteuid() != 0:
        fail("root_controller_required")
    os.umask(0o077)
    policy = load_policy(args.policy)
    import fcntl
    lock_file = os.open(policy["global_lock"], os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    lock_info = os.fstat(lock_file)
    if lock_info.st_uid != 0 or not stat.S_ISREG(lock_info.st_mode):
        fail("unsafe_global_release_lock")
    try:
        fcntl.flock(lock_file, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        print(canonical({"status": "another_staging_release_active"}))
        return
    names = [args.target] if args.target else list(policy["targets"])
    for name in names:
        target = policy["targets"][name]
        if args.capture_baseline:
            if not args.target:
                fail("one_explicit_baseline_required")
            if target["kind"] == "swarm":
                service = Docker().service(target["service"])
                if service["Spec"]["Name"] != target["service"] or "staging" not in target["service"]:
                    fail("baseline_service_identity_mismatch")
                baseline = {"spec_digest": spec_digest(service["Spec"]), "service": target["service"]}
            elif target["kind"] == "compose" and target["container"] == "edufusion-staging-chatbot":
                current = json.loads(command(["docker", "inspect", target["container"]], timeout=10))[0]
                baseline = {"compose_digest": compose_digest(root_owned(target["compose_file"]).read_text(), current["Image"])}
            else:
                fail("unreviewed_baseline_adapter")
            private_json(Path(policy["baseline_directory"]) / (name + ".json"),
                         baseline, exclusive=True)
            print(canonical({"target": name, "baseline_captured": True}))
            continue
        try:
            print(canonical(process_target(name, target, policy)), flush=True)
        except Exception as error:
            message = str(error) if isinstance(error, ReleaseDenied) else type(error).__name__
            print(canonical({"target": name, "status": "blocked", "reason": message}), flush=True)
            # Fail the unit. Do not continue deploying dependent peers after an
            # unresolved failure, and do not retry the same attempted commit.
            raise SystemExit(1)


if __name__ == "__main__":
    try:
        main()
    except ReleaseDenied as error:
        print(canonical({"status": "blocked", "reason": str(error)}))
        raise SystemExit(1)
