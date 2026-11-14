#!/usr/bin/env bash
# Disposable PostgreSQL 18 only. The cluster has no network or live volumes.
set -euo pipefail
umask 077

root=$(cd "$(dirname "$0")/../.." && pwd)
image=${1:?supply a verified PostgreSQL 18 image}
provider_sql=${2:?supply the reviewed LectureScribe migration path}
scratch=$(mktemp -d)
name="edufusion-pilot-store-rehearsal-${scratch##*.}"
container=
cleanup() {
  if [[ -n "$container" ]]; then docker rm --force "$container" >/dev/null; fi
  rm -f "$scratch"/{ca.crt,ca.key,ca.srl,server.crt,server.csr,server.key,server.ext,learning.sql,provider.sql}
  rmdir "$scratch"
}
trap cleanup EXIT
python3 "$root/deploy/staging-cicd/pilot_store_package.py" learning > "$scratch/learning.sql"
python3 "$root/deploy/staging-cicd/pilot_store_package.py" provider --provider-sql "$provider_sql" > "$scratch/provider.sql"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=Disposable pilot PostgreSQL CA' \
  -keyout "$scratch/ca.key" -out "$scratch/ca.crt" 2>/dev/null
openssl req -newkey rsa:2048 -nodes -subj '/CN=pilot-db.test' \
  -keyout "$scratch/server.key" -out "$scratch/server.csr" 2>/dev/null
printf 'subjectAltName=DNS:pilot-db.test\nextendedKeyUsage=serverAuth\n' > "$scratch/server.ext"
openssl x509 -req -in "$scratch/server.csr" -CA "$scratch/ca.crt" -CAkey "$scratch/ca.key" \
  -CAcreateserial -days 1 -extfile "$scratch/server.ext" -out "$scratch/server.crt" 2>/dev/null

container=$(docker run --detach --pull never --name "$name" --network none \
  --tmpfs /var/lib/postgresql --tmpfs /tls -e POSTGRES_PASSWORD=disposable-admin "$image")
psql_as_operator() {
  docker exec -i -e PGPASSWORD=disposable-admin "$container" psql -XwqAt -v ON_ERROR_STOP=1 -U postgres "$@"
}
for _ in {1..40}; do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -d postgres >/dev/null 2>&1; then break; fi
  sleep 1
done
psql_as_operator -d postgres -c 'SHOW server_version_num' | grep -E '^18[0-9]{4}$'
for file in ca.crt server.crt server.key; do
  docker exec -i "$container" sh -c "cat > /tls/$file; chown postgres /tls/$file; chmod 0600 /tls/$file" < "$scratch/$file"
done
docker exec -i "$container" sh -c 'cat > /tls/pg_hba.conf; cat "$PGDATA/pg_hba.conf" >> /tls/pg_hba.conf; cat /tls/pg_hba.conf > "$PGDATA/pg_hba.conf"' <<'HBA'
hostssl edufusion_staging_learning edufusion_study_worker 127.0.0.1/32 scram-sha-256
host all edufusion_study_worker 0.0.0.0/0 reject
host all edufusion_study_worker ::/0 reject
HBA
psql_as_operator -d postgres <<'SQL'
ALTER SYSTEM SET ssl_cert_file = '/tls/server.crt';
ALTER SYSTEM SET ssl_key_file = '/tls/server.key';
ALTER SYSTEM SET ssl = 'on';
SELECT pg_reload_conf();
CREATE DATABASE edufusion_academic_protected;
CREATE ROLE edufusion_beta_operator;
CREATE ROLE edufusion_beta_monitor;
SQL
psql_as_operator -d edufusion_academic_protected <<'SQL'
CREATE TABLE beta_spend_fund(id boolean, paused boolean, cohort_limit int, ceiling bigint, participant_ceiling bigint);
INSERT INTO beta_spend_fund VALUES (true,true,5,50000000,5000000);
CREATE TABLE beta_campaigns(work_enabled boolean, approvals_open boolean, activation_open boolean);
REVOKE ALL ON DATABASE edufusion_academic_protected FROM PUBLIC;
SQL
psql_as_operator -d edufusion_academic_protected < "$root/deploy/staging-cicd/pilot_store_roles.sql"
psql_as_operator -d edufusion_academic_protected < "$root/deploy/staging-cicd/pilot_store_databases.sql"

migrate() {
  local database=$1 owner=$2 file=$3
  { printf 'SET ROLE %s;\n' "$owner"; cat "$file"; } | psql_as_operator -d "$database"
}
for _ in 1 2; do
  migrate edufusion_staging_learning edufusion_study_owner "$scratch/learning.sql"
  migrate edufusion_staging_lecture_trial edufusion_lecture_trial_owner "$scratch/provider.sql"
done
[[ $(psql_as_operator -d edufusion_staging_learning -c 'SELECT count(*) FROM study_schema_migrations') == 6 ]]
[[ $(psql_as_operator -d edufusion_staging_lecture_trial -c 'SELECT count(*) FROM lecture_trial_schema_migrations') == 1 ]]
if migrate edufusion_academic_protected edufusion_study_owner "$scratch/learning.sql" 2>/dev/null; then
  echo 'Migration accepted the academic database' >&2
  exit 1
fi
psql_as_operator -d postgres -c "ALTER ROLE edufusion_study_worker LOGIN PASSWORD 'disposable-study-worker'"
worker() {
  docker exec "$container" env PGPASSWORD=disposable-study-worker PGSSLROOTCERT=/tls/ca.crt \
    psql -XwqAt -v ON_ERROR_STOP=1 "host=$1 hostaddr=127.0.0.1 dbname=$2 user=edufusion_study_worker sslmode=verify-full" -c "$3"
}
[[ $(worker pilot-db.test edufusion_staging_learning 'SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()') == t ]]
worker pilot-db.test edufusion_staging_learning 'INSERT INTO beta_study_workers(id) VALUES (gen_random_uuid())'
psql_as_operator -d edufusion_staging_lecture_trial -c 'SET ROLE edufusion_lecture_trial; SELECT status, claim_token, data FROM beta_video_operations'
if psql_as_operator -d edufusion_staging_lecture_trial -c 'SET ROLE edufusion_lecture_trial; UPDATE beta_video_operations SET subject=subject' 2>/dev/null; then
  echo 'LectureScribe runtime can change an operation owner' >&2
  exit 1
fi
if worker wrong-name.test edufusion_staging_learning 'SELECT 1' 2>/dev/null ||
   worker pilot-db.test edufusion_staging_lecture_trial 'SELECT 1' 2>/dev/null ||
   worker pilot-db.test edufusion_academic_protected 'SELECT 1' 2>/dev/null ||
   worker pilot-db.test edufusion_staging_learning 'DELETE FROM beta_study_workers' 2>/dev/null; then
  echo 'Unexpected TLS or worker privilege outcome' >&2
  exit 1
fi
if docker exec "$container" env PGPASSWORD=disposable-study-worker \
  psql -XwqAt 'host=127.0.0.1 dbname=edufusion_staging_learning user=edufusion_study_worker sslmode=disable' \
  -c 'SELECT 1' 2>/dev/null; then
  echo 'Worker accepted plaintext' >&2
  exit 1
fi
echo 'Pilot store migration, verified TLS and worker privilege rehearsal passed'
