"""Reviewed, additive Backend migrations for the existing protected staging DB.

SQL is read from the immutable image, never executed as host application code.
Only the reviewed migration digests may run with the database-owner identity.
The runtime role, service specification and storage containers stay unchanged.
"""
from __future__ import annotations

import hashlib
import io
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import tarfile
import tempfile
import time
import urllib.parse

PG_CONTAINER = 'staging-postgres-c92ua0-postgres-1'
DATABASE = 'edufusion_academic_protected'
SERVICE = 'edufusion-stagingbackend-gubtpa'
RUNTIME_ROLE = 'edufusion_backend_runtime'
ADAPTER = 'postgres-auth-v1'
KEY_FILE = '/etc/edufusion-staging-cicd/backend-backup.key'
# Updated only with a reviewed controller installation, never from an app PR.
APPROVED = {'001_core.sql': 'c3df91834623ad30c0540ff8da2ff357da5f6b1df6e4630569093648d918c213',
 '002_gateway_state.sql': 'a15c4930c511b4b0c16126d7ac4acb7868c3f3ae046cb892d77407ec80a0e586',
 '003_clock_commands.sql': '7d23030d755b8f0b9cbc43a0128e18052dc016b6761f65f22ab5d510e8caf5c5',
 '004_pin_format.sql': '0d39eb0b65b9dbf0ef32b4b32cb52bdd8c98faa9ec9ea76158e4552926c649ad',
 '005_oral_exam.sql': 'fa1aed557d0022a7700bb640928cb5f2c6d0916d2052f956d2b88844a72d5d9c',
 '006_lecture_tools.sql': 'c516cf0da6e2073e3ae370bede8916b50918ad564a2171216e196112986fd89d',
 '007_oral_exam_connection.sql': '448bcb2fcc96b7ea02c2df1686a1add56bfb60ff57719c8e8a13a177f15375bb',
 '007_oral_exam_conversation.sql': '0cf3aaa36447d8b4b1d33fd1c115e367035370b57b5923593fbd5eedc273b751',
 '008_oral_exam_connection_attempt.sql': '1126a9e4754237e19c49d3e88c5c125037ffa1b07789d05b447e4d52d3585ed3',
 '010_scenario_applications.sql': 'c84f4deab36ada0ad48e94c48c5203795be7c99ad76c5b9b8e532d64dd05c9dd',
 '011_oral_exam_evaluation.sql': '870b20753df20d29d4d6ab6a84755b4f284084fd7e801d4d3bb054606b4c09e0',
 '012_lecture_library.sql': '5d774c31d4df410c2f938b886ee88931e3d97e6c6051bf33e8976c6fa719b46f',
 '012_oral_exam_grounding.sql': '19dae0339131cb9a8c8b1ef4ef20d2d0cf232609d5238c88fe2435d689000e90',
 '013_student_active.sql': '3dff202328d4a999a94f6d6262270d81841f2ef7c0b2eb8da647fb9b0a164cad',
 '015_auth_sessions.sql': '7239c02a0425a4987d013f0478edc3c4d5a6efc55cf72d02e58a6016cb9e49f8',
 '016_auth_identities.sql': 'dcf2e778cb1eff5beda3d451e7527c5a5f290287121cf607bc5a4b5802c27258',
 '017_auth_runtime_compatibility.sql': '7bb9ba757b4aa78b25179f92fd05a3adcef8b099006bb495a31cc4bd09faeb28',
 '018_legacy_session_exchange.sql': 'ec1a1a942aeb89e14eb26785feab4bd211ef8a62f450a1b2fec5d0f03c7ea9b8',
 '019_student_registration.sql': '64a7737e46e6114797fc92b0d7752f9a26eba87d9f71e9342b3c517cb6002bd5',
 '020_email_verification.sql': '3c48f675ae502b01213b077f20dc6069d367fee4fe39ca9feb4565a79cb9b8d7',
 '021_public_learners.sql': '58c8068fd67d46e70eec0425c50aed5fc9bb20d0f60aa099a282b4d89b8d9aa7'}


