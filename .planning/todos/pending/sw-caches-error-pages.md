---
created: 2026-12-29
severity: medium
source: .planning/audits/coverage-2026-12-29.md (bug B1)
---

# sw.js keeps error pages

Both branches of the fetch handler in `sw.js` call `c.put` without looking at `r.ok`. One 503 on `/play/` or a `/play/*.js` file replaces the player's offline copy; one 503 on a picture is served from cache until the next `CACHE` version.

## Done when
- Only a good response is stored; an error response is still passed to the page.
- The two `todo` tests in `tests/offline-cache.test.mjs` become normal passing tests.
- The same fix goes to `app/tools/stamp-sw.mjs` on svelte-mvp (same bug, two `todo` tests there).
