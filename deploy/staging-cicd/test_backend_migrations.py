import hashlib
import io
from pathlib import Path
import tarfile
import unittest
from unittest.mock import Mock, patch
import tempfile

import backend_migrations as migrations
import guarded_release as release
import dokploy_pin


class BackendMigrationTests(unittest.TestCase):
    def test_reviewed_sources_match_every_digest(self):
        directory = Path(__file__).resolve().parents[2] / 'backend' / 'migrations'
        if not directory.exists():
            self.skipTest('review package has no application source')
        files = {p.name: p.read_bytes().replace(b'\r\n', b'\n') for p in directory.glob('*.sql')}
        # Phase 1 adds source SQL for review while controller approval stays
        # closed. Check every reviewed digest and the explicit pending gate.
        self.assertEqual(set(files), set(migrations.APPROVED) | {
            '022_beta_foundation.sql', '023_beta_applications.sql', '024_beta_operation_results.sql',
            '025_beta_chatbot_receipts.sql', '026_beta_video_options.sql', '027_beta_lecture_tool_source.sql',
            '028_beta_study_outbox.sql', '029_beta_oral_exam.sql', '030_beta_operator_reconciliation.sql', '031_beta_campaign_spend.sql', '032_beta_participant_feedback.sql', '033_beta_feedback_admin.sql', '034_beta_feedback_processing_consent.sql', '035_beta_pilot_activation.sql'})
        reviewed = {name: files[name] for name in migrations.APPROVED}
        self.assertEqual(migrations.validate_migrations(reviewed, []), sorted(reviewed))
        self.assertEqual(migrations.validate_migrations(reviewed, list(reviewed)), [])
        with self.assertRaisesRegex(migrations.MigrationDenied, 'backend_migration_requires_review'):
            migrations.validate_migrations(files, list(reviewed))
        for pending in ('022_beta_foundation.sql', '023_beta_applications.sql', '024_beta_operation_results.sql',
                        '025_beta_chatbot_receipts.sql', '026_beta_video_options.sql', '027_beta_lecture_tool_source.sql',
                        '028_beta_study_outbox.sql', '029_beta_oral_exam.sql', '030_beta_operator_reconciliation.sql', '031_beta_campaign_spend.sql', '032_beta_participant_feedback.sql', '033_beta_feedback_admin.sql', '034_beta_feedback_processing_consent.sql', '035_beta_pilot_activation.sql'):
            with self.assertRaisesRegex(migrations.MigrationDenied, 'backend_migration_requires_review'):
                migrations.validate_migrations({**reviewed, pending: files[pending]}, list(reviewed))

    def test_unknown_modified_or_removed_migrations_fail_closed(self):
        body = b'CREATE TABLE synthetic(id INT);'
        with patch.object(migrations, 'APPROVED', {'001.sql': hashlib.sha256(body).hexdigest()}):
            self.assertEqual(migrations.validate_migrations({'001.sql': body}, []), ['001.sql'])
            for files, applied in [({'001.sql': b'DROP TABLE students;'}, []),
                                   ({'001.sql': body, '002.sql': b'DELETE FROM students;'}, []),
                                   ({'001.sql': body}, ['removed.sql']), ({}, [])]:
                with self.assertRaises(migrations.MigrationDenied):
                    migrations.validate_migrations(files, applied)

    def test_archive_rejects_links_paths_duplicates_and_non_sql(self):
        for name, kind in [('../001.sql', tarfile.REGTYPE), ('001.sql', tarfile.SYMTYPE),
                           ('nested/001.sql', tarfile.REGTYPE), ('script.py', tarfile.REGTYPE)]:
            raw = io.BytesIO()
            with tarfile.open(fileobj=raw, mode='w') as tar:
                item = tarfile.TarInfo(name)
                item.type = kind
                item.size = 1 if kind == tarfile.REGTYPE else 0
                tar.addfile(item, io.BytesIO(b'x') if item.size else None)
            with self.assertRaises(migrations.MigrationDenied):
                migrations.migration_files(raw.getvalue())

    def test_adapter_refuses_any_other_service_or_database_policy_before_docker(self):
        with patch.object(migrations, 'execute') as execute:
            with self.assertRaises(migrations.MigrationDenied):
                migrations.prepare_backend(Mock(), {'service': 'production'}, 'image', 'sha', '/unused', ops=Mock())
            execute.assert_not_called()

    def test_failed_migration_prevents_image_promotion_and_pin_write(self):
        old = 'sha256:' + 'a' * 64
        new = 'sha256:' + 'b' * 64
        spec = {'Name': migrations.SERVICE, 'Mode': {'Replicated': {'Replicas': 1}},
                'TaskTemplate': {'ContainerSpec': {'Image': old}}}
        service = {'Spec': spec, 'UpdateStatus': {'State': 'completed'}}
        docker = Mock()
        docker.service.return_value = service
        policy = {'service': migrations.SERVICE, 'backend_migrations': migrations.ADAPTER}
        with tempfile.TemporaryDirectory() as directory, \
                patch.object(migrations, 'prepare_backend', side_effect=migrations.MigrationDenied('backend_restore_failed')), \
                patch.object(release, 'command') as command:
            with self.assertRaisesRegex(release.ReleaseDenied, 'backend_restore_failed'):
                release.promote_swarm(docker, policy, new, '1' * 40,
                                      {'spec_digest': release.spec_digest(spec)}, Path(directory), fresh_check=Mock())
            docker.update.assert_not_called()
            command.assert_not_called()

    def test_schema_comparison_retains_grants_constraints_and_actual_sql(self):
        first = b'-- header\n\\restrict abc\nCREATE TABLE a(id INT);\nGRANT SELECT ON a TO r;\n\\unrestrict abc\n'
        second = first.replace(b'abc', b'def')
        self.assertEqual(migrations.normalized_schema(first), migrations.normalized_schema(second))
        self.assertNotEqual(migrations.normalized_schema(first), migrations.normalized_schema(first.replace(b'GRANT', b'REVOKE')))

    def test_supported_platform_pin_api_changes_only_image_and_status(self):
        image = 'sha256:' + 'a' * 64
        for name in ['backend', 'frontend']:
            self.assertEqual(dokploy_pin.platform_pin_payload(name, image), {
                'applicationId': dokploy_pin.TARGETS[name][0], 'dockerImage': image, 'applicationStatus': 'done'})
        for name in ['production', 'lecture', 'edupredict']:
            with self.assertRaises(RuntimeError):
                dokploy_pin.platform_pin_payload(name, image)

    def test_probe_id_collision_uses_a_fresh_identity_without_overwriting(self):
        db = Mock()
        db.query.side_effect = ['1', '0']
        with patch.object(migrations.secrets, 'randbelow', side_effect=[100, 101]):
            self.assertEqual(migrations.unused_probe_id(db, 'students', 'id_student'), 102)
        self.assertTrue(all(call.args[0].startswith('SELECT count(*)') for call in db.query.call_args_list))

    def test_probe_staff_ids_exercise_bigint_and_exhaustion_fails_closed(self):
        db = Mock()
        db.query.return_value = '0'
        with patch.object(migrations.secrets, 'randbelow', return_value=0):
            self.assertEqual(migrations.unused_probe_id(db, 'app_users', 'id', staff=True), 2147483648)
        db.query.return_value = '1'
        with self.assertRaisesRegex(migrations.MigrationDenied, 'identity_space_unavailable'):
            migrations.unused_probe_id(db, 'students', 'id_student')


if __name__ == '__main__':
    unittest.main()
