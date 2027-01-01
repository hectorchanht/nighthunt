---
created: 2027-01-01
severity: high
source: .planning/audits/drift-2027-01-01.md (finding N2)
---

# Ship the logic audit fixes, or say why not

2eaf301 and e33feee on `origin/worktree-logic-audit-2026-12-31` are pushed but not on main. Merging conflicts in `play/index.html` and `sw.js`. Check first that no live session owns the branch.

## Done when
- Main is merged into the branch, the full suite passes, and it ships through the scope gate.
- `bag-upgrade-lost-on-reload` and `import-old-code-then-lair-crash` are closed by it (the branch removes both files).
