import base64
import hashlib
import hmac
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('database_access', Path(__file__).with_name('access.py'))
access = importlib.util.module_from_spec(spec)
spec.loader.exec_module(access)


class AccessTests(unittest.TestCase):
    def test_fingerprint_mismatch_prevents_all_database_grants(self):
        with tempfile.TemporaryDirectory() as tmp:
            key = Path(tmp) / 'test.pub'
            key.write_text('ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIA== test')
            with patch.object(access, 'run', return_value='256 SHA256:actual test'), patch.object(access, 'postgres') as pg, patch.object(access, 'mongo') as mongo:
                with self.assertRaises(RuntimeError):
                    access.activate('nizar', str(key), 'SHA256:unverified')
                pg.assert_not_called()
                mongo.assert_not_called()

    def test_unknown_identity_is_rejected(self):
        with self.assertRaises(PermissionError):
            access.activate('not-approved', 'unused', 'SHA256:unused')

    def test_authorized_keys_options_cannot_be_supplied_as_the_key(self):
        with tempfile.TemporaryDirectory() as tmp:
            key = Path(tmp) / 'test.pub'
            key.write_text('command="sh" ssh-ed25519 AAAA')
            with patch.object(access, 'run') as run:
                with self.assertRaises(ValueError):
                    access.activate('nizar', str(key), 'SHA256:unused')
                run.assert_not_called()

    def test_separate_personal_token_has_expiry_and_not_the_application_secret(self):
        with patch.object(access, 'environment', return_value={'QDRANT__SERVICE__JWT_RBAC': 'true', 'QDRANT__SERVICE__API_KEY': 'unit-test-key'}):
            token = access.developer_token('nizar', lifetime=60)
        head, body, signature = token.split('.')
        payload = json.loads(base64.urlsafe_b64decode(body + '=' * (-len(body) % 4)))
        self.assertEqual(payload['access'], 'm')
        self.assertEqual(payload['sub'], 'nizar')
        self.assertEqual(payload['exp'] - payload['iat'], 60)
        self.assertNotIn('unit-test-key', token)
        expected = base64.urlsafe_b64encode(hmac.new(b'unit-test-key', (head + '.' + body).encode(), hashlib.sha256).digest()).rstrip(b'=').decode()
        self.assertEqual(signature, expected)

    def test_token_creation_fails_when_individual_authentication_is_disabled(self):
        with patch.object(access, 'environment', return_value={'QDRANT__SERVICE__API_KEY': 'unit-test-key'}):
            with self.assertRaises(RuntimeError):
                access.developer_token('nizar')

    def test_forced_command_rejects_a_shell(self):
        class User:
            pw_name = 'efdb_nizar'
        with patch.object(access.pwd, 'getpwuid', return_value=User()), patch.dict(access.os.environ, {'SSH_ORIGINAL_COMMAND': 'sh'}):
            with self.assertRaises(RuntimeError):
                access.deliver()

    def test_administration_requires_root_independently_of_assertion_settings(self):
        with patch.object(access.os, 'geteuid', return_value=1000), patch.object(access.sys, 'argv', ['access.py', 'prepare']), patch.object(access, 'prepare') as prepare:
            with self.assertRaises(PermissionError):
                access.main()
            prepare.assert_not_called()


if __name__ == '__main__':
    unittest.main()
