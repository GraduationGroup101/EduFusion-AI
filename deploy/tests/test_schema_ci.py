"""Publication and synthetic Linux schema CI wiring; no network or database."""
import json
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
IMAGE = 'postgres:18.6-bookworm@sha256:afc7e2d441324c0388fa80c3d24f733b4194a4eb7f47dd8ee2b08eb1a24a647c'


class SchemaCI(unittest.TestCase):
    def setUp(self):
        self.source = (ROOT / '.github/workflows/schema-safety.yml').read_text()
        self.workflow = yaml.load(self.source, Loader=yaml.BaseLoader)
        self.job = self.workflow['jobs']['synthetic-postgres']

    def test_safe_triggers_and_permissions(self):
        self.assertEqual(self.workflow['on']['push']['branches'], ['main', 'codex/phase-2-schema-safety'])
        self.assertEqual(self.workflow['permissions'], {'contents': 'read'})
        for forbidden in ('secrets.', 'pull_request_target:', 'docker push', 'dokploy-release', 'workflow_run:'):
            self.assertNotIn(forbidden, self.source)

    def test_source_compatible_fixture(self):
        self.assertEqual(self.job['runs-on'], 'ubuntu-24.04')
        fixture = self.job['services']['postgres']
        self.assertEqual(fixture['image'], IMAGE)
        self.assertEqual(fixture['env']['POSTGRES_INITDB_ARGS'], '--encoding=UTF8 --locale-provider=libc --locale=en_US.UTF8')
        self.assertEqual(fixture['env']['POSTGRES_DB'], 'phase2_synthetic')
        self.assertNotIn('environment', self.job)

    def test_native_archive_and_linux_profile_cannot_be_silently_skipped(self):
        steps = [step for step in self.job['steps'] if 'test:schema' in step.get('run', '')]
        self.assertEqual(len(steps), 1)
        self.assertEqual(steps[0]['env']['PG_FIXTURE_CONTAINER'], '$' + '{{ job.services.postgres.id }}')
        scripts = json.loads((ROOT / 'backend/package.json').read_text())['scripts']
        for suite in ('integration/schemaSafety.test.js', 'integration/schemaReviewGates.test.js'):
            self.assertIn(suite, scripts['test:schema'])

    def test_exact_head_checkout_without_persisted_credentials(self):
        checkout = next(step for step in self.job['steps'] if step.get('uses') == 'actions/checkout@v4')
        self.assertEqual(checkout['with']['ref'], '$' + '{{ github.event.pull_request.head.sha || github.sha }}')
        self.assertEqual(checkout['with']['persist-credentials'], 'false')
        self.assertEqual(checkout['with']['fetch-depth'], '0')

    def test_container_fixture_and_pull_use_same_pinned_image(self):
        compose = yaml.load((ROOT / 'deploy/tests/ci.compose.yaml').read_text(), Loader=yaml.BaseLoader)
        self.assertEqual(compose['services']['postgres-fixture']['image'], IMAGE)
        self.assertIn('docker pull ' + IMAGE, (ROOT / '.github/workflows/container-validation.yml').read_text())

    def test_release_remains_dormant(self):
        self.assertTrue((ROOT / '.github/workflows/dokploy-release.yml.disabled').is_file())
        self.assertFalse((ROOT / '.github/workflows/dokploy-release.yml').exists())


if __name__ == '__main__':
    unittest.main()
