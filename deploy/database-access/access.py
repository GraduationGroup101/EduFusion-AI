#!/usr/bin/env python3
"""Staging-only, individually verified SSH/database onboarding. No application secrets leave root custody."""
import argparse
import base64
import grp
import hashlib
import hmac
import json
import os
from pathlib import Path
import pwd
import re
import secrets
import subprocess
import sys
import time

DEVELOPERS = ('nizar', 'basem', 'abdullah_sh', 'moe')
GROUP = 'edufusion-db-developers'
ROOT = Path('/etc/edufusion-db-access')
SCRIPT = '/usr/local/lib/edufusion-db-access/access.py'
PG_CONTAINER = 'staging-postgres-c92ua0-postgres-1'
MONGO_CONTAINER = 'edufusion-staging-chatbot-mongo'
QDRANT_CONTAINER = 'edufusion-staging-chatbot-qdrant'
SSH_CONFIG = Path('/etc/ssh/sshd_config.d/70-edufusion-db-developers.conf')


def run(args, data=None, timeout=20):
    result = subprocess.run(args, input=data, text=True, capture_output=True, timeout=timeout)
    if result.returncode:
        raise RuntimeError('Bounded administration command failed: ' + args[0])
    return result.stdout.strip()


def inspect(name):
    return json.loads(run(['docker', 'inspect', name]))[0]


def environment(container):
    return dict(value.split('=', 1) for value in inspect(container)['Config']['Env'] if '=' in value)


def targets():
    # Fixed container and network identities deliberately exclude dokploy-postgres.
    return {
        'postgres': inspect(PG_CONTAINER)['NetworkSettings']['Networks']['edufusion-staging-academic-private']['IPAddress'],
        'mongo': inspect(MONGO_CONTAINER)['NetworkSettings']['Networks']['edufusion-staging-chatbot-storage']['IPAddress'],
        'qdrant': inspect(QDRANT_CONTAINER)['NetworkSettings']['Networks']['edufusion-staging-chatbot-storage']['IPAddress'],
    }


def write_private(path, value):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temp = path.with_suffix('.new')
    temp.write_text(value)
    temp.chmod(0o600)
    os.replace(temp, path)


def postgres(sql):
    # Bootstrap credential is read only inside its original container.
    command = 'PGPASSWORD=$(cat "$POSTGRES_PASSWORD_FILE") exec psql -h 127.0.0.1 -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres'
    return run(['docker', 'exec', '-i', PG_CONTAINER, 'sh', '-c', command], sql)


def mongo(js):
    preamble = """const fs=require('fs');const secret=(key)=>process.env[key]||(process.env[key+'_FILE']?fs.readFileSync(process.env[key+'_FILE'],'utf8').trim():'');
const client=new Mongo('mongodb://'+encodeURIComponent(secret('MONGO_INITDB_ROOT_USERNAME'))+':'+encodeURIComponent(secret('MONGO_INITDB_ROOT_PASSWORD'))+'@127.0.0.1:27017/admin');
"""
    return run(['docker', 'exec', '-i', MONGO_CONTAINER, 'mongosh', '--quiet', '--nodb'], preamble + js)


def developer_token(name, lifetime=604800):
    env = environment(QDRANT_CONTAINER)
    if env.get('QDRANT__SERVICE__JWT_RBAC', '').lower() != 'true':
        raise RuntimeError('Enable and verify Qdrant JWT RBAC before onboarding')
    encode = lambda value: base64.urlsafe_b64encode(value).rstrip(b'=')
    head = encode(json.dumps({'alg': 'HS256', 'typ': 'JWT'}, separators=(',', ':')).encode())
    now = int(time.time())
    payload = encode(json.dumps({'sub': name, 'access': 'm', 'iat': now,
                                 'exp': now + lifetime, 'jti': secrets.token_hex(16)}, separators=(',', ':')).encode())
    data = head + b'.' + payload
    signature = hmac.new(env['QDRANT__SERVICE__API_KEY'].encode(), data, hashlib.sha256).digest()
    return (data + b'.' + encode(signature)).decode()


