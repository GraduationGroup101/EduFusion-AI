"""Failure-injection checks for the one-shot configuration release; no live Docker."""
import copy
import hashlib
import json
from pathlib import Path
import re
import tempfile
import types
import unittest
from unittest.mock import patch
import sys
import importlib

import lecture_limits_engine as engine


class Denied(RuntimeError):
    pass


def original_spec():
    return {"Name": engine.SERVICE, "Mode": {"Replicated": {"Replicas": 1}},
            "TaskTemplate": {"ContainerSpec": {"Image": "sha256:" + "a" * 64,
                "Env": ["PRIVATE_KEY=synthetic-do-not-print", "LECTURESCRIBE_ALLOW_PROVIDER_REQUESTS=true", "VISUAL_NOTES_ENABLED=false", "YTDLP_MAX_DOWNLOAD_BYTES=209715200"],
                "Mounts": [{"Type": "volume", "Source": "existing-state", "Target": "/var/lib/lecturescribe"}],
                "ReadOnly": True, "User": "10001:10001", "CapabilityDrop": ["ALL"]},
                "Resources": {"Limits": {"MemoryBytes": 805306368, "NanoCPUs": 1000000000, "Pids": 128},
                              "Reservations": {"MemoryBytes": 268435456}},
                "Networks": [{"Target": "private-existing-network"}]}}


def spec_digest(spec):
    return hashlib.sha256(json.dumps(spec, sort_keys=True).encode()).hexdigest()


def fail(reason):
    raise Denied(reason)


class FakeDocker:
    def __init__(self):
        self.current = {"ID": "lecture-id", "Spec": original_spec()}
        self.updates = []
        self.ambiguous_update = None

    def service(self, _):
        return copy.deepcopy(self.current)

    def image(self, value):
        return {"Id": value}

    def update(self, service, spec):
        self.updates.append(copy.deepcopy(spec))
        self.current["Spec"] = copy.deepcopy(spec)
        if len(self.updates) == self.ambiguous_update:
            raise Denied("ambiguous_update_response")


