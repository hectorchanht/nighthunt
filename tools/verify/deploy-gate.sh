#!/bin/sh
# Deploy gate: verify must pass before anything ships. Usage:
#   tools/verify/deploy-gate.sh <dist-dir> "<commit message>"
# Verify fail = exit 1, nothing pushed. (CF Pages deploys main on push, so the
# gate sits before the push; the verify-gate workflow is the loud backstop.)
set -eu
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
node "$ROOT/tools/verify/verify.mjs" --root "${1:-$ROOT}"
exec ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py nighthunt "${1:-$ROOT}" "${2:-deploy}"
