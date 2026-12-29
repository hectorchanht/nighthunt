---
created: 2026-12-29
severity: high
source: .planning/audits/drift-2026-12-29.md (finding 2)
---

# Stop old-base pushes from reverting main

9e1834a (2026-12-26) and 081c0f0 (2026-12-28) both repair work that a push from an old base removed, after the scope gate was documented. 0b7ed3c deleted 6 test files and no gate noticed.

## Done when
- The VM route refuses to push when its base is not `origin/main`.
- CI fails when a push deletes a file under `tests/` or `tools/` without saying so in the commit message.
- Shown on a branch: a push that drops one test file goes red.
