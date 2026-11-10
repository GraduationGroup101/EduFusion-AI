"""Read-only audit of pinned source SQL and PR ancestry; never connects to a DB.

Run from anywhere: python docs/readiness/probes/verify-manifests.py
Optional --provider PATH verifies the separate local provider checkout too.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess


def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--provider", type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[3]
    folder = root / "docs/readiness"
    migrations = json.loads((folder / "PRIVATE_BETA_MIGRATIONS.json").read_text())
    dependencies = json.loads((folder / "PRIVATE_BETA_DEPENDENCIES.json").read_text())
    checked = 0
    for group in ("primary_migrations", "learning_migrations"):
        for item in migrations[group]:
            source = git(root, "show", migrations["source_commit"] + ":" + item["path"])
            if hashlib.sha256(source).hexdigest() != item["sha256"]:
                raise RuntimeError("Pinned source digest mismatch: " + item["path"])
            if hashlib.sha256((root / item["path"]).read_bytes().replace(b"\r\n", b"\n")).hexdigest() != item["sha256"]:
                raise RuntimeError("Working source digest mismatch: " + item["path"])
            checked += 1
    for item in dependencies["edufusion"]:
        git(root, "merge-base", "--is-ancestor", item["base"]["sha"], item["head"]["sha"])
    if args.provider:
        for item in migrations["provider_migrations"]:
            source = git(args.provider, "show", migrations["provider_commit"] + ":" + item["path"])
            if hashlib.sha256(source).hexdigest() != item["sha256"]:
                raise RuntimeError("Provider digest mismatch: " + item["path"])
            checked += 1
        for item in dependencies["lecturescribe"]:
            git(args.provider, "merge-base", "--is-ancestor", item["base"]["sha"], item["head"]["sha"])
    print(json.dumps({"sql_files_verified": checked, "primary_edges_verified": len(dependencies["edufusion"]), "provider_verified": bool(args.provider)}))


if __name__ == "__main__":
    main()
