---
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 10)
---

# Verify evidence must not land in the dist

`verify.mjs` writes to `<root>/tools/verify/evidence/` by default and `deploy-gate.sh` then pushes that root. There is no `.gitignore`.

## Done when
- The default output is outside the checked root, or ignored by git and by the push.
- After `deploy-gate.sh` runs verify, `git status` in the root is clean.
