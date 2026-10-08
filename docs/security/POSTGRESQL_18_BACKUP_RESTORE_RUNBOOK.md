# PostgreSQL 18 backup and isolated restore runbook

Status on 2026-10-09: **BACKUP UNVERIFIED; RESTORE REHEARSAL UNVERIFIED.** The user confirmed there is no authorized local connection configuration. No credentials were requested, constructed or printed. The Render read-only SQL connector is not a `pg_dump` transport. Commands below are a future operator procedure, not executed actions or authorization to change production.

The selected eventual primary is PostgreSQL 18 inside Dokploy on EduFusion's VPS. Encrypted recoverable copies must also exist outside that VPS. See [target decision](POSTGRESQL_TARGET_DECISION.md) and [operational report](PHASE_0_OPERATIONAL_GATES_REPORT.md).

## 1. Operator prerequisites and custody

Use a restricted Linux operator host with pinned PostgreSQL **18** client tools, at least as new as the source (currently 18.6), Python 3, `age`, an authenticated off-server object-store client and Docker for the isolated rehearsal. Record exact versions/image digest. Source credentials must be provisioned independently through a protected `PGSERVICEFILE` and `PGPASSFILE`, never a command-line URI. Use source TLS verification (`sslmode=verify-full` and the approved CA). Obtain the actual connection details from the authorized owner; do not infer a connection string from identifiers in these documents.

Use a separate authorized backup identity if available, with sufficient read access to every table/sequence and necessary catalogs. Do not change production grants during this procedure. A missing permission is a failed gate. A full logical dump contains academic records, PIN/password hashes, private transcripts and exam content even though the roles export below excludes role passwords. Keep plaintext in encrypted restricted scratch storage; do not upload it to Git, CI artifacts, chat or logs. Establish backup custodians, encryption recipients, independent recovery-key custody, retention and an approved data-access policy first.

Example operator variables below are **file paths and service aliases**, not credentials:

```bash
set -euo pipefail
umask 077
export PGSERVICEFILE=/secure/operator/pg_service.conf
export PGPASSFILE=/secure/operator/pgpass
export PGSERVICE=edufusion_backup_source
export PGOPTIONS='-c default_transaction_read_only=on -c timezone=UTC -c extra_float_digits=1'
TASK_BACKUP_DIR=/secure/encrypted-scratch/edufusion-2026-10-09T000000Z
TASK_SQL_DIR=/secure/reviewed-edufusion/docs/security/operational-gates/2026-10-09
mkdir -m 700 "$TASK_BACKUP_DIR"
pg_dump --version
pg_restore --version
psql -X -v ON_ERROR_STOP=1 -Atc \
  'SELECT version(), current_database(), current_setting('"'"'transaction_read_only'"'"'), current_setting('"'"'TimeZone'"'"'), current_setting('"'"'extra_float_digits'"'"');' \
  > "$TASK_BACKUP_DIR/source-version.txt"
```

The timestamp in the example directory is a placeholder: choose a new unique timestamp for the actual execution. Do not reuse/overwrite an earlier archive. Verify password-file permissions are 0600. Review the checked-in SQL files before execution; they are SELECT-only metadata/hash/integrity queries tied to the currently observed 24-table schema. If inventory has changed, stop and extend that reviewed manifest before continuing. They return counts/digests, not private row contents.

## 2. One consistent data snapshot

Run the following in **terminal A**, keeping this `psql` session and transaction open. Disable session/terminal recording of private data. Source reads may impose load; run during an agreed quiet period, bound lock waits and cancel if service health degrades.

