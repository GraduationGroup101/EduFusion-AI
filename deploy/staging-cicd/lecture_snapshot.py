"""Cold, single-writer LectureScribe release preparation and recovery.

Only the guarded root controller calls this module, while holding its global
release lock. Existing data is never restored, deleted, migrated or mounted in
compatibility containers. Their read-only mounts are separate snapshot copies.
"""
from __future__ import annotations

import copy
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import signal
import stat
import tarfile
import tempfile
import time
import urllib.parse
import uuid

ADAPTER = "lecture-cold-volume-v1"
SERVICE = "edufusion-staginglecture-o3not2"
VOLUME = "edufusion-staging-lecturescribe-state"
DATA = "/var/lib/lecturescribe"
MARKER = ".deployment-drain"
SYNTHETIC_KEY = "synthetic-compatibility-key-" * 3
MAX_BYTES = 2 * 1024 ** 3
MAX_FILES = 50000
DRAIN_SECONDS = 60
STOP_SECONDS = 90
SNAPSHOT_SECONDS = 150
COMPAT_SECONDS = 45

DRAIN_PROBE = """import json,os,urllib.request
key=next(k.strip() for k in os.environ['GATEWAY_KEYS'].split(',') if k.strip())
request=urllib.request.Request('http://127.0.0.1:'+os.getenv('PORT','8000')+'/internal/deployment/status',headers={'X-Gateway-Key':key})
with urllib.request.urlopen(request,timeout=5) as response: result=json.load(response)
assert result.get('drain_supported') is True
print(json.dumps({k:result[k] for k in ('drain_supported','draining','active_jobs','queued_jobs','running_jobs','pending_callbacks','callback_deliveries')}))
"""

# Importing api does not run FastAPI lifespan or start queued work/callbacks.
# Both the runtime gate and network namespace independently deny provider use.
COMPAT_PROBE = """import json,pathlib
root=pathlib.Path('/var/lib/lecturescribe')
raw=json.loads((root/'jobs.json').read_text()); assert isinstance(raw['jobs'],dict)
import api
assert api.JOBS_FILE == root/'jobs.json'
assert set(api.jobs)==set(raw['jobs'])
assert api.job_callbacks=={k:[tuple(v) for v in values] for k,values in raw.get('callbacks',{}).items() if values}
for jid,job in api.jobs.items():
 if job.get('status')!='completed': continue
 for kind,key in [('raw','raw_transcript_path'),('cleaned','cleaned_transcript_path')]:
  value=(job.get('result') or {}).get(key)
  if value:
   path=pathlib.Path(value); assert path.is_absolute() and path.resolve().is_relative_to(root)
   assert api.get_transcript(jid,kind).status_code==200
import MainCode_FasterWhisper as pipeline
cache=root/'transcript_cache.json'
if cache.exists():
 expected=json.loads(cache.read_text()); actual=pipeline.load_transcript_cache()
 assert isinstance(expected,dict) and isinstance(actual,dict)
 assert actual.get('videos',{})==expected.get('videos',{})
"""


def policy_supported(policy):
    return (policy.get("kind") == "swarm" and policy.get("lecture") is True
            and policy.get("service") == SERVICE and policy.get("user") == "10001:10001"
            and policy.get("snapshot_adapter") == ADAPTER)


def safe_reason(error, ops):
    value = str(error) if isinstance(error, ops.ReleaseDenied) else type(error).__name__
    return value if re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,100}", value) else type(error).__name__


def owned_spec(spec, original, candidate):
    """Only our two immutable images and the 0/1 maintenance transition are ours."""
    value = copy.deepcopy(spec)
    image = value.get("TaskTemplate", {}).get("ContainerSpec", {}).get("Image")
    replicas = value.get("Mode", {}).get("Replicated", {}).get("Replicas")
    if image not in (original["TaskTemplate"]["ContainerSpec"]["Image"], candidate) or replicas not in (0, 1):
        return False
    value["TaskTemplate"]["ContainerSpec"]["Image"] = original["TaskTemplate"]["ContainerSpec"]["Image"]
    value["Mode"]["Replicated"]["Replicas"] = 1
    return value == original


def stopped_spec(original, image=None):
    value = copy.deepcopy(original)
    value["Mode"]["Replicated"]["Replicas"] = 0
    if image is not None:
        value["TaskTemplate"]["ContainerSpec"]["Image"] = image
    return value


