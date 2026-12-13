#!/usr/bin/env bash
# Starts a throwaway Postgres in $1 (port $2), applies the stubs and every migration.
# Usage: cluster.sh <dir> <port>       stop with: pg_ctl -D <dir>/data stop
set -euo pipefail
dir=$1; port=$2; here=$(cd "$(dirname "$0")" && pwd)
bin=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}
"$bin/initdb" -D "$dir/data" -U postgres --auth=trust -E UTF8 >/dev/null
"$bin/pg_ctl" -D "$dir/data" -o "-p $port -k $dir -c listen_addresses=127.0.0.1" -l "$dir/log" -w start >/dev/null
for f in "$here/stubs.sql" "$here"/../../supabase/migrations/*.sql; do
  psql -h "$dir" -p "$port" -U postgres -d postgres -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null 2>"$dir/err" || { echo "Failed: $f"; cat "$dir/err"; exit 1; }
done