def prepare():
    ROOT.mkdir(mode=0o700, exist_ok=True)
    try:
        grp.getgrnam(GROUP)
    except KeyError:
        run(['groupadd', '--system', GROUP])
    for name in DEVELOPERS:
        account = 'efdb_' + name
        try:
            user = pwd.getpwnam(account)
            assert user.pw_dir == '/home/' + account and user.pw_gid == grp.getgrnam(GROUP).gr_gid
        except KeyError:
            run(['useradd', '--create-home', '--gid', GROUP, '--shell', '/bin/sh', '--password', '*', account])
        home = Path('/home') / account
        home.chmod(0o700)
        # No key, database login or password is created by preparation.
    addresses = targets()
    config = f'''# Staging database tunnels only; existing operator access is unchanged.
Match Group {GROUP}
    AuthenticationMethods publickey
    PasswordAuthentication no
    KbdInteractiveAuthentication no
    AllowTcpForwarding local
    AllowStreamLocalForwarding no
    PermitOpen {addresses['postgres']}:5432 {addresses['mongo']}:27017 {addresses['qdrant']}:6333
    PermitListen none
    GatewayPorts no
    PermitTTY no
    PermitTunnel no
    X11Forwarding no
    AllowAgentForwarding no
    ForceCommand /usr/bin/python3 {SCRIPT} deliver
Match all
'''
    previous_config = SSH_CONFIG.read_text() if SSH_CONFIG.exists() else None
    if previous_config is not None and not (ROOT / 'ssh-config-before').exists():
        write_private(ROOT / 'ssh-config-before', previous_config)
    write_private(SSH_CONFIG, config)
    try:
        run(['sshd', '-t'])
        run(['systemctl', 'reload', 'ssh'])
    except Exception:
        if previous_config is None:
            SSH_CONFIG.unlink()
        else:
            write_private(SSH_CONFIG, previous_config)
        run(['sshd', '-t'])
        run(['systemctl', 'reload', 'ssh'])
        raise
    write_private(ROOT / 'targets.json', json.dumps(addresses))
    # Limit these future logins to application databases without changing any
    # application's grants or the cluster's PUBLIC connection privileges.
    hba = run(['docker', 'exec', PG_CONTAINER, 'sh', '-c', 'cat "$PGDATA/pg_hba.conf"'])
    if '# EduFusion developer database allowlist' not in hba:
        names = ','.join('edufusion_dev_' + name for name in DEVELOPERS)
        block = '# EduFusion developer database allowlist\n'
        for address in ['0.0.0.0/0', '::/0']:
            block += f'host edufusion_academic_protected,edufusion_synthetic {names} {address} scram-sha-256\n'
            block += f'host all {names} {address} reject\n'
        write_private(ROOT / 'pg-hba-before.conf', hba + '\n')
        run(['docker', 'exec', '-i', PG_CONTAINER, 'sh', '-c', 'cat > "$PGDATA/pg_hba.conf"'], block + hba + '\n')
        try:
            assert postgres('SELECT count(*) FROM pg_hba_file_rules WHERE error IS NOT NULL;') == '0'
            assert postgres('SELECT pg_reload_conf();') == 't'
        except Exception:
            run(['docker', 'exec', '-i', PG_CONTAINER, 'sh', '-c', 'cat > "$PGDATA/pg_hba.conf"'], hba + '\n')
            postgres('SELECT pg_reload_conf();')
            raise
    print(json.dumps({'prepared': list(DEVELOPERS), 'keys_required': True, 'new_database_grants': False}))


