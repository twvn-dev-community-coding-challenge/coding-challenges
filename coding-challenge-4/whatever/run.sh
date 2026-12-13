#!/usr/bin/env bash
# Reads one order per line (JSON) on stdin, writes one quote per line on stdout.
# Usage: ./run.sh [data-folder]   (default: ./data beside run.sh, else ../data)
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"

# Install and build only when needed, so a warm run starts node straight away.
if [ ! -d "$here/node_modules" ]; then
  (cd "$here" && npm ci --silent) >&2
fi
if [ ! -f "$here/dist/main.js" ] || [ -n "$(find "$here/src" -newer "$here/dist/main.js" -print -quit)" ]; then
  (cd "$here" && npm run --silent build) >&2
fi

data_dir="${1:-$here/data}"
if [ ! -d "$data_dir" ]; then
  data_dir="$here/../data"
fi

exec node "$here/dist/main.js" "$data_dir"
