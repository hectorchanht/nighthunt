---
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 13)
---

# app-icon.mjs: use a PNG library

`tools/app-icon.mjs` hand-writes PNG decode, filters and chunks. `pngjs` does this; `sharp` also scales.

## Done when
- Decode and encode come from the library, as a dev dependency.
- `tests/app-icon.test.mjs` passes and the icon pixels are unchanged.
