#!/usr/bin/env bash
# Fetch all 16 complete, pinned upstream repositories before production commands.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
exec python3 "$HERE/scripts/bootstrap_full16.py" install "$@"
