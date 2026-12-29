---
created: 2026-12-29
severity: low
source: .planning/audits/coverage-2026-12-29.md (bug B2)
---

# normalizeSave: the first and second load give different shapes

Loading a save once and loading it again adds keys under `unlocks`, `flags` and `civ`. The engine reads them with a fallback, so no value is wrong today. Code that reads one without a fallback would fail only on a player's first visit.

## Done when
- `defaultSave` and `normalizeSave` write the same keys.
- The `todo` in `tests/save-durability.test.mjs` becomes a normal passing test.
