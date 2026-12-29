---
created: 2026-12-29
severity: high
source: .planning/audits/coverage-2026-12-29.md (bug B4)
---

# The camp bag upgrade is lost on reload

`capacity` (擴容行囊, 40 to 160 jade a level) is in `META_DEFS` but not in `defaultSave().meta`, and `normalizeSave` keeps only the keys of `defaultSave().meta`. Shown in Chrome on 2026-12-29: buy for 40 jade, reload, the level is gone and the jade is spent.

## Done when
- `capacity` is in `defaultSave().meta`.
- The `todo` in `tests/money-paths.test.mjs` becomes a normal passing test.