def assert_hardened(spec, ops):
    cs = spec["TaskTemplate"]["ContainerSpec"]
    state_mounts = [m for m in cs.get("Mounts", []) if m.get("Target") == DATA]
    if (cs.get("User") != "10001:10001" or not cs.get("ReadOnly")
            or "ALL" not in cs.get("CapabilityDrop", [])
            or not cs.get("Privileges", {}).get("NoNewPrivileges")
            or spec.get("UpdateConfig", {}).get("Order") != "stop-first"
            or spec.get("UpdateConfig", {}).get("Parallelism") != 1
            or spec.get("EndpointSpec", {}).get("Ports")
            or len(state_mounts) != 1 or state_mounts[0].get("Type") != "volume"
            or state_mounts[0].get("Source") != VOLUME or state_mounts[0].get("ReadOnly")):
        ops.fail("lecture_snapshot_hardening_or_mount_mismatch")
    env = dict(value.split("=", 1) for value in cs.get("Env", []))
    if env.get("LECTURESCRIBE_DATA_DIR") != DATA:
        ops.fail("lecture_snapshot_data_root_mismatch")


def checked_volume(docker, ops):
    info = docker.api("GET", "/info")
    if info.get("Swarm", {}).get("Nodes") != 1 or not info.get("Swarm", {}).get("ControlAvailable"):
        ops.fail("lecture_snapshot_requires_single_node_manager")
    volume = docker.api("GET", "/volumes/" + VOLUME)
    expected = Path("/var/lib/docker/volumes") / VOLUME / "_data"
    path = Path(volume["Mountpoint"])
    if volume.get("Name") != VOLUME or volume.get("Driver") != "local" or path.resolve(strict=True) != expected:
        ops.fail("lecture_snapshot_volume_identity_mismatch")
    return path


def service_tasks(docker, service):
    return docker.api("GET", "/tasks?filters=" + urllib.parse.quote(json.dumps({"service": [service["ID"]]}), safe=""))


def volume_writers(docker):
    rows = docker.api("GET", "/containers/json?filters=" + urllib.parse.quote(json.dumps({"volume": [VOLUME]}), safe=""))
    # Docker's default list includes live paused/restarting consumers too. A
    # paused writer can resume, so no returned consumer is safe to ignore.
    return rows


def drain_status(docker, policy, original, ops):
    runtime = ops.current_runtime(docker, policy, original["TaskTemplate"]["ContainerSpec"]["Image"])
    if runtime is None:
        ops.fail("lecture_snapshot_runtime_missing")
    try:
        value = json.loads(ops.command(["docker", "exec", runtime["Id"], "python", "-c", DRAIN_PROBE], timeout=10))
    except (ops.ReleaseDenied, ValueError, KeyError):
        ops.fail("lecture_drain_api_unavailable")
    counts = ("active_jobs", "queued_jobs", "running_jobs", "pending_callbacks", "callback_deliveries")
    if (value.get("drain_supported") is not True or type(value.get("draining")) is not bool
            or any(type(value.get(k)) is not int or value[k] < 0 for k in counts)
            or value["active_jobs"] != value["queued_jobs"] + value["running_jobs"]):
        ops.fail("lecture_drain_status_invalid")
    return value


def verify_marker(path, value, ops):
    fd = os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0))
    with os.fdopen(fd, "r") as stream:
        info = os.fstat(stream.fileno())
        if (not stat.S_ISREG(info.st_mode) or info.st_uid != 0 or info.st_mode & 0o077
                or json.load(stream) != value):
            ops.fail("lecture_drain_marker_ownership_changed")


def remove_marker(path, value, ops):
    verify_marker(path, value, ops)
    path.unlink()


def publish_marker(path, value, ops):
    """Publish complete, fsynced JSON without ever replacing another barrier."""
    temporary = path.parent / (".drain-publish-" + uuid.uuid4().hex)
    try:
        ops.private_json(temporary, value, exclusive=True)
        os.link(temporary, path, follow_symlinks=False)
        if os.name == "posix":
            fd = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
            try: os.fsync(fd)
            finally: os.close(fd)
    finally:
        if temporary.exists(): temporary.unlink()


