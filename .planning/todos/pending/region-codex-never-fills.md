---
created: 2026-12-29
severity: high
source: .planning/audits/coverage-2026-12-29.md (bug B3)
---

# 288 of 339 region codexes can never be completed

Their pages ask `SAVE.seen[monster]` (`_nhCellDone` and `_nhSeen` in `play/nh-b.js`, plus copies in `play/nh-c.js`). Nothing in the game writes `SAVE.seen`, and `normalizeSave` does not keep it. A player who kills every beast of the region still sees `？？？`, and never gets the 25 jade and the charm. The 51 older regions use `codexStateOf` and work.

`tests/polish36.test.mjs` counts the `SAVE.seen && SAVE.seen[k]` strings, so it must change with the fix.

## Done when
- The pages read the record that kills really write (`SAVE.speciesKills`, or `codexStateOf` as the older regions do).
- Decided: players who already killed the beasts get many rewards at once on the next visit. Is that wanted?
- The `todo` in `tests/money-paths.test.mjs` becomes a normal passing test.
