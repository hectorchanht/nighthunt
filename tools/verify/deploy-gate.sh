#!/bin/sh
# Deploy gate for a wave built on the Muse VM: verify must pass, then the wave goes through the scope gate on the
# Mac (live base, declared files, tests/), which does the push. Nothing is pushed from here. Usage:
#   tools/verify/deploy-gate.sh <worktree> --op <slug> --plan '<path>=<reason>' [--plan …] [--dry]
# <worktree> comes from `wave.py start`; a bare dist folder has no base and is refused.
# On the Mac: scope.js declare / ship (README.md). Runbook: agent-board docs/runbooks/scope-gate.md.
set -eu
HERE="$(cd "$(dirname "$0")/../.." && pwd)"
WAVE="${WAVE_PY:-$HOME/workspace/tools/scope-gate/wave.py}"
[ $# -ge 5 ] && [ -d "$1" ] || { sed -n '4,6p' "$0" >&2; exit 64; }
[ -f "$WAVE" ] || { echo "STOP: no wave.py here. Muse VM: install it (runbook); Mac: scope.js" >&2; exit 69; }
ROOT="$1"; shift
node "$HERE/tools/verify/verify.mjs" --root "$ROOT" --out "$(mktemp -d)/evidence"
exec python3 "$WAVE" ship "$ROOT" "$@"
