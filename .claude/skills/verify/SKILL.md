---
name: verify
description: Night Hunt classic pre-ship verification. Run before every deploy; verify fail = no deploy.
---
# 夜獵 classic verify skill（上線前必過，Hector 2026-12-28）

Canon: Dawn-Poteto-Standard §8 Checklist Gate — boot 得起 + gate 全過 + 證據存檔，先准講 DONE/deploy。

## Launch
`node tools/verify/verify.mjs [--root <dir>] [--out <evidence-dir>]` — serves the repo locally, boots `play/` in headless Chrome (390×844, `CHROME_BIN` override; VM falls back to Playwright Chromium). No build step: classic is static files, served as-is.

## Doctor
- Chrome not found → set `CHROME_BIN`. VM Chrome cannot tunnel to the live host: boot local bytes + compare live bytes by sha256 (`curl` live `play/index.html`, `play/nh-*.js`, hash vs local) — hash-equal = same code proven; say so, never claim a live-browser boot that did not happen.
- Classic is sealed: simple/camp must never overwrite it. Deploy = push to `main` (CF Pages git-connected) via `tools/verify/deploy-gate.sh <dist> "<msg>"` only.

## Drive（checklist，逐項證據）
1. Static: `gapSecs:8, maxSecs:15` in shipped `play/nh-c.js` + `tests/tut-pause-fix.test.mjs` present.
2. Boot: title → double-tap 入夜 → 序章 ×3 → double-tap 出獵 → 戰場 (`G.mode==="play"`), screenshots 01–03.
3. Break it: key mash + resize mid-run; pause overlay mid-run and back; same button double-tapped (above). Zero page errors throughout.
4. Tutorial never deadlocks: forced `sk_dash` freeze self-releases at 15s; next hint held by 8s gap, fires after gap — never chained.
5. Old save: pre-tut `{bank:123,best:{wave:7}}` boots, bank/wave preserved, `tut.jit` created.

## Evidence
`--out` dir gets `checklist.json` + `CHECKLIST.md` (逐項過/未過+數字) + screenshots 01–06. Report attaches these; a claim without evidence is not verified.

## Cleanup
Script closes Chrome + server itself; evidence dir is the only artifact. Failing-fixture proof: point `--root` at a copy with `gapSecs:8` broken — gate must exit 1; restore after.

## Helpers
- `tools/verify/deploy-gate.sh` — blocking gate before `gh-push-dist.py`; verify fail exits 1, nothing pushed.
- `.github/workflows/verify-gate.yml` — same gate on every push/PR, evidence artifact uploaded (backstop; CF deploys on push regardless).
- `tests/tut-pause-fix.test.mjs`, `tests/start-flow.test.mjs` — deeper suites; run `cd tests && npm test` for the full gate.