def wait_stopped(docker, expected, ops, deadline=STOP_SECONDS):
    end = time.monotonic() + deadline
    while time.monotonic() < end:
        current = docker.service(SERVICE)
        if current["Spec"] != expected:
            ops.fail("lecture_snapshot_stop_configuration_drift")
        tasks = service_tasks(docker, current)
        active = [t for t in tasks if t.get("DesiredState") == "running" or t.get("Status", {}).get("State")
                  in ("new", "allocated", "pending", "assigned", "accepted", "preparing", "ready", "starting", "running")]
        if not active and not volume_writers(docker):
            return
        time.sleep(2)
    ops.fail("lecture_snapshot_stop_timeout")


def drain(docker, policy, original, marker, marker_value, ops, deadline=DRAIN_SECONDS):
    end = time.monotonic() + deadline
    consecutive = 0
    while time.monotonic() < end:
        if docker.service(SERVICE)["Spec"] != original:
            ops.fail("lecture_snapshot_drain_configuration_drift")
        verify_marker(marker, marker_value, ops)
        status = drain_status(docker, policy, original, ops)
        if not status["draining"]:
            ops.fail("lecture_drain_barrier_not_acknowledged")
        idle = not any(status[k] for k in ("active_jobs", "pending_callbacks", "callback_deliveries"))
        consecutive = consecutive + 1 if idle else 0
        if consecutive >= 2:
            return
        time.sleep(2)
    ops.fail("lecture_snapshot_drain_timeout")


def validate_registry(root, ops, *, require_idle):
    value = json.loads((root / "jobs.json").read_text())
    jobs, callbacks = value.get("jobs"), value.get("callbacks", {})
    if not isinstance(jobs, dict) or not isinstance(callbacks, dict) or not all(isinstance(j, dict) for j in jobs.values()):
        ops.fail("lecture_snapshot_registry_invalid")
    for job_id, entries in callbacks.items():
        if job_id not in jobs or not isinstance(entries, list) or len(entries) > 20:
            ops.fail("lecture_snapshot_callback_registry_invalid")
        for entry in entries:
            if (not isinstance(entry, list) or len(entry) != 2
                    or not all(isinstance(item, str) for item in entry)
                    or not re.fullmatch(r"[a-f0-9]{64}", entry[1])):
                ops.fail("lecture_snapshot_callback_registry_invalid")
            parts = urllib.parse.urlsplit(entry[0])
            if (parts.scheme != "https" or not parts.hostname or parts.username or parts.password
                    or parts.query or parts.fragment or parts.port not in (None, 443)):
                ops.fail("lecture_snapshot_callback_registry_invalid")
    if require_idle and (any(j.get("status") in ("queued", "running") for j in jobs.values()) or any(callbacks.values())):
        ops.fail("lecture_work_arrived_before_cutoff")
    for job in jobs.values():
        if job.get("status") != "completed":
            continue
        for key in ("raw_transcript_path", "cleaned_transcript_path"):
            value = (job.get("result") or {}).get(key)
            if value:
                path = PurePosixPath(value)
                if not path.is_absolute() or ".." in path.parts or not path.is_relative_to(DATA):
                    ops.fail("lecture_snapshot_transcript_path_invalid")
                if not (root / str(path.relative_to(DATA))).is_file():
                    ops.fail("lecture_snapshot_transcript_missing")
    cache = root / "transcript_cache.json"
    if cache.exists() and not isinstance(json.loads(cache.read_text()), dict):
        ops.fail("lecture_snapshot_cache_invalid")


def reject_entry(ops, diagnostic, *, phase, relative_path, entry_type):
    # Paths stay in root-private evidence, never in journal/error strings.
    if diagnostic is not None:
        ops.private_json(diagnostic, {"phase": phase, "relative_path": relative_path,
                                    "entry_type": entry_type}, exclusive=True)
    ops.fail("lecture_snapshot_links_or_special_files_denied")


def file_inventory(source, ops, deadline, diagnostic=None):
    total, count = 0, 0
    for path in source.rglob("*"):
        if time.monotonic() > deadline:
            ops.fail("lecture_snapshot_time_limit")
        info = path.lstat()
        mode = info.st_mode
        kind = ("symlink" if stat.S_ISLNK(mode) else "fifo" if stat.S_ISFIFO(mode)
                else "socket" if stat.S_ISSOCK(mode) else "block_device" if stat.S_ISBLK(mode)
                else "character_device" if stat.S_ISCHR(mode) else "special")
        if stat.S_ISREG(mode) and info.st_nlink > 1:
            kind = "hardlink"
        if not (stat.S_ISREG(mode) or stat.S_ISDIR(mode)) or kind == "hardlink":
            reject_entry(ops, diagnostic, phase="source_inventory",
                         relative_path=str(path.relative_to(source)), entry_type=kind)
        total += info.st_size if stat.S_ISREG(mode) else 0
        count += 1
        if count > MAX_FILES or total > MAX_BYTES:
            ops.fail("lecture_snapshot_size_limit")
    return total


