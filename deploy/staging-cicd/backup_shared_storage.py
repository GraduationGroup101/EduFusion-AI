"""Consistent cold backup of only the existing staging Chatbot storage.

Not executed by this review. Run as root on OVH only in an approved short
staging maintenance window, with no in-flight application/provider requests.
Never prints data, environment values or credentials. No restore/cleanup path.
"""
import argparse
import fcntl
from datetime import datetime, timezone
import hashlib
import json
import os
import stat
from pathlib import Path
import subprocess


CONTAINERS = ('edufusion-staging-chatbot', 'edufusion-staging-chatbot-mongo',
              'edufusion-staging-chatbot-qdrant')
VOLUMES = {
    'edufusion-staging-chatbot-mongo-data': ('edufusion-staging-chatbot-mongo', '/data/db'),
    'edufusion-staging-chatbot-qdrant-data': ('edufusion-staging-chatbot-qdrant', '/qdrant/storage'),
}


def run(args, timeout=30):
    result = subprocess.run(args, capture_output=True, timeout=timeout)
    if result.returncode:
        raise RuntimeError('Bounded backup command failed: ' + args[0])
    return result.stdout


def inspect(name):
    return json.loads(run(['docker', 'inspect', name]))[0]


def save(path, value):
    with path.open('x', encoding='utf-8') as stream:
        json.dump(value, stream, indent=2)
    path.chmod(0o600)


def sha256(path):
    value = hashlib.sha256()
    with path.open('rb') as stream:
        while block := stream.read(1024 * 1024):
            value.update(block)
    return value.hexdigest()


def backup():
    assert os.geteuid() == 0, 'Run as root on the authorized OVH host'
    os.umask(0o077)
    before = {name: inspect(name) for name in CONTAINERS}
    assert all(c['State']['Running'] for c in before.values()), 'Expected all three services running'
    paths = {}
    volume_metadata = {}
    for volume, (container, target) in VOLUMES.items():
        metadata = json.loads(run(['docker', 'volume', 'inspect', volume]))[0]
        expected = Path('/var/lib/docker/volumes') / volume / '_data'
        actual = Path(metadata['Mountpoint']).resolve(strict=True)
        assert metadata['Name'] == volume and actual == expected, 'Volume path mismatch'
        assert any(m.get('Name') == volume and m['Destination'] == target
                   for m in before[container]['Mounts']), 'Unexpected volume mapping'
        paths[volume] = actual
        volume_metadata[volume] = metadata
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    parent = Path('/var/backups/edufusion-shared-knowledge')
    parent.mkdir(mode=0o700, exist_ok=True)
    assert parent.resolve() == parent, 'Backup root must not be a symlink'
    destination = parent / stamp
    destination.mkdir(mode=0o700)
    # Specifications contain private environment values: root-only custody.
    save(destination / 'private-container-specifications.json', before)
    save(destination / 'volume-metadata.json', volume_metadata)
    manifest = {'created_at_utc': stamp, 'complete': False, 'archives': {},
                'application_image': before[CONTAINERS[0]]['Image'],
                'storage_images': {n: before[n]['Image'] for n in CONTAINERS[1:]},
                'volumes': list(VOLUMES), 'restored': False}
    stopped = []
    failure = None
    try:
        # Stop the application first. Cleanly stopped stores then form one
        # consistent publication checkpoint; never tar an active database.
        for name in CONTAINERS:
            # A stop may take effect even if the client times out. Include it
            # in recovery before issuing the request, not only after success.
            stopped.append(name)
            run(['docker', 'stop', '--time', '60', name], timeout=75)
            status = inspect(name)['State']
            assert not status['Running'] and status['ExitCode'] == 0, 'Clean shutdown required'
        for volume, source in paths.items():
            archive = destination / (volume + '.tar')
            run(['nice', '-n', '15', 'ionice', '-c', '3', 'tar', '--numeric-owner',
                 '--acls', '--xattrs', '-cpf', str(archive), '-C', str(source), '.'], timeout=600)
            archive.chmod(0o600)
            manifest['archives'][volume] = {'file': archive.name, 'bytes': archive.stat().st_size,
                                            'sha256': sha256(archive)}
        manifest['complete'] = True
    except Exception as error:
        failure = type(error).__name__
    finally:
        # Retain all archives/specifications, including partial failed evidence.
        # Restart the same containers; never recreate stores, edit mounts or
        # invoke their first-run initialization scripts.
        restart_errors = []
        for name in reversed(stopped):
            try:
                run(['docker', 'start', name], timeout=30)
            except Exception:
                restart_errors.append(name)
        manifest['restart_errors'] = restart_errors
        manifest['failure_category'] = failure
        save(destination / 'manifest.json', manifest)
    after = {name: inspect(name) for name in CONTAINERS}
    assert all(after[name]['Id'] == before[name]['Id'] for name in CONTAINERS), 'Container identity changed'
    assert not manifest['restart_errors'] and all(c['State']['Running'] for c in after.values()), 'Service restart requires operator review'
    # No AI request: readiness checks only the existing local Mongo/Qdrant.
    ready = False
    import time
    for _ in range(15):
        try:
            run(['docker', 'exec', CONTAINERS[0], 'python', '-c',
                 "import urllib.request; assert urllib.request.urlopen('http://127.0.0.1:8000/ready',timeout=3).status==200"], timeout=5)
            ready = True
            break
        except Exception:
            time.sleep(2)
    save(destination / 'restart-verification.json', {'same_container_ids': True,
         'all_running': True, 'application_ready': ready, 'provider_calls': 0})
    assert ready and manifest['complete'], 'Backup/readiness incomplete; review root-only evidence'
    print(json.dumps({'backup': str(destination), 'complete': True,
                      'original_containers_preserved': True, 'provider_calls': 0}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--execute', action='store_true')
    parser.add_argument('--maintenance-approved', action='store_true')
    args = parser.parse_args()
    if not args.execute or not args.maintenance_approved:
        raise SystemExit('Execution requires both --execute and --maintenance-approved; no action performed.')
    assert os.geteuid() == 0, 'Run as root on the authorized OVH host'
    os.umask(0o077)
    lock = os.open('/run/lock/edufusion-staging-release.lock',
                   os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    info = os.fstat(lock)
    assert info.st_uid == 0 and stat.S_ISREG(info.st_mode), 'Unsafe release lock'
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise SystemExit('Another staging deployment or backup is active; no action performed.')
    backup()
