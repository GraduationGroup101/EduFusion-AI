"""Recovery after an ambiguous Docker stop must restart the original container."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

if os.name == 'posix':
    import backup_shared_storage as backup


@unittest.skipUnless(os.name == 'posix', 'Root Linux backup helper')
class BackupRecoveryTests(unittest.TestCase):
    def test_stop_timeout_still_restarts_same_container_and_keeps_failed_manifest(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            def redirected(value):
                value = Path(value)
                if value.is_relative_to(root):
                    return value
                return root / str(value).lstrip('/') if value.is_absolute() else value
            for volume in backup.VOLUMES:
                redirected('/var/lib/docker/volumes/' + volume + '/_data').mkdir(parents=True)
            redirected('/var/backups').mkdir(parents=True)
            def inspect(name):
                mounts = [{'Name': volume, 'Destination': target}
                          for volume, (owner, target) in backup.VOLUMES.items() if name == owner]
                return {'Id': name + '-same-id', 'Image': 'sha256:' + 'a' * 64,
                        'State': {'Running': True}, 'Mounts': mounts}
            commands = []
            def run(args, timeout=30):
                commands.append(args)
                if args[:3] == ['docker', 'volume', 'inspect']:
                    volume = args[3]
                    return json.dumps([{'Name': volume, 'Mountpoint': str(redirected(
                        '/var/lib/docker/volumes/' + volume + '/_data'))}]).encode()
                if args[:2] == ['docker', 'stop']:
                    raise subprocess.TimeoutExpired(args, timeout)
                return b''
            with patch.object(backup, 'Path', side_effect=redirected), \
                    patch.object(backup, 'inspect', side_effect=inspect), \
                    patch.object(backup, 'run', side_effect=run), \
                    patch.object(backup.os, 'geteuid', return_value=0):
                with self.assertRaisesRegex(AssertionError, 'Backup/readiness incomplete'):
                    backup.backup()
            self.assertIn(['docker', 'start', backup.CONTAINERS[0]], commands)
            self.assertFalse(any(args[:2] == ['docker', 'rm'] for args in commands))
            manifests = list(root.rglob('manifest.json'))
            self.assertEqual(len(manifests), 1)
            manifest = json.loads(manifests[0].read_text())
            self.assertFalse(manifest['complete'])
            self.assertEqual(manifest['failure_category'], 'TimeoutExpired')
            self.assertEqual(manifest['restart_errors'], [])


if __name__ == '__main__':
    unittest.main()
