---
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 11)
---

# Move the copied polish test helpers to tests/lib

52 of the 53 clones are between `polish*.test.mjs` files. `tests/lib/play-src.mjs` is the existing shared home.

## Done when
- Shared table and runner helpers live in `tests/lib/`.
- `sweep.js repo .` reports fewer than 53 clones; the number of tests does not drop.