```bash
psql -X -v ON_ERROR_STOP=1
```

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '10min';
SELECT pg_export_snapshot();
```

Copy the returned snapshot identifier (not a credential) into terminal B as `TASK_SOURCE_SNAPSHOT`. **Do not commit terminal A until terminal B's dump and schema dump succeed and terminal A's manifest queries complete.** The exported snapshot ceases to be usable after its transaction ends. [PostgreSQL snapshot functions](https://www.postgresql.org/docs/18/functions-admin.html).

In terminal A, use absolute reviewed paths and a new backup directory, for example:

```sql
\pset format unaligned
\pset tuples_only on
\o /secure/encrypted-scratch/edufusion-2026-10-09T000000Z/source-catalog.json
\i /secure/reviewed-edufusion/docs/security/operational-gates/2026-10-09/catalog-inspection.sql
\o
\o /secure/encrypted-scratch/edufusion-2026-10-09T000000Z/source-data.json
\i /secure/reviewed-edufusion/docs/security/operational-gates/2026-10-09/data-integrity-inspection.sql
\o
\o /secure/encrypted-scratch/edufusion-2026-10-09T000000Z/source-checks.json
\i /secure/reviewed-edufusion/docs/security/operational-gates/2026-10-09/check-constraints-inspection.sql
\o
\o /secure/encrypted-scratch/edufusion-2026-10-09T000000Z/source-sequences.json
\i /secure/reviewed-edufusion/docs/security/operational-gates/2026-10-09/sequence-state-inspection.sql
\o
```

In **terminal B**, with the same service/passfile and PGOPTIONS configuration:

```bash
TASK_SOURCE_SNAPSHOT='replace-with-exported-snapshot-id'
pg_dump --format=custom --snapshot="$TASK_SOURCE_SNAPSHOT" \
  --lock-wait-timeout=5000 --file="$TASK_BACKUP_DIR/edufusion.dump"
pg_dump --schema-only --snapshot="$TASK_SOURCE_SNAPSHOT" \
  --lock-wait-timeout=5000 --file="$TASK_BACKUP_DIR/source-schema.sql"
```

No table/schema filters, `--no-owner`, `--no-acl`, `--clean` or destructive operations are permitted. A custom archive preserves schema, all data, sequences, views, functions/triggers if present, migration-ledger rows and object ownership/grants. Check both exit statuses; inspect private stderr for permission/lock problems. Do not accept a partially written archive. [PostgreSQL pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html).

Export cluster roles without password hashes and retain the original export for review:

```bash
pg_dumpall --database="service=$PGSERVICE" --roles-only --no-role-passwords \
  > "$TASK_BACKUP_DIR/source-roles.sql"
pg_restore --list "$TASK_BACKUP_DIR/edufusion.dump" > "$TASK_BACKUP_DIR/archive.toc"
```

Role export is global and outside the exported data snapshot; record its timestamp and prevent concurrent authorized DDL/role changes during the capture. If the source account cannot export needed roles, an authorized owner must provide a password-free role/grant manifest. Do not silently omit it. Also retain database-level ACLs/settings separately: the custom dump without `--create` does not recreate the database itself. Capture this read-only output privately:

```bash
psql -X -v ON_ERROR_STOP=1 -Atc \
  'SELECT jsonb_build_object('"'"'database'"'"',datname,'"'"'owner'"'"',pg_get_userbyid(datdba),'"'"'acl'"'"',datacl::text,'"'"'encoding'"'"',pg_encoding_to_char(encoding),'"'"'collate'"'"',datcollate,'"'"'ctype'"'"',datctype) FROM pg_database WHERE datname=current_database();' \
  > "$TASK_BACKUP_DIR/source-database-acl.json"
psql -X -v ON_ERROR_STOP=1 -Atc \
  'SELECT coalesce(jsonb_agg(jsonb_build_object('"'"'database'"'"',d.datname,'"'"'role'"'"',r.rolname,'"'"'settings'"'"',s.setconfig)),'"'"'[]'"'"'::jsonb) FROM pg_db_role_setting s LEFT JOIN pg_database d ON d.oid=s.setdatabase LEFT JOIN pg_roles r ON r.oid=s.setrole;' \
  > "$TASK_BACKUP_DIR/source-role-settings.json"
