"""Configuration-only orchestration using the installed guarded Lecture helpers.

No installed controller module is changed. Ownership includes exactly the old
and reviewed resource/flag specification, each with zero or one replica.
"""
import copy
import json
import uuid

SERVICE = "edufusion-staginglecture-o3not2"
FLAGS = {"YTDLP_MAX_DURATION_SECONDS": "7200", "JOB_RATE_GLOBAL": "60",
         "JOB_RATE_PER_USER": "6", "JOB_MAX_ACTIVE": "3"}


def candidate_spec(original):
    candidate = copy.deepcopy(original)
    task = candidate["TaskTemplate"]
    env = task["ContainerSpec"].setdefault("Env", [])
    seen = set()
    for i, item in enumerate(env):
        key, _ = item.split("=", 1)
        if key in seen:
            raise ValueError("duplicate_environment_key")
        seen.add(key)
        if key in FLAGS:
            env[i] = key + "=" + FLAGS[key]
    env.extend(key + "=" + value for key, value in FLAGS.items() if key not in seen)
    if dict(item.split("=", 1) for item in env).get("YTDLP_MAX_DOWNLOAD_BYTES") != "209715200":
        raise ValueError("download_cap_not_200_mib")
    return candidate


def owns(spec, original, candidate, life):
    return any(spec == item for item in (original, candidate,
               life.stopped_spec(original), life.stopped_spec(candidate)))


