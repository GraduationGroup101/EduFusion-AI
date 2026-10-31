"""Private, one-shot approved configuration release; no application source edits."""
import argparse
import copy
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, "/usr/local/lib/edufusion-staging-cicd")
import guarded_release as c
import lecture_snapshot as life
from lecture_limits_engine import candidate_spec, execute, FLAGS, SERVICE

APP = "hGPOj93qkHqg5Rr2HQif8"
POLICY = Path("/etc/edufusion-staging-cicd/policy.json")
BASELINE = Path("/etc/edufusion-staging-cicd/baselines/lecture.json")
KEY = Path("/etc/edufusion-staging-cicd/dokploy-pin-api-key")


def digest(value):
    return hashlib.sha256(c.canonical(value).encode()).hexdigest()


def filehash(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def check(condition, reason):
    if not condition:
        c.fail(reason)


def lock_release(policy):
    fd = os.open(policy["global_lock"], os.O_RDWR | os.O_NOFOLLOW)
    info = os.fstat(fd)
    check(stat.S_ISREG(info.st_mode) and info.st_uid == 0, "unsafe_release_lock")
    end = time.monotonic() + 45
    while True:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return fd
        except BlockingIOError:
            if time.monotonic() >= end:
                c.fail("controller_busy_no_configuration_changes")
            time.sleep(2)


def app_and_mounts():
    db = c.command(["docker", "ps", "-q", "--filter", "label=com.docker.swarm.service.name=dokploy-postgres"])
    check(bool(re.fullmatch(r"[a-f0-9]{12,64}", db)), "database_not_unique")
    shell = 'exec psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "${POSTGRES_DB:-dokploy}"'
    statement = '''BEGIN READ ONLY;
SELECT json_build_object('application',row_to_json(a),'mounts',(SELECT COALESCE(json_agg(m ORDER BY "mountId"),'[]') FROM mount m WHERE "applicationId"=a."applicationId"),'deployments',(SELECT COALESCE(json_agg(d ORDER BY "deploymentId"),'[]') FROM deployment d WHERE "applicationId"=a."applicationId")) FROM application a WHERE "applicationId"=''' + "'" + APP + "'; COMMIT;"
    return json.loads(c.command(["docker", "exec", "-i", db, "sh", "-c", shell], input=statement))


def protected_files():
    files = []
    for root in (Path("/usr/local/lib/edufusion-staging-cicd"), Path("/etc/edufusion-staging-cicd")):
        files.extend(p for p in root.rglob("*") if p.is_file() and not p.is_symlink() and "__pycache__" not in p.parts and p != BASELINE)
    files.extend(Path("/var/lib/edufusion-staging-cicd").glob("*-accepted.json"))
    files.extend(p for p in Path("/etc/systemd/system").glob("edufusion-staging-release.*") if p.is_file())
    return {str(p): filehash(p) for p in files}


def other_services(docker):
    return {row["Spec"]["Name"]: digest({"ID": row["ID"], "Version": row["Version"], "Spec": row["Spec"]})
            for row in docker.api("GET", "/services") if row["Spec"]["Name"] != SERVICE}


def other_containers(docker):
    rows = docker.api("GET", "/containers/json")
    result = {}
    for row in rows:
        if row.get("Labels", {}).get("com.docker.swarm.service.name") == SERVICE or "edufusion.lecture-reader" in row.get("Labels", {}):
            continue
        item = docker.api("GET", "/containers/" + row["Id"] + "/json")
        result[item["Id"]] = {"image": item["Image"], "started": item["State"]["StartedAt"], "restarts": item["RestartCount"]}
    return result


def inventory(source, diagnostic=None):
    life.file_inventory(source, c, time.monotonic() + 30, diagnostic)
    return {str(p.relative_to(source)): {"sha256": filehash(p), "mode": stat.S_IMODE(p.stat().st_mode),
                                       "uid": p.stat().st_uid, "gid": p.stat().st_gid}
            for p in source.rglob("*") if p.is_file() and p.name != life.MARKER}


def feature_probe(runtime):
    code = "import json,os; print(json.dumps({k:os.environ.get(k) for k in " + repr(tuple(FLAGS) + ("YTDLP_MAX_DOWNLOAD_BYTES",)) + "}))"
    return json.loads(c.command(["docker", "exec", runtime["Id"], "python", "-B", "-c", code], timeout=15))


def verify_artifacts(expected):
    check(all(filehash(path) == value for path, value in expected.items()), "reviewed_artifact_changed")


def atomic_baseline(expected, desired):
    info = BASELINE.lstat()
    check(stat.S_ISREG(info.st_mode) and info.st_uid == 0 and not info.st_mode & 0o077, "unsafe_baseline_file")
    check(BASELINE.read_bytes() == expected, "configuration_baseline_concurrent_change")
    temporary = BASELINE.parent / (".lecture-config-" + str(time.time_ns()))
    fd = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "wb") as handle:
        handle.write(desired)
        handle.flush()
        os.fsync(handle.fileno())
    check(BASELINE.read_bytes() == expected, "configuration_baseline_concurrent_change")
    os.replace(temporary, BASELINE)
    parent_fd = os.open(BASELINE.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(parent_fd)
    finally:
        os.close(parent_fd)


class Context:
    def __init__(self, root, plan, policy, docker, original):
        self.root, self.plan, self.global_policy, self.docker = root, plan, policy, docker
        self.commit = plan["commit"]
        self.original_bytes = (root / "baseline-before.json").read_bytes()
        desired = json.loads(self.original_bytes)
        desired["spec_digest"] = c.spec_digest(candidate_spec(original))
        self.desired_bytes = c.canonical(desired).encode()
        token = c.command(policy["token_broker"] + [policy["targets"]["lecture"]["repository"]], timeout=30)
        self.github = c.GitHub(policy["targets"]["lecture"]["repository"], token)

    def fresh_check(self):
        target = self.global_policy["targets"]["lecture"]
        check(self.github.branch_sha(target["branch"]) == self.plan["observed_main"], "main_advanced_review_required")
        # Configuration-only operation on the accepted image. Never retries the held image SHA.
        verify_artifacts(self.plan["installed_artifacts"])
        c.check_ci(self.github, target, self.commit)
        accepted = json.loads(Path(self.global_policy["state_directory"], "lecture-accepted.json").read_text())
        check(accepted["commit"] == self.commit and accepted["image"] == self.plan["image"], "accepted_image_changed")

    def check_others(self):
        check(protected_files() == self.plan["protected_files"], "controller_protection_drift")
        check(other_services(self.docker) == self.plan["other_services"], "other_service_changed")
        check(other_containers(self.docker) == self.plan["other_containers"], "other_container_changed")

    def data_inventory(self, source):
        return inventory(source, self.root / "source-rejection.json")

    def verify_runtime(self, runtime, candidate):
        probe = feature_probe(runtime)
        check(probe == {**FLAGS, "YTDLP_MAX_DOWNLOAD_BYTES": "209715200"}, "runtime_limits_mismatch")
        actual = runtime["Config"].get("Env", [])
        expected = dict(item.split("=", 1) for item in self.plan["original_runtime_env"])
        expected.update(FLAGS)
        check(len(actual) == len(expected) and dict(item.split("=", 1) for item in actual) == expected,
              "runtime_environment_drift")
        check(self.docker.service(SERVICE)["Spec"] == candidate, "candidate_full_spec_changed")
        c.private_json(self.root / "runtime-configuration-verified.json", probe)

    def current_baseline(self):
        return json.loads(BASELINE.read_bytes())

    def install_baseline(self, candidate):
        check(c.spec_digest(candidate) == json.loads(self.desired_bytes)["spec_digest"], "candidate_baseline_mismatch")
        atomic_baseline(self.original_bytes, self.desired_bytes)

    def restore_baseline(self):
        current = BASELINE.read_bytes()
        if current == self.original_bytes:
            return
        check(current == self.desired_bytes, "rollback_blocked_baseline_drift")
        atomic_baseline(self.desired_bytes, self.original_bytes)


def prepare(root, policy, docker):
    service = docker.service(SERVICE)
    baseline = c.load_baseline("lecture", policy)
    target = policy["targets"]["lecture"]
    c.validate_service(service, target, baseline)
    life.assert_hardened(service["Spec"], c)
    original = service["Spec"]
    candidate = candidate_spec(original)
    source = life.checked_volume(docker, c)
    image = original["TaskTemplate"]["ContainerSpec"]["Image"]
    accepted = json.loads(Path(policy["state_directory"], "lecture-accepted.json").read_text())
    artifacts = json.loads((root / "lecture_limits_artifacts.json").read_text())
    check(accepted["image"] == image == artifacts["accepted_image"] and
          accepted["commit"] == artifacts["accepted_commit"], "unaccepted_running_image")
    c.image_provenance(docker.image(image), target, accepted["commit"])
    runtime = c.converged_runtime(docker, target, image, cold_start=True)
    check(runtime is not None and runtime["State"].get("Health", {}).get("Status") == "healthy", "preflight_runtime_unhealthy")
    meta = app_and_mounts()
    app = meta["application"]
    check(app["appName"] == SERVICE and app["autoDeploy"] is False and app["replicas"] == 0,
          "saved_dokploy_guards_changed")
    check(app["environmentId"] == "ylmrCXOUvkbitlrxXyxv3" and app["sourceType"] == "docker" and app["dockerImage"] == image,
          "saved_application_identity_changed")
    mounts = [m for m in meta["mounts"] if m["mountPath"] == life.DATA]
    check(len(mounts) == 1 and mounts[0]["type"] == "volume" and mounts[0]["volumeName"] == life.VOLUME,
          "saved_volume_reference_changed")
    status = life.drain_status(docker, target, original, c)
    check(not status["draining"] and not (source / life.MARKER).exists(), "existing_maintenance_barrier")
    backup = Path("/var/backups/edufusion-staging-releases") / root.name
    backup.mkdir(mode=0o700)
    c.private_json(backup / "previous-service.json", service, exclusive=True)
    c.private_json(backup / "dokploy-before.json", meta, exclusive=True)
    c.private_json(root / "previous-service.json", service, exclusive=True)
    c.private_json(root / "candidate-spec.json", candidate, exclusive=True)
    c.private_json(root / "dokploy-before.json", meta, exclusive=True)
    old_bytes = BASELINE.read_bytes()
    for path in (root / "baseline-before.json", backup / "baseline-before.json"):
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as handle:
            handle.write(old_bytes)
    plan = {"service": SERVICE, "image": image, "commit": accepted["commit"],
            "original_runtime_env": runtime["Config"]["Env"],
            "original_spec_sha256": digest(original), "candidate_spec_sha256": digest(candidate),
            "baseline_file_sha256": filehash(BASELINE), "backup": str(backup),
            "other_services": other_services(docker), "other_containers": other_containers(docker),
            "protected_files": protected_files(), "data_inventory": inventory(source, root / "preflight-rejection.json"),
            "operator_files": {name: filehash(root / name) for name in ("lecture_limits_engine.py", "lecture_limits_operator.py", "lecture_limits_artifacts.json")},
            "expected_volume": life.VOLUME, "runtime_limits": FLAGS,
            "observed_main": "014488c4bfaa150e69e9663e2447096715665342",
            "installed_artifacts": json.loads((root / "lecture_limits_artifacts.json").read_text())["installed_artifacts"],
            "approved_scope": "Pending explicit operator approval of plan hash; accepted-image four-value config only; held image attempt unchanged."}
    ctx = Context(root, plan, policy, docker, original)
    ctx.fresh_check()
    c.private_json(root / "plan.json", plan, exclusive=True)
    print(json.dumps({"prepared": True, "plan_directory": str(root), "backup_directory": str(backup),
                      "desired_limits": FLAGS,
                      "current_probe": feature_probe(runtime), "current_drain_status": status,
                      "volume": life.VOLUME, "image_unchanged": image, "no_service_mutation": True}), flush=True)


def main():
    os.umask(0o077)
    check(os.geteuid() == 0, "root_required")
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=("prepare", "execute"))
    parser.add_argument("root")
    parser.add_argument("--approved-plan-sha256")
    args = parser.parse_args()
    root = Path(args.root).resolve(strict=True)
    check(root.parent == Path("/var/lib/edufusion-staging-cicd/config-rollouts") and root.name.startswith("lecture-limits-"), "unreviewed_operator_directory")
    info = root.lstat()
    check(info.st_uid == 0 and stat.S_IMODE(info.st_mode) == 0o700, "unsafe_operator_directory")
    policy = c.load_policy(POLICY)
    lock_fd = lock_release(policy)
    try:
        docker = c.Docker()
        verify_artifacts(json.loads((root / "lecture_limits_artifacts.json").read_text())["installed_artifacts"])
        if args.mode == "prepare":
            prepare(root, policy, docker)
            return
        check(args.approved_plan_sha256 == filehash(root / "plan.json"), "explicit_plan_approval_required")
        check(not (root / "maintenance.json").exists(), "rollout_already_attempted")
        plan = json.loads((root / "plan.json").read_text())
        for name, expected in plan["operator_files"].items():
            check(filehash(root / name) == expected, "operator_source_changed")
        original_service = json.loads((root / "previous-service.json").read_text())
        original = original_service["Spec"]
        candidate = json.loads((root / "candidate-spec.json").read_text())
        check(digest(original) == plan["original_spec_sha256"] and digest(candidate) == plan["candidate_spec_sha256"], "prepared_spec_changed")
        check(filehash(BASELINE) == plan["baseline_file_sha256"], "accepted_baseline_changed")
        check(app_and_mounts() == json.loads((root / "dokploy-before.json").read_text()), "saved_metadata_changed")
        context = Context(root, plan, policy, docker, original)
        with life.recoverable_interrupts(c):
            receipt = execute(docker, policy["targets"]["lecture"], c.load_baseline("lecture", policy),
                              original, candidate, root, context, ops=c, life=life)
        context.check_others()
        current = docker.service(SERVICE)
        c.validate_service(current, policy["targets"]["lecture"], c.load_baseline("lecture", policy))
        check(current["Spec"] == candidate, "post_release_spec_mismatch")
        runtime = c.converged_runtime(docker, policy["targets"]["lecture"], plan["image"], cold_start=True)
        check(runtime is not None and runtime["State"].get("Health", {}).get("Status") == "healthy", "post_release_runtime_unhealthy")
        context.verify_runtime(runtime, candidate)
        meta_after = app_and_mounts()
        before = json.loads((root / "dokploy-before.json").read_text())
        expected_app = {**before["application"], "applicationStatus": "done"}
        check(meta_after["application"] == expected_app and meta_after["mounts"] == before["mounts"] and meta_after["deployments"] == before["deployments"], "post_release_metadata_difference")
        status = life.drain_status(docker, policy["targets"]["lecture"], candidate, c)
        check(not status["draining"] and not (life.checked_volume(docker, c) / life.MARKER).exists(), "admissions_not_released")
        receipt = {**receipt, "final_verification": {"healthy": True, "replicas": 1,
                   "live_probe": feature_probe(runtime), "data_volume": life.VOLUME,
                   "baseline_validated": True, "other_services_and_containers_unchanged": True,
                   "controller_protections_unchanged": True, "saved_environment_and_keys_preserved": True,
                   "native_auto_deploy": False, "saved_replica_guard": 0,
                   "guarded_timer_active": c.command(["systemctl", "is-active", "edufusion-staging-release.timer"]) == "active"}}
        c.private_json(root / "final-receipt.json", receipt, exclusive=True)
        c.private_json(Path(plan["backup"]) / "final-receipt.json", receipt, exclusive=True)
        print(json.dumps(receipt, sort_keys=True), flush=True)
    finally:
        os.close(lock_fd)


if __name__ == "__main__":
    try:
        main()
    except BaseException as error:
        reason = str(error) if isinstance(error, c.ReleaseDenied) else type(error).__name__
        print(json.dumps({"configuration_rollout_failed": True, "safe_reason": reason}), flush=True)
        raise SystemExit(1)