```

Inspect settings privately: connection/provider credentials occasionally appear in unusual custom settings; scrub such values from shareable reports while keeping recovery-required information in encrypted custody. Do not expose catalog content beyond the approved audience. `--no-role-passwords` is the supported password-free roles option. [pg_dumpall](https://www.postgresql.org/docs/18/app-pg-dumpall.html).

Only after all required captures succeed, `COMMIT;` and exit terminal A. Long-lived snapshots are not a permanent backup mechanism. Record start/end, tool versions, source version, snapshot ID and revision of each inspection SQL in `backup-manifest.txt`.

## 3. Encrypt and independently store

Use a reviewed file containing **public encryption recipients**, not a private identity. The destination below is an independently hosted, private off-server store; provision its credentials outside the repository. Do not assume Dokploy's database backup automatically provides client-side archive encryption.

```bash
(cd "$TASK_BACKUP_DIR" && sha256sum edufusion.dump source-schema.sql source-roles.sql \
  source-catalog.json source-data.json source-checks.json source-sequences.json \
  source-database-acl.json source-role-settings.json backup-manifest.txt > SHA256SUMS)
tar -C "$TASK_BACKUP_DIR" -cf - . | \
  age -R /secure/operator/backup-public-recipients.txt \
  -o "${TASK_BACKUP_DIR}.tar.age"