class MigrationDenied(RuntimeError):
    pass


def deny(reason):
    raise MigrationDenied(reason)


def execute(argv, *, data=None, env=None, timeout=90):
    result = subprocess.run(argv, input=data, env=env, capture_output=True, timeout=timeout)
    if result.returncode:
        deny('backend_migration_command_failed')
    if len(result.stdout) > 128 * 1024 * 1024:
        deny('backend_migration_output_limit')
    return result.stdout


def quote(value):
    return '"' + value.replace('"', '""') + '"'


def literal(value):
    return "'" + str(value).replace("'", "''") + "'"


def migration_files(archive):
    result = {}
    with tarfile.open(fileobj=io.BytesIO(archive)) as handle:
        for member in handle:
            name = member.name.removeprefix('./')
            if member.isdir() and name in ('.', ''):
                continue
            if (not member.isfile() or not re.fullmatch(r'\d+[A-Za-z0-9_]*\.sql', name)
                    or member.size > 128 * 1024 or name in result):
                deny('backend_unsafe_migration_archive')
            result[name] = handle.extractfile(member).read().replace(b'\r\n', b'\n')
    return result


def validate_migrations(files, applied):
    if not files or not set(applied).issubset(files):
        deny('backend_migration_history_not_preserved')
    for name, body in files.items():
        if hashlib.sha256(body).hexdigest() != APPROVED.get(name):
            deny('backend_migration_requires_review')
    return sorted(set(files) - set(applied))


def fingerprint_sql(table, columns):
    projection = ','.join(quote(c) for c in columns)
    return ("SELECT json_build_object('count',count(*),'sha256',encode(sha256(convert_to("
            "coalesce(string_agg(h,'' ORDER BY h),''),'UTF8')),'hex')) FROM "
            "(SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') h FROM "
            f"(SELECT {projection} FROM public.{quote(table)}) t) hashes")


class Psql:
    def __init__(self, container, user, database, password=None):
        self.argv = ['docker', 'exec', '-i']
        self.env = dict(os.environ)
        if password is not None:
            self.argv += ['-e', 'PGPASSWORD']
            self.env['PGPASSWORD'] = password
        self.argv += [container, 'psql', '-X', '-w', '-qAt', '-v', 'ON_ERROR_STOP=1',
                      '-v', 'VERBOSITY=sqlstate', '-U', user, '-d', database]
        self.errors = tempfile.TemporaryFile()
        self.process = subprocess.Popen(self.argv, env=self.env, stdin=subprocess.PIPE,
                                        stdout=subprocess.PIPE, stderr=self.errors, text=True)
        self.query("SET statement_timeout='60s'; SET TIME ZONE 'UTC'; SET extra_float_digits=1")

    def query(self, text):
        marker = 'END_' + secrets.token_hex(16)
        try:
            self.process.stdin.write(text.rstrip(';\n') + ';\nSELECT ' + literal(marker) + ';\n')
            self.process.stdin.flush()
        except (BrokenPipeError, OSError):
            deny('backend_migration_sql_failed')
        lines = []
        for line in self.process.stdout:
            if line.strip() == marker:
                return '\n'.join(lines).strip()
            lines.append(line.rstrip('\n'))
            if sum(map(len, lines)) > 8 * 1024 * 1024:
                deny('backend_migration_sql_output_limit')
        self.errors.seek(0)
        codes = re.findall(rb'(?:ERROR|FATAL):\s+([0-9A-Z]{5})\b', self.errors.read())
        deny('backend_migration_sql_' + (codes[-1].decode() if codes else 'failed'))

    def json(self, text):
        return json.loads(self.query(text))

    def close(self):
        try:
            self.process.stdin.close()
            self.process.wait(timeout=5)
        except (BrokenPipeError, subprocess.TimeoutExpired):
            self.process.kill()
            self.process.wait(timeout=5)
        self.process.stdout.close()
        self.errors.close()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()  # an unfinished transaction rolls back on disconnect


