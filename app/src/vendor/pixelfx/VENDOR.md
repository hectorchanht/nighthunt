# pixelfx — vendored copy

- Upstream: https://github.com/patch-gg/pixelfx (MIT, see `LICENSE` and `NOTICE.md` in this folder — keep both).
- Commit: `5294518ce7c72e48b6100a744596e0acf57f2826` (2026-11-12), package version 0.3.1.
- Copied verbatim, no edits: `src/core/*.js` (whole runtime core) and the 26 effects listed in
  `app/src/fx/catalog.ts` (`VENDORED`), plus each category's `_lib.js` they import.
- Not copied: the gallery, `tools/`, `skills/`, sprite-sheet exporter, the Patch publishing CLI (never run its
  installer), the Patch Pixel font (not MIT), and every effect not in the catalog.
- Rule (same as the JadeFall pixelfx brief, `jadefall-pixi-pixelfx-hitfeel-2026-11-29`): vendor `src/core` + the
  selected effects with MIT attribution; recolour through options (`palette`), never by editing effect code. When
  JadeFall lands its own vendored core, both games should pull the same upstream commit (one source, no drift).

Update: re-copy the same paths from a newer upstream commit, bump the commit above, run `npm test`
(`test/pixelfx.test.mjs` renders every catalog effect with its NightHunt palette and fails on an empty frame,
a missing module or any `Math.random` / `Date.now` in vendored code).
