"""Emit a digest-pinned, transactional migration for exactly one auxiliary store."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sys


ROOT = Path(__file__).resolve().parents[2]
DATABASES = {"learning": "edufusion_staging_learning", "provider": "edufusion_staging_lecture_trial"}
LEDGERS = {"learning": "study_schema_migrations", "provider": "lecture_trial_schema_migrations"}
OWNERS = {"learning": "edufusion_study_owner", "provider": "edufusion_lecture_trial_owner"}


def build(kind, provider_sql=None):
    entries = json.loads((ROOT / "backend/certification/migration-manifest.json").read_text())["migrations"][kind]
    migrations = []
    if kind == "provider" and provider_sql is None:
        raise ValueError("Supply the migration from the accepted LectureScribe source revision")
    for entry in entries:
        path = provider_sql if kind == "provider" else ROOT / entry["path"]
        name = Path(entry["path"]).name
        body = path.read_text(encoding="utf-8").replace("\r\n", "\n")
        if not re.fullmatch(r"[0-9]{3}_[a-z0-9_]+\.sql", name) or sha256(body.encode()).hexdigest() != entry["lf_sha256"]:
            raise ValueError("Unreviewed migration: " + name)
        migrations.append((name, body))
    names = [name for name, _ in migrations]
    if names != sorted(set(names)):
        raise ValueError("Unexpected migration order")
    if kind == "learning":
        known_files = sorted(p.name for p in (ROOT / "backend/learning-migrations").glob("*.sql"))
        if names != known_files:
            raise ValueError("Unexpected Learning migration inventory")

    database, ledger, owner = DATABASES[kind], LEDGERS[kind], OWNERS[kind]
    allowed = ", ".join(f"'{name}'" for name in names)
    sql = [
        r"\set ON_ERROR_STOP on",
        "BEGIN;",
        f"DO $$ BEGIN IF current_database() <> '{database}' OR current_user <> '{owner}' "
        "OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname=current_user AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls OR rolreplication)) "
        "THEN RAISE EXCEPTION 'unexpected pilot store or owner'; END IF; END $$;",
        "SET LOCAL lock_timeout = '5s';",
        "SET LOCAL statement_timeout = '60s';",
        "SELECT pg_advisory_xact_lock(2026092601);",
        "REVOKE CREATE ON SCHEMA public FROM PUBLIC;",
        f"CREATE TABLE IF NOT EXISTS {ledger}(name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now());",
        f"REVOKE ALL ON {ledger} FROM PUBLIC;",
        f"DO $$ BEGIN IF EXISTS (SELECT 1 FROM {ledger} WHERE name NOT IN ({allowed})) "
        "THEN RAISE EXCEPTION 'unexpected pilot migration ledger'; END IF; END $$;",
    ]
    for name, body in migrations:
        sql.extend([
            f"SELECT NOT EXISTS (SELECT 1 FROM {ledger} WHERE name='{name}') AS pending " + r"\gset",
            r"\if :pending", body, f"INSERT INTO {ledger}(name) VALUES ('{name}');", r"\endif",
        ])
    sql.extend([
        r"\set learning " + str(kind == "learning").lower(),
        (Path(__file__).with_name("pilot_store_grants.sql")).read_text(encoding="utf-8"),
        "COMMIT;",
    ])
    return "\n".join(sql) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("store", choices=DATABASES)
    parser.add_argument("--provider-sql", type=Path)
    args = parser.parse_args()
    sys.stdout.buffer.write(build(args.store, args.provider_sql).encode())
