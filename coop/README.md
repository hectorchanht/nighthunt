# nighthunt-coop — 夜獵 small-party real-time co-op room server

Cloudflare Worker + one Durable Object per room. First multiplayer deliverable of the
production phase (brief: agent-board `todos/done/dawn-brotato-jadefall-arena-2026-11-29.md`,
amendments 2026-11-29 "small-party co-op first" + 21:55 "URL-state security").

Branch `coop-room`. Not on `main`: `main` is the live-site deploy mirror (see repo README).

## What slice 1 does

| Brief requirement | Where | Proof |
|---|---|---|
| Room = one share link (URL = state), no lobby browser | `POST /api/coop/rooms` → signed token + `link` | e2e `room created with signed link` |
| Server validates every status in the URL; tamper → reject | `src/sign.ts` HMAC-SHA256; Worker verifies, DO re-verifies + compares to the config stored at first join | unit `sign.test.ts` (5), e2e `tampered link (size 3→5) refused` |
| Server authoritative for damage / drops / rewards | `src/room-core.ts`: clients send intents only (`hit` / `pick` / `ready` / `signal`); damage = canon dmg × printed tier mult − canon armor; canon cooldown enforced | unit `anti-cheat` (4); a `dmg:9999` field is ignored |
| Shared jade pool + alternating draft, personal builds | draft order rotates each break; picker pays from the shared pool; offers per hunter | unit `3-player run`, e2e `draft bought builds` |
| Disconnect → 助戰 AI takes over; reconnect hands back | `leave()` flags the seat AI; DO alarm fires its weapons on canon cooldown, auto-drafts; `?seat=<key>` reclaims | unit + e2e `助戰 AI takes over`, `rejoin … hands back` |
| One lair boss + one wave stage, scaled for 2/3/5 | `src/rules.ts` `STAGES`, `HP_SCALE`, `COUNT_SCALE` | e2e `run cleared: waves + boss` |
| Per-player drop tables (no loot rolling against friends) | every hunter rolls own 碎片; boss pays each `FRAGMENT_BOSS` | e2e `boss pays every hunter fragments` |
| Preset signals only | `SIGNALS` | e2e `preset signal broadcast, free text refused` |
| Success test: 3-player run end-to-end, draft + boss + summary shared | `test/e2e/run.mjs` on real workerd | 16/16, summary byte-identical on 3 clients |

## Numbers: one owner per fact

`src/canon.gen.json` is extracted from `../play/index.html` (WEAPONS, MONSTER_CORE, MONSTER_GAME,
SHOP_RULES) by `tools/extract-canon.mjs` — never hand-edit. `npm test` fails if the prototype moved
(`drift`). Co-op tuning in `src/rules.ts` is printed multipliers on canon values, served at
`GET /api/coop/rules`; `rulesAudit()` fails `/api/coop/health` if a rule names a missing canon id.

## Commands

    npm ci
    npm run extract     # re-pull canon after a prototype wave
    npm test            # drift gate + 16 unit tests
    npm run typecheck
    npm run e2e         # spawns wrangler dev (local workerd), 3 hunters play a full run (~80 s)
    npm run e2e -- --base https://<deployed-worker>   # live verify a deployment

## Deploy (dev/preview separate from production)

    npx wrangler secret put ROOM_SECRET --env preview   # ≥16 chars, random
    npx wrangler deploy --env preview                   # → nighthunt-coop-preview
    npm run e2e -- --base https://nighthunt-coop-preview.<account>.workers.dev

Production (`nighthunt-coop`, no `--env`) only after the preview passes e2e and the client is wired.

## Client (slice 2)

The Svelte client (`../app/src/coop/`) reads `?room=<token>&coop=<this worker's origin>`: the room link this
worker hands out carries both (`PLAY_URL` var = the play page; preview → `https://svelte-mvp.nighthunt.pages.dev/next/`).
The client only connects to allow-listed hosts (`nighthunt-coop[-preview].*.workers.dev`, `*.dawnstudio.app`,
localhost). It shows the 3-seat lobby + 就緒, relays the engine's own weapon fire (runtime seam on `fireWeapon`)
as `hit` intents on the shared beasts, renders the alternating draft turn and the shared summary.
Gate: `app: npm run seam:coop` (in `gate:client`) — a real page + 2 scripted hunters on local workerd; every frame
the page sent must be a pure intent (`auditFrame`). Needs `npm ci` here first (it spawns `wrangler dev`).

Deploy creds: `coop/.env` (git-ignored) with `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` for the Dawn account.

## Not built yet (next)

- Positions / movement are client-side; the server judges hits by target id + cooldown, not range.
- Accounts: seats are anonymous (name + seat key); bridge to the shared Dawn account is not built.
- Room creation is not rate-limited yet.