class ConfigurationRolloutTests(unittest.TestCase):
    def run_case(self, root, *, snapshot_failure=False, health_failure=False,
                 receipt_failure=False, foreign_drift=False, after_release=False, ambiguous=None):
        docker = FakeDocker()
        docker.ambiguous_update = ambiguous
        original = original_spec()
        candidate = engine.candidate_spec(original)
        baseline = {"spec_digest": spec_digest(original)}
        source = root / "live"
        source.mkdir()
        receipts = root / "receipts"
        receipts.mkdir()
        marker = source / ".deployment-drain"
        events = []
        state = {"baseline": copy.deepcopy(baseline)}

        def save(path, value, **kwargs):
            if receipt_failure and path.name == "receipt.json":
                raise OSError("receipt_failure")
            path.write_text(json.dumps(value))

        def validate(service, policy, accepted):
            if spec_digest(service["Spec"]) != accepted["spec_digest"]:
                fail("staging_configuration_drift")

        def health(*args, **kwargs):
            if not kwargs.get("allow_rollback_completed") and (health_failure or foreign_drift):
                if foreign_drift:
                    docker.current["Spec"]["TaskTemplate"]["ContainerSpec"]["Env"].append("FOREIGN=operator")
                fail("injected_candidate_health_failure")
            return {"Id": "new-runtime"}

        def snapshot(*args, **kwargs):
            events.append(("snapshot", kwargs["require_idle"]))
            if snapshot_failure:
                raise OSError("snapshot_failure")
            return root / "snapshot.tar", {"sha256": "synthetic-hash"}

        def stopped(spec, image=None):
            result = copy.deepcopy(spec)
            result["Mode"]["Replicated"]["Replicas"] = 0
            return result

        def verify(path, value, ops):
            if not path.exists() or json.loads(path.read_text()) != value:
                fail("marker_drift")

        def remove(path, value, ops):
            verify(path, value, ops)
            path.unlink()
            events.append(("release",))
            if after_release:
                raise KeyboardInterrupt()

        ops = types.SimpleNamespace(fail=fail, IMAGE=re.compile(r"sha256:[0-9a-f]{64}"),
            validate_service=validate, private_json=save, health_wait=health,
            command=lambda *a, **k: events.append(("pin",)), spec_digest=spec_digest)
        life = types.SimpleNamespace(ADAPTER="lecture-cold-volume-v1", MARKER=marker.name,
            policy_supported=lambda p: True, assert_hardened=lambda *a: None,
            checked_volume=lambda *a: source,
            volume_writers=lambda d: [{"Labels": {"com.docker.swarm.service.id": "lecture-id"}}],
            drain_status=lambda *a: {"draining": marker.exists(), "active_jobs": 0, "pending_callbacks": 0, "callback_deliveries": 0},
            stopped_spec=stopped, publish_marker=lambda p, v, o: p.write_text(json.dumps(v)),
            drain=lambda *a: events.append(("drain",)), wait_stopped=lambda *a: events.append(("stopped",)),
            take_snapshot=snapshot, compatibility=lambda *a: events.append(("reader",)),
            verify_marker=verify, remove_marker=remove, safe_reason=lambda e, o: type(e).__name__)

        def install(spec):
            self.assertTrue(marker.exists())
            state["baseline"] = {"spec_digest": spec_digest(spec)}
            events.append(("baseline_installed",))

        def restore():
            state["baseline"] = copy.deepcopy(baseline)
            events.append(("baseline_restored",))

        context = types.SimpleNamespace(commit="1" * 40, fresh_check=lambda: None,
            check_others=lambda: None, data_inventory=lambda p: {"same": "bytes-and-owners"},
            verify_runtime=lambda *a: None, install_baseline=install,
            restore_baseline=restore, current_baseline=lambda: state["baseline"])
        error = receipt = None
        try:
            receipt = engine.execute(docker, {"enabled": True, "legacy_connections_safe": True, "pin_writer": ["pin", "lecture"]}, baseline,
                original, candidate, receipts, context, ops=ops, life=life)
        except BaseException as exc:
            error = exc
        return docker, state, events, marker, error, receipt

    def test_candidate_changes_only_four_limits(self):
        original = original_spec()
        result = engine.candidate_spec(original)
        expected = copy.deepcopy(original)
        expected["TaskTemplate"]["ContainerSpec"]["Env"].extend(k+"="+v for k,v in engine.FLAGS.items())
        self.assertEqual(result, expected)
        self.assertEqual(original, original_spec())

    def test_download_limit_drift_is_denied(self):
        original = original_spec()
        original["TaskTemplate"]["ContainerSpec"]["Env"][-1] = "YTDLP_MAX_DOWNLOAD_BYTES=1"
        with self.assertRaisesRegex(ValueError, "download_cap_not_200_mib"):
            engine.candidate_spec(original)

    def test_unreviewed_delta_denied_before_mutation(self):
        docker = FakeDocker(); original = original_spec(); candidate = engine.candidate_spec(original)
        candidate["TaskTemplate"]["Resources"]["Limits"]["Pids"] = 1024
        ops = types.SimpleNamespace(fail=fail)
        with self.assertRaisesRegex(Denied, "unreviewed_configuration_delta"):
            engine.execute(docker, {}, {}, original, candidate, None, None, ops=ops, life=None)
        self.assertEqual(docker.updates, [])

    def test_closed_policy_gate_is_denied_before_service_access(self):
        for policy in ({}, {"enabled": True}, {"legacy_connections_safe": True}):
            with self.subTest(policy=policy), self.assertRaisesRegex(Denied, "lecture_policy_gate_closed"):
                engine.execute(None, policy, {}, original_spec(), engine.candidate_spec(original_spec()),
                               None, None, ops=types.SimpleNamespace(fail=fail), life=None)

    def test_duplicate_environment_key_is_rejected(self):
        original = original_spec()
        original["TaskTemplate"]["ContainerSpec"]["Env"].append("VISUAL_NOTES_ENABLED=true")
        with self.assertRaisesRegex(ValueError, "duplicate_environment_key"):
            engine.candidate_spec(original)

    def test_success_uses_drain_snapshot_reader_health_baseline_then_release(self):
        with tempfile.TemporaryDirectory() as name:
            docker, state, events, marker, error, receipt = self.run_case(Path(name))
            self.assertIsNone(error)
            self.assertEqual(docker.current["Spec"], engine.candidate_spec(original_spec()))
            self.assertEqual([s["Mode"]["Replicated"]["Replicas"] for s in docker.updates], [0, 1])
            self.assertLess(events.index(("snapshot", True)), events.index(("reader",)))
            self.assertLess(events.index(("baseline_installed",)), events.index(("release",)))
            self.assertFalse(marker.exists())
            self.assertFalse(receipt["live_data_restored"])
            self.assertEqual(state["baseline"]["spec_digest"], spec_digest(docker.current["Spec"]))

    def test_snapshot_failure_restores_full_spec_without_touching_live_data(self):
        with tempfile.TemporaryDirectory() as name:
            docker, state, events, marker, error, _ = self.run_case(Path(name), snapshot_failure=True)
            self.assertEqual(str(error), "configuration_failed_rollback_verified")
            self.assertEqual(docker.current["Spec"], original_spec())
            self.assertFalse(marker.exists())
            self.assertNotIn(("reader",), events)

    def test_candidate_failure_checks_current_snapshot_and_recovers(self):
        with tempfile.TemporaryDirectory() as name:
            docker, state, events, marker, error, _ = self.run_case(Path(name), health_failure=True)
            self.assertEqual(str(error), "configuration_failed_rollback_verified")
            self.assertEqual(docker.current["Spec"], original_spec())
            self.assertIn(("snapshot", False), events)
            self.assertFalse(marker.exists())

    def test_ambiguous_stop_and_start_responses_recover(self):
        for update in (1, 2):
            with self.subTest(update=update), tempfile.TemporaryDirectory() as name:
                docker, state, events, marker, error, _ = self.run_case(Path(name), ambiguous=update)
                self.assertEqual(str(error), "configuration_failed_rollback_verified")
                self.assertEqual(docker.current["Spec"], original_spec())
                self.assertFalse(marker.exists())

    def test_failure_after_baseline_install_restores_old_baseline_and_spec(self):
        with tempfile.TemporaryDirectory() as name:
            docker, state, events, marker, error, _ = self.run_case(Path(name), receipt_failure=True)
            self.assertEqual(str(error), "configuration_failed_rollback_verified")
            self.assertIn(("baseline_installed",), events)
            self.assertIn(("baseline_restored",), events)
            self.assertEqual(state["baseline"]["spec_digest"], spec_digest(original_spec()))
            self.assertEqual(docker.current["Spec"], original_spec())

    def test_foreign_configuration_is_never_overwritten(self):
        with tempfile.TemporaryDirectory() as name:
            docker, state, events, marker, error, _ = self.run_case(Path(name), foreign_drift=True)
            self.assertEqual(str(error), "rollback_blocked_configuration_drift")
            self.assertEqual(len(docker.updates), 2)
            self.assertTrue(marker.exists())
            self.assertIn("FOREIGN=operator", docker.current["Spec"]["TaskTemplate"]["ContainerSpec"]["Env"])

    def test_interrupt_after_admission_release_never_restarts_committed_service(self):
        with tempfile.TemporaryDirectory() as name:
            docker, state, events, marker, error, receipt = self.run_case(Path(name), after_release=True)
            self.assertIsNone(error)
            self.assertEqual(len(docker.updates), 2)
            self.assertEqual(receipt["status"], "accepted")
            self.assertFalse(marker.exists())


