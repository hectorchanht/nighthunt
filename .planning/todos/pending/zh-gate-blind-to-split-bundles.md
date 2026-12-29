---
created: 2026-12-29
severity: high
source: .planning/audits/drift-2026-12-29.md (finding 1)
---

# zh-Hant gate: read the split game bundles

`tests/zh-leak.test.mjs` and the documented fixer command cover only `play/index.html`; the game text has been in `play/nh-a/b/c.js` since 5ee4fa5. The same lint finds 418 characters there (417 溆→漵, one 响→響 in a comment).

## Done when
- The gate lints every `/play/*.js` the page loads, taken from the script tags, not a fixed list.
- A seeded leak in a bundle turns it red.
- 溆 is decided first: a real leak is fixed with `tools/zh-hant-fix.mjs`; a correct name is allowed in `@dawn-studio/zh-convert`, never with a local table. Check that 溆 is not part of a save key or id before converting.
- README.md and README.en.md name the files covered.
