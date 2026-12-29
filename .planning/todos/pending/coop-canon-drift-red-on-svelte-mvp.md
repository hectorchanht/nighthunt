---
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 7)
---

# svelte-mvp: co-op npm test is red

`coop` `npm test` stops at its drift step (`canon.gen.json is stale`). `origin/coop-room` already has 0907c9f (follow the split bundles) and b9aa181 (compare canon numbers, not bytes).

## Done when
- `origin/coop-room` is merged into svelte-mvp, together with main (see svelte-mvp-extractors-follow-split-bundles).
- `cd coop && npm test` exits 0.
