---
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 6)
---

# svelte-mvp: extractors and host must read nh-a/b/c.js

The branch is 218 commits behind main. Merging is conflict-free, but `extract-proto.mjs` and `extract-canon.mjs` then fail because the engine left `play/index.html`. `tools/host-proto.mjs` is described as reading the same inline script; check it too.

## Done when
- Decide first whether svelte-mvp is still the plan: `origin/simple` is active and svelte-mvp has had no commit since 2026-12-21.
- If yes: merge main; `npm run drift`, `npm test`, `npm run build` and `npm run gate:client` pass on the split files, and app/README.md says where the engine is.
- If no: say so in README and close the branch-only todos.