def activate(name, public_key, fingerprint):
    if name not in DEVELOPERS:
        raise PermissionError('Developer is not on the approved list')
    raw = Path(public_key).read_text().strip()
    if '\n' in raw or not re.fullmatch(r'(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp256) [A-Za-z0-9+/]+={0,3}( .*)?', raw):
        raise ValueError('A single public key without authorized_keys options is required')
    # Fingerprint the exact bytes being enrolled, not a second read of a file
    # that could change between verification and authorized_keys installation.
    actual = run(['ssh-keygen', '-lf', '-'], raw).split()[1]
    if not fingerprint.startswith('SHA256:') or actual != fingerprint:
        raise RuntimeError('Identity verification must include the matching out-of-band key fingerprint')
    account = 'efdb_' + name
    home = Path('/home') / account
    key_file = home / '.ssh/authorized_keys'
    if key_file.exists() and key_file.read_text().strip():
        raise RuntimeError('Account already enrolled; no silent key or credential replacement')
    user = pwd.getpwnam(account)
    credentials_file = home / '.config/edufusion/credentials.json'
    if credentials_file.exists():
        raise RuntimeError('Incomplete prior enrollment requires operator review')
    # Fail before any grants if independent Qdrant credentials are unavailable.
    token = developer_token(name)
    app_db = environment('edufusion-staging-chatbot')['MONGO_DB_NAME']
    if app_db != 'edufusion_chatbot_staging':
        raise RuntimeError('Unexpected MongoDB database; no grants made')
    pg_password, mongo_password = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    role = 'edufusion_dev_' + name
    # Owner membership is limited to the two application databases. No SUPERUSER,
    # CREATEROLE, CREATEDB, replication, server-file or Dokploy privileges.
    postgres(f"BEGIN; CREATE ROLE {role} LOGIN INHERIT NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION NOBYPASSRLS PASSWORD '{pg_password}'; GRANT edufusion_db_user,edufusion_synthetic_owner TO {role}; COMMIT;")
    mongo('const app=client.getDB(' + json.dumps(app_db) + ');if(app.getUser(' + json.dumps(role) + '))throw Error("User exists");app.createUser(' + json.dumps({'user': role, 'pwd': mongo_password, 'roles': [{'role': 'dbOwner', 'db': app_db}]}) + ');')
    bundle = {'host': '57.131.165.60', 'ssh_user': account, 'targets': targets(),
              'postgres': {'user': role, 'password': pg_password, 'databases': ['edufusion_academic_protected', 'edufusion_synthetic']},
              'mongo': {'user': role, 'password': mongo_password, 'database': app_db, 'authSource': app_db},
              'qdrant': {'token': token, 'expires_in_hours': 168}}
    write_private(credentials_file, json.dumps(bundle, indent=2))
    for path in [home / '.config', home / '.config/edufusion']:
        os.chown(path, user.pw_uid, user.pw_gid)
    os.chown(credentials_file, user.pw_uid, user.pw_gid)
    key_file.parent.mkdir(mode=0o700, exist_ok=True)
    write_private(key_file, 'restrict,port-forwarding ' + ' '.join(raw.split()[:2]) + '\n')
    os.chown(key_file.parent, user.pw_uid, user.pw_gid)
    os.chown(key_file, user.pw_uid, user.pw_gid)
    write_private(ROOT / (name + '.json'), json.dumps({'name': name, 'fingerprint': actual, 'verified_at': int(time.time())}))
    print(json.dumps({'enrolled': name, 'fingerprint': actual, 'credential_delivery': 'personal SSH credentials command'}))


def deliver():
    account = pwd.getpwuid(os.getuid()).pw_name
    if account not in ['efdb_' + name for name in DEVELOPERS] or os.environ.get('SSH_ORIGINAL_COMMAND') != 'credentials':
        raise RuntimeError('Only the credentials command is permitted; use ssh -N for tunnels')
    # This output goes directly to the verified developer's encrypted SSH session.
    print((Path(pwd.getpwuid(os.getuid()).pw_dir) / '.config/edufusion/credentials.json').read_text())


def renew(name):
    assert name in DEVELOPERS and (ROOT / (name + '.json')).exists()
    path = Path('/home/efdb_' + name + '/.config/edufusion/credentials.json')
    bundle = json.loads(path.read_text())
    bundle['qdrant']['token'] = developer_token(name)
    user = pwd.getpwnam('efdb_' + name)
    write_private(path, json.dumps(bundle, indent=2)); os.chown(path, user.pw_uid, user.pw_gid)
    print('Personal Qdrant token renewed for seven days; passwords unchanged')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['prepare', 'activate', 'deliver', 'renew'])
    parser.add_argument('--developer', choices=DEVELOPERS)
    parser.add_argument('--public-key')
    parser.add_argument('--verified-fingerprint')
    args = parser.parse_args()
    if args.action == 'deliver':
        return deliver()
    if os.geteuid() != 0:
        raise PermissionError('Operator-only command')
    os.umask(0o077)
    if args.action == 'prepare':
        prepare()
    elif args.action == 'activate':
        assert args.developer and args.public_key and args.verified_fingerprint
        activate(args.developer, args.public_key, args.verified_fingerprint)
    else:
        renew(args.developer)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        # Never emit SQL, connection strings, subprocess output or secret values.
        raise SystemExit(type(error).__name__ + ': database onboarding stopped; review operator prerequisites')