def archive_hash(path, ops, deadline=None):
    deadline = deadline or time.monotonic() + SNAPSHOT_SECONDS
    value = hashlib.sha256()
    with path.open("rb") as stream:
        while block := stream.read(1024 * 1024):
            if time.monotonic() > deadline:
                ops.fail("lecture_snapshot_time_limit")
            value.update(block)
    return value.hexdigest()


def take_snapshot(source, destination, metadata, ops, *, require_idle):
    destination.mkdir(mode=0o700)
    end = time.monotonic() + SNAPSHOT_SECONDS
    validate_registry(source, ops, require_idle=require_idle)
    diagnostic = destination / "rejection.json"
    size = file_inventory(source, ops, end, diagnostic)
    if shutil.disk_usage(destination).free < size * 4 + 256 * 1024 ** 2:
        ops.fail("lecture_snapshot_insufficient_space")
    archive = destination / "state.tar"
    def bounded(member):
        if time.monotonic() > end:
            ops.fail("lecture_snapshot_time_limit")
        if not (member.isfile() or member.isdir()):
            kind = ("symlink" if member.issym() else "hardlink" if member.islnk()
                    else "fifo" if member.isfifo() else "device" if member.isdev() else "special")
            reject_entry(ops, diagnostic, phase="archive_creation",
                         relative_path=member.name, entry_type=kind)
        member.uname = member.gname = ""
        return member
    class BoundedReader:
        def __init__(self, stream): self.stream = stream
        def read(self, size):
            if time.monotonic() > end:
                ops.fail("lecture_snapshot_time_limit")
            return self.stream.read(size)
    with tarfile.open(archive, "x", dereference=False) as stream:
        paths = [source, *source.rglob("*")]
        for path in paths:
            member = bounded(stream.gettarinfo(str(path), arcname="." if path == source else str(path.relative_to(source))))
            if member.isfile():
                with path.open("rb") as contents:
                    stream.addfile(member, BoundedReader(contents))
            else:
                stream.addfile(member)
    archive.chmod(0o600)
    with archive.open("r+b") as stream:
        os.fsync(stream.fileno())
    # Read every member to detect truncated/unreadable backups, without output.
    with tarfile.open(archive, "r:") as stream:
        for member in stream:
            if member.isfile():
                with stream.extractfile(member) as contents:
                    while contents.read(1024 * 1024):
                        if time.monotonic() > end:
                            ops.fail("lecture_snapshot_time_limit")
    manifest = {**metadata, "adapter": ADAPTER, "volume": VOLUME, "data_target": DATA,
                "complete": True, "archive": archive.name, "bytes": archive.stat().st_size,
                "sha256": archive_hash(archive, ops, end), "restored_to_live_volume": False,
                "uid_gid_preserved": True}
    ops.private_json(destination / "manifest.json", manifest, exclusive=True)
    return archive, manifest


def extract_copy(archive, destination, ops, *, deadline=None):
    """Only our link-free archive is copied, never extracted into a live volume."""
    used = set()
    end = min(deadline or float("inf"), time.monotonic() + SNAPSHOT_SECONDS)
    with tarfile.open(archive, "r:") as stream:
        for member in stream:
            if time.monotonic() > end:
                ops.fail("lecture_snapshot_time_limit")
            path = PurePosixPath(member.name)
            if path.is_absolute() or ".." in path.parts or not (member.isfile() or member.isdir()):
                ops.fail("lecture_snapshot_archive_invalid")
            relative = Path(*path.parts)
            if relative == Path("."):
                continue
            if str(relative) in used:
                ops.fail("lecture_snapshot_archive_invalid")
            used.add(str(relative))
            target = destination / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            if member.isdir():
                target.mkdir(exist_ok=True)
            else:
                with stream.extractfile(member) as source, target.open("xb") as output:
                    while block := source.read(1024 * 1024):
                        if time.monotonic() > end:
                            ops.fail("lecture_snapshot_time_limit")
                        output.write(block)
            target.chmod(member.mode & 0o777)
            if hasattr(os, "chown"):
                os.chown(target, member.uid, member.gid)
    # The copy root represents the original volume root, not the private host
    # parent. Only this root is mounted, so the non-root image can read it.
    with tarfile.open(archive, "r:") as stream:
        root = stream.getmember(".")
    destination.chmod(root.mode & 0o777)
    if hasattr(os, "chown"):
        os.chown(destination, root.uid, root.gid)


