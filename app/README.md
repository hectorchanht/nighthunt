# nighthunt-app — Svelte 5 + Vite + Pixi v8 production client (MVP, in progress)

Branch `svelte-mvp`. `main` / nighthunt.dawnstudio.app stay on the prototype (`play/index.html`) until cut-over.

## Gates (每步過閘先下一步)

| Step | State | Gate |
|---|---|---|
| a. Data layer + save schema | **green** | `npm test` — 12 checks: every UPPERCASE canon table hashes identically to the prototype running in headless Chrome; `normalizeSave` matches the prototype on 7 seeded saves; all 359 engine-written save fields survive migration; `coreAudit` zero data findings; drift gate fails if `play/index.html` changed since the last extract |
| b. Seeded gate harness | **ratchet green, cut-over definition open** | `npm run gate` (needs Chrome) — the last shipped `gateSelfCheck` (`harness/gate-selfcheck.f44f795-parent.js`, md5 b407ae75…, recovered from `f44f795^`, the prototype dropped it from its shipped bytes in NH-JIT) runs against the current prototype: 200/222 green (WAVE-132, 2026-12-07). Fails on any newly red row, on a changed row count or on a changed harness; the 22 red rows in `fixtures/legacy-gate-probe.json` are the divergence list (some are timing-flaky and pass on some runs → warning only). Mutation check: MERCY_MS 800→700 → `judge.mercyWindow` red, exit 1. Open: whether the 22 count as defects to fix or obsolete rows, and how the Svelte build exposes the engine to the harness |
| c–e. Strangler host (decision 2026-12-07) | **green on the Svelte build** | `npm run build` generates `index.html` from `../play/index.html` (`tools/host-proto.mjs`: head + markup byte-identical, engine moved verbatim to `legacy/engine.<md5>.js` as a classic script in its own slot, sw register + DA.init version are the only rewrites, each must match exactly once or the build throws), mounts the Svelte 5 shell (`src/main.ts`, `src/shell/App.svelte`) and stamps a scope-limited network-first worker (`tools/stamp-sw.mjs`, cache name = build id). `npm run gate:client` runs the same seeded harness against `dist/` and also asserts `window.__nhClient.shell === 'svelte'`, client engine md5 = current prototype engine, and the Pixi v8 world probe (`src/world/renderer.ts`, webgl → canvas black-screen watchdog) drew. 2026-12-10 WAVE-205: 200/222, divergence list identical to the prototype; mutation MERCY_MS 800→700 → red, exit 1 |
| c. Pixi v8 world (render replaced) | **not started** — only the v8 bootstrap + watchdog exists | the engine still draws with its own Pixi v7 / canvas2d; screens move to v8 one at a time, each behind `gate:client` |
| d. Svelte UI screens | **not started** — shell slice 1 only (client identity, `?nhdebug` build chip) | same |
| e. Playable loop | **playable via the hosted engine** (it is the prototype loop, byte-identical) | Hector real-device acceptance on the preview before any cut-over |

## Commands

    npm run extract   # regenerate src/core/proto.gen.js + fixtures/ from ../play/index.html (needs Chrome)
    npm test          # step a gate, Node only
    npm run drift     # re-extract in memory, fail on any difference
    npm run gate      # step b ratchet: legacy seeded harness vs current prototype (needs Chrome, ~5–10 min)
    npm run build     # host the current prototype engine in the Svelte client → dist/
    npm run gate:client   # same harness against dist/ (+ client identity, engine md5, Pixi v8 probe)
    npm run live-verify -- <url>   # served engine md5, sw cache name, Svelte shell + Pixi v8 probe + sw scope in headless Chrome
    npm run preview:dir   # dist/ → ../next/ (committed on svelte-mvp → https://svelte-mvp.nighthunt.pages.dev/next/)

Preview ritual per prototype wave: merge origin/main → `npm run extract && npm test` → `npm run build && npm run gate:client`
→ `npm run preview:dir` → commit + push `svelte-mvp` → live-verify `/next/build.json` engineMd5. `main` is never touched
until Hector confirms cut-over in the main chat.

`src/core/proto.gen.js` is generated, verbatim source text copied by acorn statement range — never hand-edit;
values are law, change them in the prototype. Known debt: derive-pass helpers pull most of the engine's
top-level code into the module (6.7 MB); trimming that is a step c/e job once the engine seams exist.
