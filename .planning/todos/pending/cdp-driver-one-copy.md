---
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 12)
---

# cdp.mjs: bring the main fixes to svelte-mvp

`tests/lib/cdp.mjs` is a copy of `app/tools/cdp.mjs` on svelte-mvp and has since gained the timer fix and Linux Chrome lookup.

## Done when
- When main is merged into svelte-mvp, `app/tools/` imports `tests/lib/cdp.mjs` and its own copy goes.
- The seams still pass (device scale factor differs: 2 there, 1 here).
