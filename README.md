# Night Hunt

**[繁體中文](README.md) | [English](README.en.md)**

**JadeFall series (玉降系列)** — Night Hunt 是 JadeFall 系列其中一作（系列名在前，遊戲名在後：`JadeFall 系列 — 夜獵 Night Hunt`）。共用 canon、核心怪物／元素、art bible 及 pixel-fx 均置於系列層面，不在此 repo。

此為 https://nighthunt.dawnstudio.app/ 的線上網站檔案，此 repo 即 deploy 來源。

**Pipeline（自 2026-11-30 起，G1）：** Cloudflare Pages 已透過 git 連接此 repo；每次 push 到 `main` 均自動 deploy。推出新 build 只有一條路：下文的 scope gate。

切勿直接上載（direct upload）此項目（連接 git 的項目會拒絕 pages-deploy-dir.py）。
Baseline commit = 2026-11-30 線上網站的 snapshot，每個 byte 均相同。

**經 scope gate 推出（2026-12-25）。** 同一時間只可有一個 writer。修改之前先申報該 wave 會改動什麼，再由 gate 負責 push：

    S=~/agent-board/tools/scope-gate/scope.js
    node $S declare --op <ticket> --root <worktree> --plan '<path>=<reason>' --ship
    node $S ship <grant>

若 wave 觸及未申報的檔案，或建基於舊 base，gate 會將其攔下（2026-11-30 曾有此類匯出抹去線上的 startflow wave）；gate 會執行 `tests/`、push，然後比對線上的 bytes。在 Mac 上，直接 push 到 `main` 會被 hook 拒絕。

在 Muse VM 上，同一 gate 由 `wave.py` 進入；`gh-push-dist.py` 不再用於此 repo（2026-12-26 一個過期的 dist 曾蓋掉線上的改動）：

    W=~/workspace/tools/scope-gate/wave.py
    python3 $W start <dir>     # 線上 main 的全新 worktree，在其中修改並 commit
    tools/verify/deploy-gate.sh <dir> --op <ticket> --plan '<path>=<reason>'

Runbook：agent-board `docs/runbooks/scope-gate.md`。

## zh-Hant 字體 gate（2026-12-13）

`play/index.html` 是 zh-Hant 頁面：其中文文字若出現簡體專用字（以「泞」代「濘」、以「揾」代「搵」等），即屬洩漏。

    cd tests && npm install && npm test        # gate: visible HTML + every Chinese string in the game code
    node tools/zh-hant-fix.mjs play/index.html # fix: converts exactly what the lint reports

兩者均使用 `@dawn-studio/zh-convert`（`findScriptLeaks` / `zh-leak-lint`），並共用同一個 view（`tests/zh-hant-view.mjs`），該 view 不會觸及日文及韓文文字（体 残 黄 温 静 均為正確的 shinjitai）。False positive 須在 lib 內修正，永不在此另設本地對照表。

**Wave 匯出必須先通過 gate，方可作 mirror push**：mirror push 會整個取代 `play/index.html`，過往亦曾刪去 `tests/`（focus-lock，ce46b8a）。先對匯出的檔案執行 fixer，再執行 gate，然後 push；dist mirror 內須保留 `tests/` 及 `tools/`（以及 `.github/` 和下文四個 publish guard 檔案）。

**後備防線：** `.github/workflows/zh-gate.yml` 於每次 push（包括 wave 匯出）執行同一個 gate，若洩漏重現或 gate 檔案遭移除即轉紅。它無法阻止 push，因為 Cloudflare Pages 會自行 deploy `main`；故一旦轉紅，即須執行 fixer，再 push 一次。

## 發布 allowlist（2026-12-25）

Cloudflare Pages 會上載整個 repo；只有 `_routes.json` 的 `exclude` 所列路徑會對外提供，其餘一律由 `functions/_middleware.js` 回應 404（此 README、`tests/`、`tools/`、`.github/`）。

**Mirror push 必須保留以下四個檔案：** `_routes.json`、`functions/_middleware.js`、`dawn-publish.json`、`.github/workflows/dawn-publish.yml`。欠缺前三者，網站便會再次對外提供整個 repo。

新增或移除網站檔案（`play/` 以外）時，須在 push 之前重新產生 allowlist，否則新檔案在線上網站會是 404。

    curl -fsSLo /tmp/dawn-publish.mjs https://raw.githubusercontent.com/hectorchanht/dawn-studio/main/lib/dawn-publish/v1/dawn-publish.mjs
    node /tmp/dawn-publish.mjs sync . && node /tmp/dawn-publish.mjs check .

`dawn-publish` workflow 會檢查每次 push、branch preview 及線上網站。此 guard 為共用：須在 dawn-studio 的 `lib/dawn-publish` 修改，永不在此修改。

## Landing 的 header／footer 及 button 來源（2027-01-02）

Landing（`index.html`）的 header 及 footer 由共用的 Dawn Chrome 產生，不在此 repo 手寫：改 `dawn-chrome.json`，再執行 `node tools/dawn-chrome.mjs sync`。`dawn-chrome` workflow 於每次 push 及每星期比對線上元件。Mirror push 必須保留 `dawn-chrome.json`、`tools/dawn-chrome.mjs` 及該 workflow。

所有 button 的樣式只在 `play/buttons.css`，landing 與遊戲共用。修改後執行 `node tests/button-source.test.mjs --stamp`，更新兩頁及 `sw.js` 內的 `?v=`。

## 巢穴特效（pixelfx）

`play/nh-fx.js` 由 `tools/nh-fx/` build 而成（vendored pixelfx，MIT，鎖定 commit 5294518）：`node tools/nh-fx/build.mjs`。沒有它，遊戲仍可運行。Mirror push 必須保留 `play/nh-fx.js` 及 `tools/nh-fx/`。

## Start-flow gate

`cd tests && node --test start-flow.test.mjs` 會在 headless Chrome 中由頭開始遊玩一次（可用 `CHROME_BIN` 覆寫）；加上 `NH_URL=https://nighthunt.dawnstudio.app/` 即可檢查已 deploy 的遊戲。

## 死亡遺產 gate（2026-12-03，第一批）

`cd tests && node --test death-legacy.test.mjs` 以真實擊殺驗證：敵情卡逐次解鎖（`SAVE.intel`）、巢主身上的破勢錶與弱點、結算主持對白、故事拼圖，以及死亡畫面的行動掣均在首屏。加上 `NH_URL=https://nighthunt.dawnstudio.app/` 即可檢查線上遊戲。新增巢主時，其招式 id 須見於 `INTEL_MOVES`，否則 test 轉紅。
