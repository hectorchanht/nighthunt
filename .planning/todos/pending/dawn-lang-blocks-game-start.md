---
created: 2027-01-01
severity: high
source: .planning/audits/drift-2027-01-01.md (finding N1)
---

# The game must start when dawnstudio.app hangs

`play/index.html:1024` and `index.html:78` load `dawn-lang.js` from `dawnstudio.app` as a blocking script in `<head>`. If that host accepts the connection and never answers, the page stays empty (no `<body>` after 25 s in Chrome). It must run before the game script, so `defer` or `async` is not the fix.

## Done when
- The file is served from this origin, byte-identical, as the library header asks of offline-first apps ("copy" in its `fleet.json`), and is in the `sw.js` CORE list and the publish allowlist.
- A test starts the game with `dawnstudio.app` mapped to a silent local port (`--host-resolver-rules`, through `args` of `openPage`).
- "nothing but the game itself loads before it can be played" in `tests/perf-first-play.test.mjs` fails on any other host, not only on fonts and Pixi.
