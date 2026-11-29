#!/usr/bin/env bash
# Nightly logical backup of the Neon database (run locally or from a container
# with network access to the database). Requires pg_dump.
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL required}"
out_dir="${1:-./backups}"
mkdir -p "$out_dir"
stamp=$(date +%Y%m%d-%H%M%S)
pg_dump --no-owner --no-acl --format=custom "$DATABASE_URL" > "$out_dir/opencaribe-$stamp.dump"
echo "backup written: $out_dir/opencaribe-$stamp.dump"