def compatibility(docker, archive, digest, image, destination, ops):
    end = time.monotonic() + SNAPSHOT_SECONDS
    if archive_hash(archive, ops, end) != digest:
        ops.fail("lecture_snapshot_checksum_mismatch")
    with tempfile.TemporaryDirectory(prefix="reader-copy-", dir=destination) as temporary:
        root = Path(temporary)
        extract_copy(archive, root, ops, deadline=end)
        # Preserve the original archive exactly. Only the separate reader copy
        # receives a synthetic gateway fingerprint to prove pending callbacks
        # deserialize, without copying any real gateway secret into a test.
        registry = json.loads((root / "jobs.json").read_text())
        urls = set()
        keys = {}
        for entries in registry.get("callbacks", {}).values():
            for entry in entries:
                urls.add(entry[0])
                key = keys.setdefault(entry[1], "synthetic-reader-key-" + hashlib.sha256(entry[1].encode()).hexdigest())
                entry[1] = hashlib.sha256(key.encode()).hexdigest()
        if len(keys) > 64:
            ops.fail("lecture_snapshot_callback_key_limit")
        (root / "jobs.json").write_text(json.dumps(registry))
        name = "edufusion-lecture-reader-" + uuid.uuid4().hex
        label = "edufusion.lecture-reader=" + name
        argv = ["docker", "create", "--name", name, "--label", label,
                "--network", "none", "--read-only", "--user", "10001:10001",
                "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true",
                "--memory", "256m", "--cpus", "0.25", "--pids-limit", "64",
                "--tmpfs", "/tmp:rw,nosuid,nodev,size=16777216,mode=1777",
                "--mount", "type=bind,src=" + str(root) + ",dst=" + DATA + ",readonly",
                "--env", "LECTURESCRIBE_DATA_DIR=" + DATA,
                "--env", "GATEWAY_KEYS=" + ",".join(keys.values() or [SYNTHETIC_KEY]),
                "--env", "CALLBACK_ALLOWED_URLS=" + ",".join(sorted(urls)),
                "--env", "CALLBACK_ALLOW_HTTP=false",
                "--env", "LECTURESCRIBE_ALLOW_PROVIDER_REQUESTS=false",
                "--env", "CALLBACKS_ENABLED=false", "--env", "KEEPALIVE_DISABLED=true",
                "--env", "VISUAL_NOTES_ENABLED=false", "--env", "VISUAL_NOTES_RENDER_TRIAL=0",
                "--env", "WHISPER_BACKEND=openrouter", "--env", "WHISPER_LOCAL_FALLBACK=false",
                "--env", "OLLAMA_LOCAL_FALLBACK=false", "--env", "OPENROUTER_API_KEY=",
                "--entrypoint", "python", image, "-c", COMPAT_PROBE]
        container_id = None
        try:
            if time.monotonic() >= end:
                ops.fail("lecture_snapshot_time_limit")
            container_id = ops.command(argv, timeout=min(20, max(1, end - time.monotonic())))
            if not re.fullmatch(r"[a-f0-9]{64}", container_id):
                ops.fail("lecture_snapshot_reader_identity_invalid")
            if time.monotonic() >= end:
                ops.fail("lecture_snapshot_time_limit")
            ops.command(["docker", "start", "--attach", container_id], timeout=min(COMPAT_SECONDS, max(1, end - time.monotonic())))
            result = docker.api("GET", "/containers/" + container_id + "/json")
            if result["State"].get("Running") or result["State"].get("ExitCode") != 0:
                ops.fail("lecture_snapshot_reader_failed")
        finally:
            # Only this newly allocated test container can be removed. A timed
            # out create is found by its unguessable name and verified label.
            if not container_id or not re.fullmatch(r"[a-f0-9]{64}", container_id):
                rows = docker.api("GET", "/containers/json?all=1&filters=" + urllib.parse.quote(json.dumps({"label": [label]}), safe=""))
                if len(rows) > 1:
                    ops.fail("lecture_snapshot_reader_cleanup_identity_mismatch")
                if len(rows) == 1:
                    container_id = rows[0]["Id"]
            if container_id and re.fullmatch(r"[a-f0-9]{64}", container_id):
                result = docker.api("GET", "/containers/" + container_id + "/json")
                if (result.get("Image") != image or result.get("Config", {}).get("Labels", {}).get("edufusion.lecture-reader") != name):
                    ops.fail("lecture_snapshot_reader_cleanup_identity_mismatch")
                docker.api("DELETE", "/containers/" + container_id + "?force=true&v=false")