def columns(db):
    return db.json("SELECT json_object_agg(table_name,cols) FROM (SELECT table_name,"
                   "json_agg(column_name ORDER BY ordinal_position) cols FROM information_schema.columns "
                   "WHERE table_schema='public' GROUP BY table_name) t")


def fingerprints(db, original):
    return {table: db.json(fingerprint_sql(table, cols)) for table, cols in original.items()}


def normalized_schema(raw):
    return '\n'.join(line for line in raw.decode().splitlines()
                     if not line.startswith(('\\restrict ', '\\unrestrict ', '--'))).strip()


def apply(db, files, pending, *, preserve=True):
    db.query("BEGIN ISOLATION LEVEL REPEATABLE READ; SET LOCAL lock_timeout='5s'; "
             "SET LOCAL statement_timeout='60s'; SELECT pg_advisory_xact_lock(20260926)")
    original = columns(db)
    before = fingerprints(db, original) if preserve else None
    history = db.json('SELECT json_agg(name ORDER BY name) FROM edufusion_schema_migrations')
    for name in pending:
        if name in history:
            deny('backend_migration_history_changed')
        db.query(files[name].decode())
        db.query('INSERT INTO edufusion_schema_migrations(name) VALUES (' + literal(name) + ')')
    # The ledger gains rows; every original application row is otherwise equal,
    # including credentials and sessions. Compare old student columns only.
    if preserve:
        compare = {k: v for k, v in original.items() if k != 'edufusion_schema_migrations'}
        after = fingerprints(db, compare)
        if after != {k: v for k, v in before.items() if k in compare}:
            deny('backend_migration_existing_data_changed')
    applied = db.json('SELECT json_agg(name ORDER BY name) FROM edufusion_schema_migrations')
    if applied != sorted(set(history) | set(pending)):
        deny('backend_migration_ledger_mismatch')
    db.query('COMMIT')
    return {'applied': pending, 'original_rows_preserved': True, 'migration_count': len(applied)}


def image_files(image):
    container = execute(['docker', 'create', '--network', 'none', '--read-only',
                         '--entrypoint', '/bin/true', image]).decode().strip()
    try:
        return migration_files(execute(['docker', 'cp', container + ':/app/migrations/.', '-']))
    finally:
        execute(['docker', 'rm', container])


def node_probe(image, network_container, database_url, *, auth=False, accounts=None):
    # No owner credentials, other service credentials, sockets, mounts or ports.
    program = "const db=require('./src/db');(async()=>{await require('./src/db/readiness').assertDatabaseReady();"
    if auth:
        if not accounts:
            deny('backend_probe_fixtures_missing')
        program += 'const accounts=' + json.dumps(accounts) + ';'
        program += r"""
        const app=require('./src/app');const server=app.listen(0,'127.0.0.1');
        await new Promise(r=>server.once('listening',r));
        const base='http://127.0.0.1:'+server.address().port;
        const call=async(p,body,cookie,header=true)=>{
          const r=await fetch(base+p,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',
            ...(header?{'X-Requested-With':'migration-probe'}:{}),...(cookie?{Cookie:cookie}:{})},
            ...(body?{body:JSON.stringify(body)}:{})});
          return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
        const assert=require('node:assert/strict');
        try {
          for (const [username,password,role] of accounts) {
            const bad=await call('/api/auth/login',{username,password:'wrong'});assert.equal(bad.status,401);
            const login=await call('/api/auth/login',{username,password});assert.equal(login.status,200);
            assert.equal(login.body.user.role,role);assert.ok(login.cookie);assert.equal(login.body.token,undefined);
            assert.equal((await call('/api/auth/me',null,login.cookie)).status,200);
            assert.equal((await call('/api/admin/clock',null,login.cookie)).status,role==='admin'?200:403);
            assert.equal((await call('/api/auth/logout',{},login.cookie,false)).status,403);
            assert.equal((await call('/api/auth/logout',{},login.cookie)).status,200);
            assert.equal((await call('/api/auth/me',null,login.cookie)).status,401);
          }
          assert.equal((await call('/api/auth/register-student',{})).status,403);
          assert.equal((await call('/api/auth/providers')).body.google_signup,false);
        } finally { await new Promise(r=>server.close(r)); }
        """
    program += "await db.pool.end();console.log('backend_database_probe_passed')})().catch(()=>process.exit(1));"
    env = {**os.environ, 'DATABASE_URL': database_url, 'DB_SSL': 'false', 'NODE_ENV': 'test',
           'JWT_SECRET': 'isolated-migration-probe-secret-only'}
    args = ['docker', 'run', '--rm', '--network', 'container:' + network_container,
            '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges:true',
            '--memory', '384m', '--pids-limit', '96']
    for key in ['DATABASE_URL', 'DB_SSL', 'NODE_ENV', 'JWT_SECRET']:
        args += ['-e', key]
    execute(args + ['--entrypoint', 'node', image, '-e', program], env=env, timeout=90)