if __name__ == "__main__":
    unittest.main()


class OperatorGateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # fcntl is Linux-only; these tests exercise pure gates, never main/locks.
        with patch.dict(sys.modules, {"fcntl": types.SimpleNamespace()}):
            cls.operator = importlib.import_module("lecture_limits_operator")

    def context(self):
        operator = self.operator
        ctx = object.__new__(operator.Context)
        ctx.commit = "a" * 40
        ctx.plan = {"original_runtime_env": original_spec()["TaskTemplate"]["ContainerSpec"]["Env"], "observed_main": "b" * 40, "image": "sha256:" + "a" * 64,
                    "installed_artifacts": {}}
        ctx.global_policy = {"targets": {"lecture": {"branch": "main"}}, "state_directory": "/unused"}
        ctx.github = types.SimpleNamespace(branch_sha=lambda b: "b" * 40)
        return ctx

    def test_config_checks_accepted_source_ci_without_retrying_held_sha(self):
        ctx = self.context()
        with patch.object(self.operator.c, "check_ci") as ci, patch.object(Path, "read_text", return_value=json.dumps({"commit": ctx.commit, "image": ctx.plan["image"]})):
            ctx.fresh_check()
        ci.assert_called_once_with(ctx.github, ctx.global_policy["targets"]["lecture"], ctx.commit)
        self.assertNotEqual(ctx.commit, ctx.plan["observed_main"])

    def test_main_advance_and_artifact_drift_fail_closed(self):
        ctx = self.context(); ctx.github.branch_sha = lambda b: "c" * 40
        with self.assertRaisesRegex(self.operator.c.ReleaseDenied, "main_advanced_review_required"):
            ctx.fresh_check()
        with patch.object(self.operator, "filehash", return_value="changed"):
            with self.assertRaisesRegex(self.operator.c.ReleaseDenied, "reviewed_artifact_changed"):
                self.operator.verify_artifacts({"synthetic-file": "expected"})

    def test_runtime_rejects_missing_value_and_unrelated_env_drift(self):
        ctx = self.context(); ctx.root = Path("/unused")
        candidate = engine.candidate_spec(original_spec())
        ctx.docker = types.SimpleNamespace(service=lambda _: {"Spec": candidate})
        runtime = {"Config": {"Env": candidate["TaskTemplate"]["ContainerSpec"]["Env"] + ["FOREIGN=x"]}}
        with patch.object(self.operator, "feature_probe", return_value={**engine.FLAGS, "YTDLP_MAX_DOWNLOAD_BYTES": "209715200"}):
            with self.assertRaisesRegex(self.operator.c.ReleaseDenied, "runtime_environment_drift"):
                ctx.verify_runtime(runtime, candidate)
        with patch.object(self.operator, "feature_probe", return_value={}):
            with self.assertRaisesRegex(self.operator.c.ReleaseDenied, "runtime_limits_mismatch"):
                ctx.verify_runtime(runtime, candidate)