@contextmanager
def recoverable_interrupts(ops):
    previous = signal.getsignal(signal.SIGTERM)
    def interrupted(_number, _frame):
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        ops.fail("lecture_controller_interrupted")
    signal.signal(signal.SIGTERM, interrupted)
    try:
        yield
    finally:
        signal.signal(signal.SIGTERM, previous)


def promote_lecture(docker, policy, image_id, sha, baseline, receipt_dir, *, fresh_check, ops):
    with recoverable_interrupts(ops):
        return _promote_lecture(docker, policy, image_id, sha, baseline, receipt_dir,
                                fresh_check=fresh_check, ops=ops)


def _promote_lecture(docker, policy, image_id, sha, baseline, receipt_dir, *, fresh_check, ops):
    if not policy_supported(policy):
        ops.fail("lecture_snapshot_lifecycle_unavailable")
    service = docker.service(SERVICE)
    ops.validate_service(service, policy, baseline)
    original = copy.deepcopy(service["Spec"])
    assert_hardened(original, ops)
    old_image = original["TaskTemplate"]["ContainerSpec"]["Image"]
    if not ops.IMAGE.fullmatch(old_image) or docker.image(old_image)["Id"] != old_image:
        ops.fail("lecture_snapshot_rollback_image_unavailable")
    source = checked_volume(docker, ops)
    writers = volume_writers(docker)
    if len(writers) != 1 or writers[0].get("Labels", {}).get("com.docker.swarm.service.id") != service["ID"]:
        ops.fail("lecture_snapshot_unexpected_volume_writer")
    # No automatic bootstrap bypass: the old release must already implement
    # the authenticated, lock-synchronized admission barrier contract.
    if drain_status(docker, policy, original, ops)["draining"]:
        ops.fail("lecture_existing_drain_barrier_requires_review")
    marker = source / MARKER
    if marker.exists() or marker.is_symlink():
        ops.fail("lecture_existing_drain_barrier_requires_review")
    ops.private_json(receipt_dir / "previous-service.json", service, exclusive=True)
    metadata = {"old_image": old_image, "candidate_image": image_id, "candidate_commit": sha,
                "previous_spec_digest": ops.spec_digest(original), "service_id": service["ID"],
                "network_ids": [n["Target"] for n in original["TaskTemplate"].get("Networks", [])]}
    zero = stopped_spec(original)
    candidate = ops.image_only_spec(original, image_id)
    marker_value = {"adapter": ADAPTER, "release_id": uuid.uuid4().hex, "candidate_commit": sha}
    ops.private_json(receipt_dir / "maintenance.json", {**marker_value, "marker": str(marker),
                     "previous_image": old_image, "recovery_spec": "previous-service.json"}, exclusive=True)
    candidate_requested = False
    release_started = False
    phase = "publish_drain_barrier"
    try:
        publish_marker(marker, marker_value, ops)
        phase = "drain_existing_work"
        drain(docker, policy, original, marker, marker_value, ops)
        fresh_check()
        phase = "stop_existing_writer"
        latest = docker.service(SERVICE)
        if latest["Spec"] != original:
            ops.fail("lecture_snapshot_pre_stop_configuration_drift")
        docker.update(latest, zero)
        wait_stopped(docker, zero, ops)
        phase = "snapshot_existing_state"
        archive, manifest = take_snapshot(source, receipt_dir / "lecture-snapshot", metadata, ops, require_idle=True)
        wait_stopped(docker, zero, ops)
        phase = "verify_previous_reader"
        compatibility(docker, archive, manifest["sha256"], old_image, archive.parent, ops)
        phase = "verify_candidate_reader"
        compatibility(docker, archive, manifest["sha256"], image_id, archive.parent, ops)
        fresh_check()
        verify_marker(marker, marker_value, ops)
        latest = docker.service(SERVICE)
        if latest["Spec"] != zero:
            ops.fail("lecture_snapshot_pre_start_configuration_drift")
        phase = "activate_candidate"
        candidate_requested = True
        docker.update(latest, candidate)
        phase = "verify_candidate_health"
        runtime = ops.health_wait(docker, policy, image_id, cold_start=True)
        if docker.service(SERVICE)["Spec"] != candidate:
            ops.fail("lecture_snapshot_post_start_configuration_drift")
        # Candidate must acknowledge the same persisted barrier before it can
        # receive admissions. The isolated import alone cannot certify its API.
        status = drain_status(docker, policy, candidate, ops)
        if not status["draining"] or any(status[k] for k in ("active_jobs", "pending_callbacks", "callback_deliveries")):
            ops.fail("lecture_candidate_drain_barrier_not_acknowledged")
        if policy.get("public_smoke"):
            ops.command(policy["public_smoke"], timeout=30)
        phase = "pin_candidate_metadata"
        ops.command(policy["pin_writer"] + [image_id], timeout=20)
        phase = "persist_acceptance_evidence"
        ops.private_json(receipt_dir / "receipt.json", {"status": "accepted", "commit": sha,
                         "image": image_id, "previous_image": old_image, "container_id": runtime["Id"],
                         "snapshot_sha256": manifest["sha256"], "snapshot_adapter": ADAPTER,
                         "old_and_candidate_readers_verified": True, "live_data_restored": False})
        # This is the commit point. All fallible evidence/pin writes precede
        # admission release. A signal immediately after unlink must never cause
        # a stop of a candidate that may already have accepted student work.
        verify_marker(marker, marker_value, ops)
        phase = "release_admissions"
        release_started = True
        remove_marker(marker, marker_value, ops)
    except BaseException as error:
        diagnostics = {"failed_phase": phase, "failure_reason": safe_reason(error, ops)}
        if release_started:
            latest = docker.service(SERVICE)
            if latest["Spec"] != candidate:
                ops.fail("lecture_committed_release_configuration_drift")
            if marker.exists() or marker.is_symlink():
                # A signal before unlink may be safely completed once, while
                # the same owned marker still blocks admissions.
                remove_marker(marker, marker_value, ops)
            return
        latest = docker.service(SERVICE)
        if not owned_spec(latest["Spec"], original, image_id):
            ops.private_json(receipt_dir / "failure.json", {"status": "rollback_blocked_configuration_drift", **diagnostics})
            ops.fail("rollback_blocked_configuration_drift")
        if not marker.exists() and latest["Spec"] == original and not candidate_requested:
            ops.private_json(receipt_dir / "failure.json", {"status": "preparation_failed_original_unchanged", **diagnostics})
            ops.fail("lecture_preparation_failed_before_barrier")
        try:
            verify_marker(marker, marker_value, ops)
        except Exception:
            ops.private_json(receipt_dir / "failure.json", {"status": "rollback_blocked_drain_marker_drift", **diagnostics})
            ops.fail("rollback_blocked_drain_marker_drift")
        # Before candidate start the old format is unchanged. Once candidate
        # activation was attempted, first stop it and check the CURRENT data
        # with the old reader; never restore the pre-release data over new jobs.
        if candidate_requested:
            cold = stopped_spec(original, latest["Spec"]["TaskTemplate"]["ContainerSpec"]["Image"])
            if latest["Spec"] != cold:
                docker.update(latest, cold)
            wait_stopped(docker, cold, ops)
            archive, manifest = take_snapshot(source, receipt_dir / "lecture-recovery-snapshot", metadata, ops, require_idle=False)
            compatibility(docker, archive, manifest["sha256"], old_image, archive.parent, ops)
            latest = docker.service(SERVICE)
            if latest["Spec"] != cold:
                ops.fail("rollback_blocked_configuration_drift")
        if latest["Spec"] != original:
            docker.update(latest, original)
        ops.health_wait(docker, policy, old_image, allow_rollback_completed=True, cold_start=True)
        ops.command(policy["pin_writer"] + [old_image], timeout=20)
        remove_marker(marker, marker_value, ops)
        ops.private_json(receipt_dir / "failure.json", {"status": "candidate_failed_rollback_verified",
                         "failed_image": image_id, "restored_image": old_image, "commit": sha,
                         "live_data_restored": False, **diagnostics})
        ops.fail("candidate_failed_rollback_verified")
