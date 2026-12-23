# Rulings and what guards them

One line per Hector ruling: the ruling, then the test or written rule that fails or applies if it regresses.

- 2026-11-30 — JadeFall series label: series name first (`JadeFall 系列 — 夜獵 Night Hunt`) in landing title, og/twitter title, manifest name/description, README (ecf4611). Guard: `tests/series-label.test.mjs`, run on every push by `.github/workflows/zh-gate.yml`.
- 2026-12-01 — Boss arena (仇恨唔准甩, fde38f1): wave-boss damage gate 300 (was 340); lair combat radius 320, separate from wake 120; no position leash, a woken boss is never sent home or healed for drifting (only the `stuck` fallback and a new zone expedition reset it); a wake warning cancels by the 320 radius. Guard: `tests/arena-ruling.test.mjs`, run on every push by `.github/workflows/zh-gate.yml`.
