---
created: 2026-12-29
severity: low
source: .planning/audits/coverage-2026-12-29.md (bug B7)
---

# After importing an old save code, the first lair boss kill throws

The import button sets `SAVE` without calling `w2Init()`, which the page start does. A code from before `chaseGot` existed leaves that key missing, and `killEnemy` throws at `SAVE.chaseGot[lair.id]=true`: no named weapon, and the rest of that kill is skipped. A reload repairs it. Codes made today carry the key.

## Done when
- The import path fills the same defaults as the page start.
- The `todo` in `tests/gear-choice.test.mjs` becomes a normal passing test.
