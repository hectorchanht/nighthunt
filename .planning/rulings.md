# Rulings and what guards them

One line per Hector ruling: the ruling, then the test or written rule that fails or applies if it regresses.

- 2026-11-30 — JadeFall series label: series name first (`JadeFall 系列 — 夜獵 Night Hunt`) in landing title, og/twitter title, manifest name/description, README (ecf4611). Guard: `tests/series-label.test.mjs`, run on every push by `.github/workflows/zh-gate.yml`.
- 2026-12-01 — Boss arena (仇恨唔准甩, fde38f1): wave-boss damage gate 300 (was 340); lair combat radius 320, separate from wake 120; no position leash, a woken boss is never sent home or healed for drifting (only the `stuck` fallback and a new zone expedition reset it); a wake warning cancels by the 320 radius. Guard: `tests/arena-ruling.test.mjs`, run on every push by `.github/workflows/zh-gate.yml`.
- 2026-11-30 — New player start (Hector's phone): zero popups at start; an alarm always brings a visible, awake guardian (alarm clock runs in real time even while a lesson stops the world, NH-TUT-PAUSE 2026-12-23); respawn 0 = spawn; a gate-shut lair shows no red ring and no "重生"; story slice tells sky-rift, guardian, campfire as viewpoints. Guard: `tests/start-flow.test.mjs` (real Chrome, also `NH_URL=https://nighthunt.dawnstudio.app/` for live), run on every push by `.github/workflows/zh-gate.yml`.
