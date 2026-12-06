# nighthunt-app — Svelte 5 + Vite + Pixi v8 production client (MVP, in progress)

Branch `svelte-mvp`. `main` / nighthunt.dawnstudio.app stay on the prototype (`play/index.html`) until cut-over.

## Gates (每步過閘先下一步)

| Step | State | Gate |
|---|---|---|
| a. Data layer + save schema | **green** | `npm test` — 12 checks: every UPPERCASE canon table hashes identically to the prototype running in headless Chrome; `normalizeSave` matches the prototype on 7 seeded saves; all 359 engine-written save fields survive migration; `coreAudit` zero data findings; drift gate fails if `play/index.html` changed since the last extract |
| b. Seeded gate harness | **blocked** | last shipped harness vs current prototype: 200/222 green, 22 red (fixtures/legacy-gate-probe.json); the in-page harness (`gateSelfCheck` → `window.__gateReport`) left the prototype's shipped bytes in f44f795 (2026-12-01); no current source of it is in this repo. `tools/legacy-gate-probe.mjs` runs the last shipped copy against the current prototype |
| c–e. Pixi world, Svelte shell, playable loop | not started | wait for b |

## Commands

    npm run extract   # regenerate src/core/proto.gen.js + fixtures/ from ../play/index.html (needs Chrome)
    npm test          # step a gate, Node only
    npm run drift     # re-extract in memory, fail on any difference

`src/core/proto.gen.js` is generated, verbatim source text copied by acorn statement range — never hand-edit;
values are law, change them in the prototype. Known debt: derive-pass helpers pull most of the engine's
top-level code into the module (6.7 MB); trimming that is a step c/e job once the engine seams exist.