TASK_BACKUP_ID=${TASK_BACKUP_DIR##*/}
(cd "$(dirname "$TASK_BACKUP_DIR")" && \
  sha256sum "${TASK_BACKUP_ID}.tar.age" > "${TASK_BACKUP_ID}.tar.age.sha256")
rclone copyto "${TASK_BACKUP_DIR}.tar.age" \
  "edufusion-offsite:private-backups/${TASK_BACKUP_ID}.tar.age"
rclone copyto "${TASK_BACKUP_DIR}.tar.age.sha256" \
  "edufusion-offsite:private-backups/${TASK_BACKUP_ID}.tar.age.sha256"
```

Use the actual unique timestamp consistently. Configure encryption, access logging, lifecycle/retention and immutability/versioning where supported. **Download from the independent store** into a fresh restricted encrypted scratch directory, compare the ciphertext checksum, decrypt with a recovery identity held independently of the Dokploy host, extract the authenticated archive and run `sha256sum -c SHA256SUMS`. A local archive alone or a successful upload alone fails this gate. Keep secrets and logs private. No plaintext cleanup command is prescribed here; destruction follows the separately approved retention policy after recovery acceptance.

Exact independent retrieval test on an authorized recovery host (with separately provisioned object-store authentication and protected `age` identity):

```bash
set -euo pipefail
umask 077
TASK_BACKUP_ID=edufusion-2026-10-09T000000Z
TASK_RECOVERY_DIR=/secure/recovery-encrypted-scratch/edufusion-independent-download
mkdir -m 700 "$TASK_RECOVERY_DIR"
rclone copyto "edufusion-offsite:private-backups/${TASK_BACKUP_ID}.tar.age" \
  "$TASK_RECOVERY_DIR/${TASK_BACKUP_ID}.tar.age"
rclone copyto "edufusion-offsite:private-backups/${TASK_BACKUP_ID}.tar.age.sha256" \
  "$TASK_RECOVERY_DIR/${TASK_BACKUP_ID}.tar.age.sha256"
(cd "$TASK_RECOVERY_DIR" && sha256sum -c "${TASK_BACKUP_ID}.tar.age.sha256")
age --decrypt -i /secure/recovery-key-custody/backup-identity.txt \
  -o "$TASK_RECOVERY_DIR/recovered.tar" "$TASK_RECOVERY_DIR/${TASK_BACKUP_ID}.tar.age"
tar -tf "$TASK_RECOVERY_DIR/recovered.tar" > "$TASK_RECOVERY_DIR/archive-paths.txt"
# Review this private list: only expected relative paths, no traversal or symlinks.
mkdir -m 700 "$TASK_RECOVERY_DIR/contents"
tar -xf "$TASK_RECOVERY_DIR/recovered.tar" -C "$TASK_RECOVERY_DIR/contents"
(cd "$TASK_RECOVERY_DIR/contents" && sha256sum -c SHA256SUMS)
```

Use that verified `contents/edufusion.dump` and manifest directory for restore and comparison below; replace `/secure/downloaded-and-decrypted` with its absolute path. These steps must succeed without relying on the original VPS or its credentials. Record independent retrieval/decryption success without exposing the identity file.

## 4. Fresh isolated PostgreSQL 18 destination

Never mount the source service/passfile or production network/config into the restore container. Create a unique container/network/volume on an isolated operator/test host, with **no published ports**, no application/worker/callback/scheduler, and a reviewed image digest. Generate the rehearsal admin password using the approved secret manager into a protected local file; do not print it. The source owner's production password is not needed and must not be reset.

```bash
# Resolve and record the approved PostgreSQL 18.6 Debian image digest beforehand.
TASK_RESTORE_IMAGE='postgres:18.6@sha256:replace-with-verified-digest'
TASK_RESTORE_CONTAINER=edufusion-pg18-rehearsal-20261009
TASK_RESTORE_NETWORK=edufusion-restore-isolated-20261009
TASK_RESTORE_VOLUME=edufusion-pg18-rehearsal-data-20261009
docker network create --internal "$TASK_RESTORE_NETWORK"
docker volume create "$TASK_RESTORE_VOLUME"
docker run -d --name "$TASK_RESTORE_CONTAINER" --network "$TASK_RESTORE_NETWORK" \
  --mount "type=volume,src=$TASK_RESTORE_VOLUME,dst=/var/lib/postgresql" \
  --mount 'type=bind,src=/secure/rehearsal-admin-password,dst=/run/secrets/admin-password,readonly' \
  -e POSTGRES_USER=edufusion_restore_admin -e POSTGRES_DB=edufusion_restore \
  -e POSTGRES_PASSWORD_FILE=/run/secrets/admin-password \
  -e 'POSTGRES_INITDB_ARGS=--encoding=UTF8 --locale=en_US.UTF8' \
  "$TASK_RESTORE_IMAGE"
docker exec "$TASK_RESTORE_CONTAINER" pg_isready -U edufusion_restore_admin -d edufusion_restore
```

Repeat the readiness check with a bounded startup deadline; nonzero is not ready. PostgreSQL 18's official image uses a versioned data directory beneath **`/var/lib/postgresql`**; mount the parent, not the older `/var/lib/postgresql/data` recipe. Verify image locale support and source-compatible libc/collation versions. [Official image documentation](https://github.com/docker-library/docs/blob/master/postgres/README.md).

Create a **reviewed rehearsal-only roles file**. Initially `edufusion_db_user` is the application's owner; source default privileges also refer to `postgres`. Include any additional owner/grantee referenced by the actual archive. For example, on the empty rehearsal cluster only:

```sql
CREATE ROLE edufusion_db_user NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE postgres NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
ALTER DATABASE edufusion_restore OWNER TO edufusion_db_user;
```

Review first whether a role already exists; do not run duplicate CREATE commands. Do not replay Render platform/superuser role definitions blindly. Preserve required owner/grantee names for archive restoration; document deliberate capability reductions. Restore application/database/schema/default grants from the approved manifest and verify them. Runtime and migrator identities will later be separately provisioned with new credentials, never by resetting existing production identities.

```bash
docker exec -i "$TASK_RESTORE_CONTAINER" psql -X -v ON_ERROR_STOP=1 \
  -U edufusion_restore_admin -d edufusion_restore < /secure/reviewed-rehearsal-roles.sql
docker cp /secure/downloaded-and-decrypted/edufusion.dump "$TASK_RESTORE_CONTAINER:/tmp/edufusion.dump"
docker exec "$TASK_RESTORE_CONTAINER" pg_restore \
  -U edufusion_restore_admin -d edufusion_restore --exit-on-error --single-transaction \
  /tmp/edufusion.dump > /secure/rehearsal-restore.log 2>&1
```

Require exit 0 and inspect the private log. Apply the separately reviewed **rehearsal database-level ACL/settings mapping** (only the target database name is changed; required grantee roles must already exist):

```bash
docker exec -i "$TASK_RESTORE_CONTAINER" psql -X -v ON_ERROR_STOP=1 \
  -U edufusion_restore_admin -d edufusion_restore \
  < /secure/reviewed-rehearsal-database-grants.sql
```

That file must be reviewed from `source-database-acl.json` and `source-role-settings.json`, not inferred from old snapshots or blindly generated from Render platform grants. The destination must be empty and explicitly named; no `--clean`, `--create`, no disabling constraints, no owner/ACL omission. If restore fails, diagnose on this isolated destination and use a new rehearsal database/volume under its own approved lifecycle; do not repair production to make the rehearsal pass. [pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html).

## 5. Verification and acceptance

Copy the reviewed inspection SQL into the container, then run each using local socket credentials, read-only transaction settings, UTC and `extra_float_digits=1`, saving private target JSON. Example:

```bash
docker cp "$TASK_SQL_DIR" "$TASK_RESTORE_CONTAINER:/tmp/inspection"
for TASK_PAIR in 'catalog-inspection:catalog' 'data-integrity-inspection:data' \
  'check-constraints-inspection:checks' 'sequence-state-inspection:sequences'; do
  TASK_QUERY=${TASK_PAIR%%:*}
  TASK_RESULT=${TASK_PAIR##*:}
  docker exec -e PGOPTIONS='-c default_transaction_read_only=on -c timezone=UTC -c extra_float_digits=1' \
    "$TASK_RESTORE_CONTAINER" psql -X -v ON_ERROR_STOP=1 -At \
    -U edufusion_restore_admin -d edufusion_restore -f "/tmp/inspection/$TASK_QUERY.sql" \
    > "/secure/rehearsal-target-$TASK_RESULT.json"
done
docker exec "$TASK_RESTORE_CONTAINER" pg_dump -U edufusion_restore_admin \
  -d edufusion_restore --schema-only > /secure/rehearsal-target-schema.sql
```

Require the following before accepting recovery:

1. Source/target **table sets, per-table row counts and data SHA-256 digests match the new same-snapshot manifest**. Do not compare a future dump against the checked-in Oct 8 live snapshot. Check all 24 observed tables, including the two historical scenario applications, original academic evidence, settings, identities, lectures, Oral Exam and migrations. Do not delete/undo/repair historical rows.
2. Hash algorithm: canonical `to_jsonb(row)::text` encoded UTF-8; SHA-256 each row; sort the fixed-length hex digests including duplicates; concatenate and SHA-256 again. This preserves duplicate multiplicity for `demo_enrollments`, which has no PK. Identical PostgreSQL major, column definitions, UTC and float settings are necessary. On mismatches, compare private rows in isolation; do not explain differences away. The query's sorted aggregation is adequate for the observed ~28 MB database; benchmark or stream externally for larger future datasets.
3. Full **schema-only dump comparison** after removing only dump-version banner comments and PostgreSQL's randomized `\restrict`/`\unrestrict` wrapper lines. Retain every SQL statement, owner/default/grant definition, index, constraint, column type/default/nullability and view definition. Review any legitimate rehearsal-only owner/database difference explicitly. Capture database ACLs outside this dump. Catalog counts alone do not prove equivalence.
4. Expected observed inventory: 24 tables, 23 PK, 21 FK, 22 CHECK, 9 UNIQUE, 115 NOT NULL constraints, 49 valid/ready indexes, one `prediction_base_view`, eight sequences, extension `plpgsql`, zero user functions/triggers/large objects/foreign servers/subscriptions. Compare actual fresh inventory, not merely these historical totals. Required FK/check violations are currently zero; verify all corresponding queries and academic invariants remain equal. A newly discovered source anomaly must be preserved and investigated, never auto-repaired during restore.
5. Migration ledger: all rows/digests match, currently 13 applied filenames. Verify file names and recorded migration-file SHA-256 from the release manifest. This ledger stores names, not original applied SQL checksums; source applied-content authenticity remains **UNVERIFIED** unless independently evidenced. Existing academic schema is not fully reproduced by migrations alone: full restore is required. Exercise additive migration validation only against a **second disposable clone**, preserve the untouched restored baseline and never run migration/startup commands against production.
6. **Sequences are not MVCC snapshot data.** Preserve the `SEQUENCE SET` values and `is_called` from the archive; extract their SQL with the TOC procedure below and compare to restored sequence-state JSON. Confirm each owned sequence's next candidate (`last_value` if not called, otherwise `last_value + increment`) cannot reuse an existing ID, respecting increment/cycle/bounds/cache. Do not call `nextval`/`setval` on production, reset to row count/max, or treat current live values as immutable while writers run. The app-users sequence being 13 with one row is valid historical advancement.
7. All grants/default ACLs and owners have an explicit mapping. Test least-privilege runtime read/write behavior using rehearsal-only accounts and transactions; application tests may change only this isolated copy. Verify foreign ownership denial, prediction GET read-only, scenarios cannot write source data, signup cannot create enrollment, private-chat separation, lecture callbacks and Oral Exam reconnect. Use synthetic fixtures/mock providers and blocked external egress. No production callbacks, email, cron or paid-provider actions.
8. Record actual backup size, upload/download/decryption/restore/verification times and measured RPO/RTO. Require off-server download + decryption + checksum success, restore exit 0, complete equality/integrity and operator signoff. Failure of any mandatory criterion leaves recoverability **UNVERIFIED**. A proposed 15-minute RPO needs off-server WAL/PITR with a tested recovery chain; daily logical dumps cannot meet it by themselves.

Example count/hash/constraint comparison (file-only; does not connect to either DB):

```bash
python3 - "$TASK_BACKUP_DIR" /secure <<'PY'
import json, pathlib, sys
source, target = map(pathlib.Path, sys.argv[1:])
def load(p):
    return json.loads(p.read_text())
s = load(source / 'source-data.json')
t = load(target / 'rehearsal-target-data.json')
for key in ('tables', 'fk_checks', 'academic_invariants', 'timezone', 'extra_float_digits'):
    if s[key] != t[key]:
        raise SystemExit('FAIL: data/integrity comparison: ' + key)
sc = load(source / 'source-checks.json')
tc = load(target / 'rehearsal-target-checks.json')
if sc['checks'] != tc['checks']:
    raise SystemExit('FAIL: check constraint violations')
s = load(source / 'source-catalog.json')
t = load(target / 'rehearsal-target-catalog.json')
for key in ('objects', 'constraints', 'indexes', 'views', 'functions', 'triggers',
            'extensions', 'rls_tables', 'large_objects', 'foreign_servers',
            'subscriptions', 'migration_ledger', 'schemas'):
    if s[key] != t[key]:
        raise SystemExit('FAIL: catalog comparison: ' + key)
def schema(p):
    return '\n'.join(x for x in p.read_text().splitlines()
        if not x.startswith(('\\restrict ', '\\unrestrict ',
                             '-- Dumped from database version ', '-- Dumped by pg_dump version ')))
if schema(source / 'source-schema.sql') != schema(target / 'rehearsal-target-schema.sql'):
    raise SystemExit('FAIL: full schema SQL comparison; review exact diff privately')
print('PASS: data/integrity/catalog/schema comparison. Sequence, ACL mapping, recovery and smoke gates still required.')
PY
```

The catalog deliberately excludes host-specific connection counts and platform roles from this equality check; compare database encoding/locale and reviewed grants separately. A catalog mismatch is not automatically a permission to ignore it. For changed owner mappings, first demonstrate original restoration, then explicitly review the target transformation in isolation. Confirm every original applied filename and full ledger table digest match before running any migration tests on a separate clone.

Owned ascending-sequence non-reuse check, **isolated target only** using `psql`. It generates SELECT statements, never calls `nextval` or `setval`. The observed eight sequences increment by one and do not cycle; any new descending/cyclic sequence requires a separately reviewed check.

```sql
SELECT format(
  'SELECT %L AS sequence_name, last_value::text, is_called, '
  'CASE WHEN %s::numeric <= 0 THEN false ELSE '
  '(CASE WHEN is_called THEN last_value::numeric + %s ELSE last_value::numeric END) '
  '> COALESCE((SELECT max(%I)::numeric FROM %I.%I), 0) END AS next_id_not_reused '
  'FROM %I.%I;',
  sn.nspname || '.' || seq.relname, ps.seqincrement, ps.seqincrement,
  a.attname, tn.nspname, tab.relname, sn.nspname, seq.relname)
FROM pg_class seq
JOIN pg_namespace sn ON sn.oid=seq.relnamespace
JOIN pg_sequence ps ON ps.seqrelid=seq.oid
JOIN pg_depend dep ON dep.classid='pg_class'::regclass AND dep.objid=seq.oid
  AND dep.refclassid='pg_class'::regclass AND dep.deptype IN ('a','i')
JOIN pg_class tab ON tab.oid=dep.refobjid
JOIN pg_namespace tn ON tn.oid=tab.relnamespace
JOIN pg_attribute a ON a.attrelid=tab.oid AND a.attnum=dep.refobjsubid
WHERE seq.relkind='S' AND sn.nspname='public'
ORDER BY seq.relname
\gexec
```

Require eight expected owned sequences and all non-reuse results true; also compare sequence definitions/bounds and the archive values below. If the future source is online and sequence state races ahead of table snapshot, unused gaps are valid; a reused next ID is not.

Archive sequence-state extraction, on the restricted operator host only:

```bash
python3 - /secure/downloaded-and-decrypted/archive.toc /secure/sequence-only.toc <<'PY'
import pathlib, sys
lines = pathlib.Path(sys.argv[1]).read_text().splitlines()
pathlib.Path(sys.argv[2]).write_text('\n'.join(x for x in lines if not x.startswith(';') and ' SEQUENCE SET ' in x) + '\n')
PY
pg_restore --use-list=/secure/sequence-only.toc --file=/secure/archive-sequence-state.sql \
  /secure/downloaded-and-decrypted/edufusion.dump
```

This extracts SQL; it does **not** execute it. A later zero-intentional-data-loss cutover must fence/drain every writer and capture final sequence/store state under separately authorized maintenance. An online logical backup/rehearsal alone is not a cutover and makes no zero-data-loss promise.

## 6. Future scheduled recovery and total-VPS-loss procedure

Document and test a schedule, monitored failure alerts, retention, independent credentials and periodic isolated restores before Dokploy migration. A Dokploy control-plane backup covers its own PostgreSQL/configuration; it does not automatically cover EduFusion's database, MongoDB, vector store, lecture files or user uploads. [Dokploy backup scope](https://docs.dokploy.com/docs/core/backups), [database backups](https://docs.dokploy.com/docs/core/databases/backups).

If the VPS dies: fence the old host; provision a clean restricted replacement; recover reviewed Dokploy manifests and pinned images; retrieve/decrypt off-server PostgreSQL backups (and WAL if the promised RPO requires it); restore application DB into persistent private PostgreSQL 18; restore independently backed-up lecture files/object state and other authoritative stores; restore secrets from independent custody; verify schema/data/sequences/ledger and isolated feature smoke; reconcile jobs idempotently; then authorize traffic/DNS changes separately. Loss of local volumes must not prevent this procedure. No claim of tested disaster recovery is made until this exact exercise succeeds.