def execute(docker, policy, baseline, original, candidate, receipt_dir, context, *, ops, life):
    if candidate != candidate_spec(original):
        ops.fail("unreviewed_configuration_delta")
    if not policy.get("enabled") or not policy.get("legacy_connections_safe"):
        ops.fail("lecture_policy_gate_closed")
    if not life.policy_supported(policy):
        ops.fail("lecture_snapshot_lifecycle_unavailable")
    service = docker.service(SERVICE)
    ops.validate_service(service, policy, baseline)
    if service["Spec"] != original:
        ops.fail("prepared_service_configuration_changed")
    life.assert_hardened(original, ops)
    life.assert_hardened(candidate, ops)
    image = original["TaskTemplate"]["ContainerSpec"]["Image"]
    if not ops.IMAGE.fullmatch(image) or docker.image(image)["Id"] != image:
        ops.fail("configuration_image_identity_changed")
    source = life.checked_volume(docker, ops)
    writers = life.volume_writers(docker)
    if len(writers) != 1 or writers[0].get("Labels", {}).get("com.docker.swarm.service.id") != service["ID"]:
        ops.fail("lecture_snapshot_unexpected_volume_writer")
    if life.drain_status(docker, policy, original, ops)["draining"]:
        ops.fail("lecture_existing_drain_barrier_requires_review")
    marker = source / life.MARKER
    if marker.exists() or marker.is_symlink():
        ops.fail("lecture_existing_drain_barrier_requires_review")
    context.fresh_check()
    context.check_others()
    marker_value = {"adapter": life.ADAPTER, "release_id": uuid.uuid4().hex,
                    "candidate_commit": context.commit, "operation": "configuration-only"}
    zero = life.stopped_spec(original)
    candidate_requested = False
    release_started = False
    phase = "publish_drain_barrier"
    ops.private_json(receipt_dir / "maintenance.json", {
        **marker_value, "marker": str(marker), "previous_image": image,
        "recovery_spec": "previous-service.json"}, exclusive=True)
    try:
        life.publish_marker(marker, marker_value, ops)
        phase = "drain_existing_work"
        life.drain(docker, policy, original, marker, marker_value, ops)
        context.fresh_check()
        context.check_others()
        before_data = context.data_inventory(source)
        phase = "stop_existing_writer"
        latest = docker.service(SERVICE)
        if latest["Spec"] != original:
            ops.fail("lecture_snapshot_pre_stop_configuration_drift")
        docker.update(latest, zero)
        life.wait_stopped(docker, zero, ops)
        phase = "snapshot_existing_state"
        archive, manifest = life.take_snapshot(source, receipt_dir / "lecture-snapshot", {
            "old_image": image, "candidate_image": image, "candidate_commit": context.commit,
            "previous_spec_digest": ops.spec_digest(original), "service_id": service["ID"],
            "configuration_only": True}, ops, require_idle=True)
        life.wait_stopped(docker, zero, ops)
        phase = "verify_unchanged_image_reader"
        # Same image on both sides: one isolated reader proves both readers.
        life.compatibility(docker, archive, manifest["sha256"], image, archive.parent, ops)
        context.fresh_check()
        context.check_others()
        life.verify_marker(marker, marker_value, ops)
        latest = docker.service(SERVICE)
        if latest["Spec"] != zero:
            ops.fail("lecture_snapshot_pre_start_configuration_drift")
        phase = "activate_configuration"
        candidate_requested = True
        docker.update(latest, candidate)
        phase = "verify_configuration_health"
        runtime = ops.health_wait(docker, policy, image, cold_start=True)
        if docker.service(SERVICE)["Spec"] != candidate:
            ops.fail("lecture_snapshot_post_start_configuration_drift")
        status = life.drain_status(docker, policy, candidate, ops)
        if not status["draining"] or any(status[k] for k in ("active_jobs", "pending_callbacks", "callback_deliveries")):
            ops.fail("lecture_candidate_drain_barrier_not_acknowledged")
        context.verify_runtime(runtime, candidate)
        if context.data_inventory(source) != before_data:
            ops.fail("configuration_rollout_state_contents_changed")
        context.check_others()
        if policy.get("public_smoke"):
            ops.command(policy["public_smoke"], timeout=30)
        phase = "pin_unchanged_image_metadata"
        ops.command(policy["pin_writer"] + [image], timeout=20)
        phase = "commit_configuration_baseline"
        context.install_baseline(candidate)
        ops.validate_service(docker.service(SERVICE), policy, context.current_baseline())
        receipt = {
            "status": "accepted", "operation": "configuration-only", "commit": context.commit,
            "image": image, "previous_image": image, "container_id": runtime["Id"],
            "runtime_limits": FLAGS,
            "snapshot_sha256": manifest["sha256"], "snapshot_adapter": life.ADAPTER,
            "same_image_reader_verified": True, "state_files_unchanged": True,
            "other_services_unchanged": True, "live_data_restored": False,
            "application_code_changed": False,
        }
        phase = "persist_acceptance_evidence"
        ops.private_json(receipt_dir / "receipt.json", receipt, exclusive=True)
        life.verify_marker(marker, marker_value, ops)
        phase = "release_admissions"
        release_started = True
        life.remove_marker(marker, marker_value, ops)
        return receipt
    except BaseException as error:
        diagnostics = {"failed_phase": phase, "failure_reason": life.safe_reason(error, ops)}
        latest = docker.service(SERVICE)
        if release_started:
            if latest["Spec"] != candidate:
                ops.fail("lecture_committed_release_configuration_drift")
            if marker.exists() or marker.is_symlink():
                life.remove_marker(marker, marker_value, ops)
            # Admissions are the commit point; never stop an admitting release.
            return receipt
        if not owns(latest["Spec"], original, candidate, life):
            ops.private_json(receipt_dir / "failure.json", {"status": "rollback_blocked_configuration_drift", **diagnostics})
            ops.fail("rollback_blocked_configuration_drift")
        if not marker.exists() and latest["Spec"] == original and not candidate_requested:
            ops.private_json(receipt_dir / "failure.json", {"status": "preparation_failed_original_unchanged", **diagnostics})
            ops.fail("lecture_preparation_failed_before_barrier")
        life.verify_marker(marker, marker_value, ops)
        if candidate_requested:
            cold = life.stopped_spec(latest["Spec"])
            if latest["Spec"] != cold:
                docker.update(latest, cold)
            life.wait_stopped(docker, cold, ops)
            archive, manifest = life.take_snapshot(source, receipt_dir / "lecture-recovery-snapshot", {
                "old_image": image, "candidate_image": image, "configuration_only": True}, ops, require_idle=False)
            life.compatibility(docker, archive, manifest["sha256"], image, archive.parent, ops)
            latest = docker.service(SERVICE)
            if latest["Spec"] != cold:
                ops.fail("rollback_blocked_configuration_drift")
        context.restore_baseline()
        if latest["Spec"] != original:
            docker.update(latest, original)
        ops.health_wait(docker, policy, image, allow_rollback_completed=True, cold_start=True)
        ops.validate_service(docker.service(SERVICE), policy, context.current_baseline())
        ops.command(policy["pin_writer"] + [image], timeout=20)
        life.remove_marker(marker, marker_value, ops)
        ops.private_json(receipt_dir / "failure.json", {
            "status": "configuration_failed_rollback_verified", "restored_image": image,
            "full_original_spec_restored": True, "live_data_restored": False, **diagnostics})
        ops.fail("configuration_failed_rollback_verified")
