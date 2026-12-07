# nighthunt-app — Svelte 5 + Vite + Pixi v8 production client (MVP, in progress)

Branch `svelte-mvp`. `main` / nighthunt.dawnstudio.app stay on the prototype (`play/index.html`) until cut-over.

## Gates (每步過閘先下一步)

| Step | State | Gate |
|---|---|---|
| a. Data layer + save schema | **green** | `npm test` — 12 checks: every UPPERCASE canon table hashes identically to the prototype running in headless Chrome; `normalizeSave` matches the prototype on 7 seeded saves; all 359 engine-written save fields survive migration; `coreAudit` zero data findings; drift gate fails if `play/index.html` changed since the last extract |
| b. Seeded gate harness | **ratchet green, cut-over definition open** | `npm run gate` (needs Chrome) — the last shipped `gateSelfCheck` (`harness/gate-selfcheck.f44f795-parent.js`, md5 b407ae75…, recovered from `f44f795^`, the prototype dropped it from its shipped bytes in NH-JIT) runs against the current prototype: 200/222 green (WAVE-132, 2026-12-07). Fails on any newly red row, on a changed row count or on a changed harness; the 22 red rows in `fixtures/legacy-gate-probe.json` are the divergence list (some are timing-flaky and pass on some runs → warning only). Mutation check: MERCY_MS 800→700 → `judge.mercyWindow` red, exit 1. Open: whether the 22 count as defects to fix or obsolete rows, and how the Svelte build exposes the engine to the harness |
| c–e. Pixi world, Svelte shell, playable loop | not started | wait for b |

## Commands

    npm run extract   # regenerate src/core/proto.gen.js + fixtures/ from ../play/index.html (needs Chrome)
    npm test          # step a gate, Node only
    npm run drift     # re-extract in memory, fail on any difference
    npm run gate      # step b ratchet: legacy seeded harness vs current prototype (needs Chrome, ~5–10 min)

`src/core/proto.gen.js` is generated, verbatim source text copied by acorn statement range — never hand-edit;
values are law, change them in the prototype. Known debt: derive-pass helpers pull most of the engine's
top-level code into the module (6.7 MB); trimming that is a step c/e job once the engine seams exist.
