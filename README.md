# Night Hunt

**JadeFall series (玉降系列)** — Night Hunt is one entry in the JadeFall series (series name first, game name after: `JadeFall 系列 — 夜獵 Night Hunt`). Shared canon, core monsters/elements, art bible and pixel-fx live at series level, not in this repo.

Live site files for https://nighthunt.dawnstudio.app/ — this repo is the deploy source.

**Pipeline (since 2026-11-30, G1):** Cloudflare Pages is git-connected to this repo; every push to `main` auto-deploys. To ship a new build: export the artifact, write the files into the local dist mirror, then push with

    ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py nighthunt <dist-dir> "<message>"

Do NOT direct-upload this project (pages-deploy-dir.py is rejected on git-connected projects).
Baseline commit = byte-identical snapshot of the live site on 2026-11-30.

## zh-Hant script gate (2026-12-13)

`play/index.html` is a zh-Hant page: a Simplified-only character in its Chinese text (泞 for 濘, 揾 for 搵, …) is a leak.

    cd tests && npm install && npm test        # gate: visible HTML + every Chinese string in the game code
    node tools/zh-hant-fix.mjs play/index.html # fix: converts exactly what the lint reports

Both use `@dawn-studio/zh-convert` (`findScriptLeaks` / `zh-leak-lint`) over one shared view (`tests/zh-hant-view.mjs`) that leaves Japanese and Korean text alone (体 残 黄 温 静 are correct shinjitai). A false positive is fixed in the lib, never with a local table here.

**Wave exports must run the gate before the mirror push** — a mirror push replaces `play/index.html` wholesale and has deleted `tests/` before (focus-lock, ce46b8a). Run the fixer on the exported file, then the gate, then push; keep `tests/` and `tools/` in the dist mirror (and `.github/`).

**Backstop:** `.github/workflows/zh-gate.yml` runs the same gate on every push (wave exports included) and turns red if a leak is back or the gate files were dropped. It cannot stop the push — Cloudflare Pages deploys `main` on its own — so a red run means: run the fixer, push again.

## Lair effects (pixelfx)

`play/nh-fx.js` is built from `tools/nh-fx/` (vendored pixelfx, MIT, pinned commit 5294518): `node tools/nh-fx/build.mjs`. The game runs without it. A mirror push must keep `play/nh-fx.js` and `tools/nh-fx/`.

## Start-flow gate

`cd tests && node --test start-flow.test.mjs` plays a fresh start in headless Chrome (`CHROME_BIN` to override); add `NH_URL=https://nighthunt.dawnstudio.app/` to check the deployed game.
