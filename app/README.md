# nighthunt-app — Svelte 5 + Vite + Pixi v8 production client (MVP, in progress)

Branch `svelte-mvp`. `main` / nighthunt.dawnstudio.app stay on the prototype (`play/index.html`) until cut-over.

## Gates (每步過閘先下一步)

| Step | State | Gate |
|---|---|---|
| a. Data layer + save schema | **green** | `npm test` — 12 checks: every UPPERCASE canon table hashes identically to the prototype running in headless Chrome; `normalizeSave` matches the prototype on 7 seeded saves; all 359 engine-written save fields survive migration; `coreAudit` zero data findings; drift gate fails if `play/index.html` changed since the last extract |
| b. Seeded gate harness | **ratchet green, cut-over definition open** | `npm run gate` (needs Chrome) — the last shipped `gateSelfCheck` (`harness/gate-selfcheck.f44f795-parent.js`, md5 b407ae75…, recovered from `f44f795^`, the prototype dropped it from its shipped bytes in NH-JIT) runs against the current prototype: 200/222 green (WAVE-132, 2026-12-07). Fails on any newly red row, on a changed row count or on a changed harness; the 22 red rows in `fixtures/legacy-gate-probe.json` are the divergence list (some are timing-flaky and pass on some runs → warning only). Mutation check: MERCY_MS 800→700 → `judge.mercyWindow` red, exit 1. Open: whether the 22 count as defects to fix or obsolete rows, and how the Svelte build exposes the engine to the harness |
| c–e. Strangler host (decision 2026-12-07) | **green on the Svelte build** | `npm run build` generates `index.html` from `../play/index.html` (`tools/host-proto.mjs`: head + markup byte-identical, engine moved verbatim to `legacy/engine.<md5>.js` as a classic script in its own slot, sw register + DA.init version are the only rewrites, each must match exactly once or the build throws), mounts the Svelte 5 shell (`src/main.ts`, `src/shell/App.svelte`) and stamps a scope-limited network-first worker (`tools/stamp-sw.mjs`, cache name = build id). `npm run gate:client` runs the same seeded harness against `dist/` and also asserts `window.__nhClient.shell === 'svelte'`, client engine md5 = current prototype engine, and the Pixi v8 world probe (`src/world/renderer.ts`, webgl → canvas black-screen watchdog) drew. 2026-12-10 WAVE-205: 200/222, divergence list identical to the prototype; mutation MERCY_MS 800→700 → red, exit 1 |
| c. Pixi v8 world (render replaced) | **not started** — only the v8 bootstrap + watchdog exists | the engine still draws with its own Pixi v7 / canvas2d; screens move to v8 one at a time, each behind `gate:client` |
| d. Svelte UI screens | **slice 2 green: 結算 settlement stat grid is native** (`src/settlement/`). Shell slice 1 = client identity + `?nhdebug` build chip | `npm test` (`test/settlement.test.mjs`: numbers read from the engine view, printed as the engine prints them, count-up ≤ 1.5 s lands exactly, hook never breaks the engine) + `gate:client` now also runs `tools/settlement-seam.mjs`: 4 seeded end states through the engine's real `showEnd()`, every Svelte cell = the engine's own cell text = engine state, count-up ≤ 1.5 s, engine grid hidden. Mutation `G.kills + 1` → red, exit 1 |
| d2. 組隊 co-op client seam | **green on local workerd** (`src/coop/`); preview deploy waits on a Dawn Cloudflare token | `npm test` (`test/coop.test.mjs`: intents rebuilt from an allow-list so `dmg:9999` never leaves, link host allow-list, engine fire → hit on a live shared beast, `fireWeapon` hook returns the engine's result and never breaks it) + `gate:client` now also runs `tools/coop-seam.mjs`: the built page joins a real room (wrangler dev) with 2 scripted hunters, DOM-clicks 就緒 and its draft pick, the engine's own loop fires (test never calls `fireWeapon`), server credits the page's seat with damage, page summary = every hunter's summary, every sent frame passes `auditFrame`. Mutation: `encodeIntent` passing the raw object → red |
| e. Playable loop | **playable via the hosted engine** (it is the prototype loop, byte-identical) | Hector real-device acceptance on the preview before any cut-over |

## Commands

    npm run extract   # regenerate src/core/proto.gen.js + fixtures/ from ../play/index.html (needs Chrome)
    npm test          # step a gate, Node only
    npm run drift     # re-extract in memory, fail on any difference
    npm run gate      # step b ratchet: legacy seeded harness vs current prototype (needs Chrome, ~5–10 min)
    npm run build     # host the current prototype engine in the Svelte client → dist/
    npm run gate:client   # same harness against dist/ (+ client identity, engine md5, Pixi v8 probe) + settlement seam
    npm run seam:coop     # co-op: real page + real room (local workerd; needs `npm ci` in ../coop) (also: --url <client> --coop <worker>)
    npm run seam:settlement   # native 結算 grid = engine numbers, count-up ≤ 1.5 s (also: --url <deployed>)
    npm run live-verify -- <url>   # served engine md5, sw cache name, Svelte shell + Pixi v8 probe + sw scope in headless Chrome
    npm run preview:dir   # dist/ → ../next/ (committed on svelte-mvp → https://svelte-mvp.nighthunt.pages.dev/next/)

Preview ritual per prototype wave: merge origin/main → `npm run extract && npm test` → `npm run build && npm run gate:client`
→ `npm run preview:dir` → commit + push `svelte-mvp` → live-verify `/next/build.json` engineMd5. `main` is never touched
until Hector confirms cut-over in the main chat.

## Native screens (strangler seams)

The engine stays byte-identical, so a screen moves to Svelte through a **runtime** seam, never a source edit:
top-level `function` declarations of the classic engine script are writable `window` properties and every
engine call site looks them up by name, so the shell wraps one (`src/settlement/bridge.ts` wraps `showEnd`):
the engine's own function runs first and keeps all logic and its own DOM writes; the shell then reads the
numbers from engine state (`G`, `fmtTime`, `tideAvg`) and draws with the engine's own `iconSvg` / `NUM_COL`.
The engine's element stays in the DOM (hidden) so harness rows that read it hold. If the seam is missing the
shell does not take the screen (`__nhClient.settlement.native = false`, engine grid stays, console error).
Gotcha: the engine's `styleNumsIn()` rewrites every digit text node inside `.overlay.on` into `span.nv` —
Svelte text nodes there must sit under an `.nv` (or `.hud-chip`) ancestor or the engine steals them.

`src/core/proto.gen.js` is generated, verbatim source text copied by acorn statement range — never hand-edit;
values are law, change them in the prototype. Known debt: derive-pass helpers pull most of the engine's
top-level code into the module (6.7 MB); trimming that is a step c/e job once the engine seams exist.