def unused_probe_id(db, table, column, *, staff=False):
    # Imported data, earlier tests or real staff may occupy any fixed test ID.
    # Find a fresh ID in the isolated copy; never overwrite an existing account.
    for _ in range(32):
        value = (2147483648 if staff else 1) + secrets.randbelow(2147483647)
        if db.query('SELECT count(*) FROM ' + quote(table) + ' WHERE ' + quote(column) + '=' + str(value)) == '0':
            return value
    deny('backend_probe_identity_space_unavailable')


def prepare_backend(docker, policy, image, sha, receipt_dir, *, ops, rehearse_only=False):
    if (policy.get('backend_migrations') != ADAPTER or policy.get('service') != SERVICE
            or policy.get('repository') != 'GraduationGroup101/EduFusion-AI' or policy.get('branch') != 'main'):
        deny('backend_migration_policy_mismatch')
    pg = json.loads(execute(['docker', 'inspect', PG_CONTAINER]))[0]
    if pg['Name'] != '/' + PG_CONTAINER or not pg['State']['Running']:
        deny('backend_application_postgres_identity_mismatch')
    pg_env = dict(x.split('=', 1) for x in pg['Config']['Env'])
    password = pg_env.get('POSTGRES_PASSWORD')
    if not password and pg_env.get('POSTGRES_PASSWORD_FILE'):
        password = execute(['docker', 'exec', PG_CONTAINER, 'cat', pg_env['POSTGRES_PASSWORD_FILE']]).decode().strip()
    if not password:
        deny('backend_migration_owner_unavailable')
    current = docker.service(SERVICE)
    runtime_env = dict(x.split('=', 1) for x in current['Spec']['TaskTemplate']['ContainerSpec']['Env'])
    url = urllib.parse.urlsplit(runtime_env['DATABASE_URL'])
    if url.path != '/' + DATABASE or urllib.parse.unquote(url.username or '') != RUNTIME_ROLE:
        deny('backend_protected_database_binding_mismatch')
    user = pg_env['POSTGRES_USER']
    files = image_files(image)
    with Psql(PG_CONTAINER, user, DATABASE, password) as db:
        applied = db.json('SELECT json_agg(name ORDER BY name) FROM edufusion_schema_migrations')
        pending = validate_migrations(files, applied)
        if not pending:
            ops.private_json(Path(receipt_dir) / 'migrations.json', {'status': 'current', 'commit': sha,
                             'migration_count': len(applied), 'runtime_ddl_granted': False}, exclusive=True)
            return
        ops.root_owned(KEY_FILE)
        if Path(KEY_FILE).stat().st_mode & 0o077:
            deny('backend_backup_key_permissions')
        key = Path(KEY_FILE).read_bytes()
        if len(key) != 32:
            deny('backend_backup_key_invalid')
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SET LOCAL statement_timeout='60s'")
        snapshot = db.query('SELECT pg_export_snapshot()')
        original = columns(db)
        source_fingerprints = fingerprints(db, original)
        roles = db.json("SELECT json_agg(rolname) FROM pg_roles WHERE rolname !~ '^pg_'")
        database_meta = db.json("SELECT json_build_object('owner',pg_get_userbyid(datdba),'acl',datacl," 
                                "'encoding',pg_encoding_to_char(encoding),'collate',datcollate,'ctype',datctype) "
                                "FROM pg_database WHERE datname=current_database()")
        owner_env = {**os.environ, 'PGPASSWORD': password}
        pg_args = ['docker', 'exec', '-i', '-e', 'PGPASSWORD', PG_CONTAINER]
        dump = execute(pg_args + ['pg_dump', '-w', '-U', user, '-d', DATABASE, '-Fc',
                                  '--snapshot=' + snapshot, '--lock-wait-timeout=5000'], env=owner_env)
        source_schema = execute(pg_args + ['pg_dump', '-w', '-U', user, '-d', DATABASE,
                                          '--schema-only', '--snapshot=' + snapshot], env=owner_env)
        role_dump = execute(pg_args + ['pg_dumpall', '-w', '-U', user, '--roles-only', '--no-role-passwords'], env=owner_env)
        db.query('COMMIT')
        backup = Path('/var/backups/edufusion-staging-releases/backend') / (sha + '-' + str(time.time_ns()))
        backup.mkdir(parents=True, mode=0o700)
        nonce = secrets.token_bytes(12)
        encrypted = nonce + AESGCM(key).encrypt(nonce, dump, sha.encode())
        encrypted_path = backup / 'academic.dump.aesgcm'
        encrypted_path.write_bytes(encrypted)
        encrypted_path.chmod(0o600)
        # Test the saved bytes, rather than restoring the in-memory original.
        saved = encrypted_path.read_bytes()
        recovered = AESGCM(key).decrypt(saved[:12], saved[12:], sha.encode())
        if recovered != dump:
            deny('backend_backup_decryption_mismatch')
        (backup / 'roles-no-passwords.sql').write_bytes(role_dump)
        (backup / 'schema.sql').write_bytes(source_schema)
        ops.private_json(backup / 'source-manifest.json', {'commit': sha, 'database': DATABASE,
                         'database_metadata': database_meta, 'columns': original, 'tables': source_fingerprints,
                         'archive_sha256': hashlib.sha256(dump).hexdigest(),
                         'encrypted_sha256': hashlib.sha256(saved).hexdigest()})
        clone = 'edufusion-auth-restore-' + secrets.token_hex(6)
        clone_db = 'edufusion_auth_restore'
        restore_user = user
        clone_password = secrets.token_urlsafe(32)
        try:
            execute(['docker', 'run', '-d', '--name', clone, '--network', 'none', '--read-only',
                     '--user', '999:999', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges:true',
                     '--memory', '768m', '--pids-limit', '128',
                     '--tmpfs', '/var/lib/postgresql:rw,uid=999,gid=999,mode=0700,size=512m',
                     '--tmpfs', '/var/run/postgresql:rw,uid=999,gid=999,mode=0775,size=8m',
                     '--tmpfs', '/tmp:rw,size=64m',
                     '-e', 'POSTGRES_USER=' + restore_user, '-e', 'POSTGRES_DB=' + clone_db,
                     '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', pg['Image']])
            for attempt in range(30):
                ready = subprocess.run(['docker', 'exec', clone, 'pg_isready', '-U', restore_user, '-d', clone_db],
                                       capture_output=True, timeout=5)
                if not ready.returncode:
                    break
                time.sleep(1)
            else:
                deny('backend_restore_not_ready')
            with Psql(clone, restore_user, clone_db) as restored:
                for role in roles:
                    if role != restore_user:
                        restored.query('CREATE ROLE ' + quote(role) + ' NOLOGIN')
                restored.query('ALTER DATABASE ' + quote(clone_db) + ' OWNER TO ' + quote(database_meta['owner']))
            execute(['docker', 'exec', '-i', clone, 'pg_restore', '-w', '-U', restore_user,
                     '-d', clone_db, '--exit-on-error', '--single-transaction'], data=recovered)
            restored_schema = execute(['docker', 'exec', clone, 'pg_dump', '-U', restore_user,
                                       '-d', clone_db, '--schema-only'])
            if normalized_schema(source_schema) != normalized_schema(restored_schema):
                deny('backend_restored_schema_mismatch')
            with Psql(clone, restore_user, clone_db) as restored:
                if fingerprints(restored, original) != source_fingerprints:
                    deny('backend_restored_data_mismatch')
                rehearsal = apply(restored, files, pending)
                # Runtime can authenticate but still cannot write academic data.
                restored.query('ALTER ROLE ' + quote(RUNTIME_ROLE) + ' LOGIN PASSWORD ' + literal(clone_password))
                privileges = restored.json("SELECT json_build_object('student_insert',has_table_privilege("
                    + literal(RUNTIME_ROLE) + ",'students','INSERT'),'enrollment_write',has_table_privilege("
                    + literal(RUNTIME_ROLE) + ",'enrollments','UPDATE'),'prediction_insert',has_table_privilege("
                    + literal(RUNTIME_ROLE) + ",'predictions','INSERT'))")
                if any(privileges.values()):
                    deny('backend_academic_write_privilege_detected')
                # Fixtures are created only in the isolated restored database.
                student_id = unused_probe_id(restored, 'students', 'id_student')
                staff_id = unused_probe_id(restored, 'app_users', 'id', staff=True)
                staff_name = 'migration-probe-' + secrets.token_hex(8)
                restored.query("INSERT INTO students(id_student,student_name,pin_hash,pin_format) VALUES ("
                               + str(student_id) + ",'Migration probe','migration-student-pin','legacy')")
                # A >32-bit staff ID exercises the imported schema's real type.
                hash_program = "process.stdout.write(require('bcryptjs').hashSync('migration-staff-password',4))"
                staff_hash = execute(['docker', 'run', '--rm', '--network', 'none', '--read-only',
                                      '--entrypoint', 'node', image, '-e', hash_program]).decode()
                restored.query("INSERT INTO app_users(id,username,password_hash,role) VALUES ("
                               + str(staff_id) + ',' + literal(staff_name) + ',' + literal(staff_hash) + ",'admin')")
            clone_url = 'postgresql://' + RUNTIME_ROLE + ':' + clone_password + '@127.0.0.1:5432/' + clone_db
            node_probe(image, clone, clone_url, auth=True, accounts=[
                [str(student_id), 'migration-student-pin', 'student'],
                [staff_name, 'migration-staff-password', 'admin']])
            old_image = current['Spec']['TaskTemplate']['ContainerSpec']['Image']
            node_probe(old_image, clone, clone_url)
            ops.private_json(backup / 'restore-verified.json', {'exact_archive_restored': True,
                             'schema_and_all_table_hashes_match': True, 'candidate_auth_passed': True,
                             'previous_image_read_compatible': True, 'rehearsal': rehearsal}, exclusive=True)
        finally:
            # Only this fresh, random, portless/tmpfs rehearsal container.
            if re.fullmatch(r'edufusion-auth-restore-[0-9a-f]{12}', clone):
                execute(['docker', 'rm', '-f', clone])
        # Recheck history after backup/rehearsal, then one atomic transaction.
        now_applied = db.json('SELECT json_agg(name ORDER BY name) FROM edufusion_schema_migrations')
        if now_applied != applied:
            deny('backend_migration_history_changed')
        if rehearse_only:
            ops.private_json(Path(receipt_dir) / 'rehearsal.json', {'commit': sha, 'backup': str(backup),
                             'restore_verified': True, 'staging_schema_changed': False}, exclusive=True)
            return
        outcome = apply(db, files, pending)
        ops.private_json(Path(receipt_dir) / 'migrations.json', {'status': 'migrated', 'commit': sha,
                         'backup': str(backup), 'restore_verified': True, 'runtime_ddl_granted': False,
                         'previous_image_read_compatible': True, **outcome}, exclusive=True)
