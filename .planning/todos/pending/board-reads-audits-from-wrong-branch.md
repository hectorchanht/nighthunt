---
created: 2027-01-01
severity: medium
source: .planning/audits/drift-2027-01-01.md (finding N6)
---

# agent-board: read audits from the live branch

The board decides "sweep never run" from `.planning/audits/` in the checked-out branch. This repo is checked out on `svelte-mvp`; its audits are on `main`. The drift sweep was ordered twice in three days. The fix is in agent-board, not here.

## Done when
- The board reads audits from `origin/<default branch>` as well as from the checkout.
- The pointer files in `svelte-mvp:.planning/audits/` are no longer needed.
