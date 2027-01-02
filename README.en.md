# Night Hunt

**[繁體中文](README.md) | [English](README.en.md)**

**JadeFall series (玉降系列)** — Night Hunt is one entry in the JadeFall series (series name first, game name after: `JadeFall 系列 — 夜獵 Night Hunt`). Shared canon, core monsters/elements, art bible and pixel-fx live at series level, not in this repo.

Live site files for https://nighthunt.dawnstudio.app/ — this repo is the deploy source.

**Pipeline (since 2026-11-30, G1):** Cloudflare Pages is git-connected to this repo; every push to `main` auto-deploys. A new build ships one way only: through the scope gate below.

Do NOT direct-upload this project (pages-deploy-dir.py is rejected on git-connected projects).
Baseline commit = byte-identical snapshot of the live site on 2026-11-30.

**Ship through the scope gate (2026-12-25).** One writer at a time. Declare what the wave changes before editing, then let the gate push:

    S=~/agent-board/tools/scope-gate/scope.js
    node $S declare --op <ticket> --root <worktree> --plan '<path>=<reason>' --ship
    node $S ship <grant>

It stops a wave that touches an undeclared file, or that was built on an old base (on 2026-11-30 such an export wiped the live startflow wave), runs `tests/`, pushes, then compares the live bytes. On the Macs a direct push to `main` is refused by a hook.

On the Muse VM the same gate is entered with `wave.py`; `gh-push-dist.py` is no longer used for this repo (on 2026-12-26 a stale dist overwrote live work):

    W=~/workspace/tools/scope-gate/wave.py
    python3 $W start <dir>     # a fresh worktree of the live main: edit and commit in it
    tools/verify/deploy-gate.sh <dir> --op <ticket> --plan '<path>=<reason>'

Runbook: agent-board `docs/runbooks/scope-gate.md`.

## zh-Hant script gate (2026-12-13)

`play/index.html` is a zh-Hant page: a Simplified-only character in its Chinese text (泞 for 濘, 揾 for 搵, …) is a leak.

    cd tests && npm install && npm test        # gate: visible HTML + every Chinese string in the game code
    node tools/zh-hant-fix.mjs play/index.html # fix: converts exactly what the lint reports

Both use `@dawn-studio/zh-convert` (`findScriptLeaks` / `zh-leak-lint`) over one shared view (`tests/zh-hant-view.mjs`) that leaves Japanese and Korean text alone (体 残 黄 温 静 are correct shinjitai). A false positive is fixed in the lib, never with a local table here.

**Wave exports must run the gate before the mirror push** — a mirror push replaces `play/index.html` wholesale and has deleted `tests/` before (focus-lock, ce46b8a). Run the fixer on the exported file, then the gate, then push; keep `tests/` and `tools/` in the dist mirror (and `.github/`, and the four publish guard files below).

**Backstop:** `.github/workflows/zh-gate.yml` runs the same gate on every push (wave exports included) and turns red if a leak is back or the gate files were dropped. It cannot stop the push — Cloudflare Pages deploys `main` on its own — so a red run means: run the fixer, push again.

## Publish allowlist (2026-12-25)

Cloudflare Pages uploads this whole repo; only the paths in `_routes.json` `exclude` are served, `functions/_middleware.js` answers 404 for the rest (this README, `tests/`, `tools/`, `.github/`).

**A mirror push must keep these four files:** `_routes.json`, `functions/_middleware.js`, `dawn-publish.json`, `.github/workflows/dawn-publish.yml`. Without the first three the site serves the whole repo again.

New or removed site file (outside `play/`): regenerate the allowlist before the push, or the new file is a 404 on the live site.

    curl -fsSLo /tmp/dawn-publish.mjs https://raw.githubusercontent.com/hectorchanht/dawn-studio/main/lib/dawn-publish/v1/dawn-publish.mjs
    node /tmp/dawn-publish.mjs sync . && node /tmp/dawn-publish.mjs check .

The `dawn-publish` workflow checks every push, the branch preview and the live site. The guard is shared: change it in dawn-studio `lib/dawn-publish`, never here.

## Landing header/footer and the button source (2027-01-02)

The landing's (`index.html`) header and footer come from the shared Dawn Chrome, not from this repo: edit `dawn-chrome.json`, then run `node tools/dawn-chrome.mjs sync`. The `dawn-chrome` workflow compares them with the live component on every push and every week. A mirror push must keep `dawn-chrome.json`, `tools/dawn-chrome.mjs` and that workflow.

Every button's look is in `play/buttons.css` only, shared by the landing and the game. After an edit run `node tests/button-source.test.mjs --stamp` to renew the `?v=` in both pages and `sw.js`.

## Lair effects (pixelfx)

`play/nh-fx.js` is built from `tools/nh-fx/` (vendored pixelfx, MIT, pinned commit 5294518): `node tools/nh-fx/build.mjs`. The game runs without it. A mirror push must keep `play/nh-fx.js` and `tools/nh-fx/`.

## Start-flow gate

`cd tests && node --test start-flow.test.mjs` plays a fresh start in headless Chrome (`CHROME_BIN` to override); add `NH_URL=https://nighthunt.dawnstudio.app/` to check the deployed game.
