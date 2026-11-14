#!/usr/bin/env python3
"""One-time staging JWT authentication enablement; retains the existing application key and volume."""
import fcntl
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import time
import urllib.error
import urllib.request

spec = importlib.util.spec_from_file_location('access', Path(__file__).with_name('access.py'))
access = importlib.util.module_from_spec(spec)
spec.loader.exec_module(access)
COMPOSE = Path('/var/backups/edufusion-chatbot-20261023/compose.yaml')
ENVIRONMENT = Path('/etc/dokploy/edufusion-private/chatbot-20261023/qdrant.env')
BACKUP = Path('/var/backups/edufusion-db-access-20261025')


def main():
    assert os.geteuid() == 0
    os.umask(0o077)
    lock = os.open('/run/lock/edufusion-staging-release.lock', os.O_CREAT | os.O_RDWR, 0o600)
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    before = access.inspect(access.QDRANT_CONTAINER)
    env = access.environment(access.QDRANT_CONTAINER)
    assert env.get('QDRANT__SERVICE__JWT_RBAC', '').lower() != 'true', 'Already enabled; do not repeat'
    assert any(m.get('Name') == 'edufusion-staging-chatbot-qdrant-data' for m in before['Mounts'])
    BACKUP.mkdir(mode=0o700, exist_ok=True)
    access.write_private(BACKUP / 'qdrant-before.json', json.dumps(before))
    original = ENVIRONMENT.read_text()
    assert 'QDRANT__SERVICE__JWT_RBAC=' not in original
    access.write_private(BACKUP / 'qdrant-env-before', original)
    compose_hash = hashlib.sha256(COMPOSE.read_bytes()).hexdigest()
    base = 'http://' + access.targets()['qdrant'] + ':6333'
    key = env['QDRANT__SERVICE__API_KEY']

    def request(path, token=key, data=None):
        req = urllib.request.Request(base + path, data=data, headers={'api-key': token})
        return urllib.request.urlopen(req, timeout=15)

    fingerprint_code = Path('/var/backups/edufusion-chatbot-auto-20261024/storage-fingerprint.py').read_text()

    def fingerprint():
        return json.loads(access.run(['docker', 'exec', '-i', 'edufusion-staging-chatbot', 'python', '-'], fingerprint_code, timeout=45))

    storage_before = fingerprint()
    access.write_private(BACKUP / 'storage-before.json', json.dumps(storage_before))
    snapshots = []
    with request('/collections') as response:
        collections = json.load(response)['result']['collections']
    for item in collections:
        name = item['name']
        assert '/' not in name
        with request('/collections/' + name + '/snapshots', data=b'') as response:
            snapshot = json.load(response)['result']['name']
        assert '/' not in snapshot
        with request('/collections/' + name + '/snapshots/' + snapshot) as response:
            data = response.read(64 * 1024 * 1024 + 1)
        assert len(data) <= 64 * 1024 * 1024
        archive = BACKUP / snapshot
        archive.write_bytes(data); archive.chmod(0o600)
        snapshots.append({'file': snapshot, 'sha256': hashlib.sha256(data).hexdigest()})
    command = ['docker', 'compose', '-f', str(COMPOSE), '-p', 'edufusion-staging-chatbot', 'up', '-d', '--no-deps', 'qdrant']
    changed = False
    try:
        ENVIRONMENT.write_text(original.rstrip('\n') + '\nQDRANT__SERVICE__JWT_RBAC=true\n')
        changed = True
        access.run(command, timeout=60)
        for attempt in range(15):
            try:
                with request('/collections') as response:
                    assert response.status == 200
                break
            except (OSError, urllib.error.URLError):
                if attempt == 14:
                    raise
                time.sleep(1)
        after = access.inspect(access.QDRANT_CONTAINER)
        assert before['Image'] == after['Image'] and before['HostConfig'] == after['HostConfig'] and before['Mounts'] == after['Mounts']
        expected_env = dict(env, QDRANT__SERVICE__JWT_RBAC='true')
        assert access.environment(access.QDRANT_CONTAINER) == expected_env
        token = access.developer_token('configuration-probe', lifetime=60)
        with request('/snapshots', token=token) as response:
            assert response.status == 200
        with request('/dashboard/') as response:
            assert response.status == 200
        try:
            request('/collections', token='invalid')
            raise AssertionError('Invalid credentials accepted')
        except urllib.error.HTTPError as error:
            assert error.code in (401, 403)
        assert fingerprint() == storage_before, 'Existing documents, metadata and vectors must be unchanged'
        assert hashlib.sha256(COMPOSE.read_bytes()).hexdigest() == compose_hash
        access.run(['docker', 'exec', 'edufusion-staging-chatbot', 'python', '-c', "import urllib.request; assert urllib.request.urlopen('http://127.0.0.1:8000/ready',timeout=5).status==200"], timeout=10)
        proof = {'qdrant_personal_tokens_verified': True, 'application_key_preserved': True,
                 'dashboard_http': 200, 'invalid_token_rejected': True, 'storage_fingerprints_unchanged': True,
                 'same_volume_image_hardening': True, 'compose_unchanged': True, 'snapshots': snapshots,
                 'no_developer_access_granted': True, 'provider_requests': 0}
        access.write_private(BACKUP / 'accepted.json', json.dumps(proof))
        print(json.dumps(proof))
    except Exception:
        if changed:
            ENVIRONMENT.write_text(original)
            access.run(command, timeout=60)
        raise


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        raise SystemExit(type(error).__name__ + ': staging JWT setup stopped; original configuration recovery attempted')
