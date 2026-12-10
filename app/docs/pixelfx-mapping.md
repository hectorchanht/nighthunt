# 夜獵 × pixelfx — 技能 / 攻擊特效對照表

Source of truth: `src/fx/catalog.ts` (this page is its printout; `test/pixelfx.test.mjs` fails if a weapon or
skill has no vendored effect). Library: [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) @ `5294518`, MIT,
vendored in `src/vendor/pixelfx/` (see `VENDOR.md`). Board item: `nighthunt-pixelfx-attacks-2026-11-30`.

## 點運作

- Runtime seam, engine byte-identical: `src/fx/bridge.ts` wraps the engine's own `fireWeapon` (出招),
  `damageEnemy` (命中 — only when hp really dropped; DoT ticks skipped), `killEnemy` (擊殺 — only newly dead)
  and the ten skill functions (`doDash` … `doIgnite`, fired only when the engine's state shows the skill went
  off). Player hurt = the hp drop the engine's many damage paths share.
- `src/fx/layer.ts` renders each effect into its own pixelfx frame (colour + additive light), and blits it onto
  one overlay canvas (`#nhFx`, right after `#game`, `pointer-events:none`) in the engine's camera:
  `screen = (world − cam) × camZoomCur + shake`.
- Hit-feel = the engine's, not a second copy: while the engine holds a hit-stop (`G.hitStop`, granted by its
  own `grantHitStop` / FEEL table on hits, crits, kills, elites, bosses, 玉爆, parries) every effect freezes on
  its contact frame; the engine's trauma shake moves them with the world; layering = pixelfx colour + light
  buffers. Reduced motion (engine `REDUCED`) clears and spawns nothing.
- Budget follows the engine's own quality governor (`GOV.tier`): 32 → 10 live effects, hits/s capped, one
  burst per spot per ~0.1 s (an AoE hitting 12 enemies plays once there). When full, a pressed skill evicts a
  kill, a kill evicts a hit, a hit evicts a cast glint — never the reverse.
- Lazy chunk: core + 26 effects = 177 kB (69 kB gzip), loaded after first paint.

## Library weighing (Hector 2026-11-30 library policy)

| Decision | Picked | Why | Rejected |
|---|---|---|---|
| Effect source | pixelfx (MIT, 0 deps, seeded, palette options) | Hector-named; 244 code-drawn effects; recolour without editing code; no `Math.random` (the engine's seeded harness shares it) | hand-drawn sprites (art cost); sprite-sheet bake (loses palette recolour + 120 Hz sim) |
| Blit | Canvas 2D overlay | pixelfx is CPU pixels → a GPU path only adds a texture upload per effect per frame and a 2nd live WebGL context beside the engine's Pixi v7 (mobile context limits) | Pixi v8 overlay now — revisit when step c moves the world to v8 (the `Surface` seam is ready) |
| Hit-stop / shake | engine `grantHitStop` + `G.trauma` | values are canon (FEEL table, 0.12 s/s budget); one owner per fact | pixelfx `act.hits` timing (would be a second, diverging hit-stop table) |

## 對照表 (skill → effect → 出處)

| 夜獵動作 | 時機 | pixelfx effect | 出處 |
|---|---|---|---|
| 近戰出招 melee cast — 琥珀・金 | 出招 | `melee/sword-slash` | pixelfx melee/sword-slash (MIT, patch-gg/pixelfx@5294518) |
| 近戰出招 melee cast — 赭石・青銅 | 出招 | `melee/hammer-smash` | pixelfx melee/hammer-smash (MIT, patch-gg/pixelfx@5294518) |
| 近戰出招 melee cast — 藍玉 | 出招 | `melee/spear-sweep` | pixelfx melee/spear-sweep (MIT, patch-gg/pixelfx@5294518) |
| 近戰出招 melee cast — 紅瑪瑙 | 出招 | `melee/heavy-cleave` | pixelfx melee/heavy-cleave (MIT, patch-gg/pixelfx@5294518) |
| 近戰出招 melee cast — 翡翠 | 出招 | `nature/vine-whip` | pixelfx nature/vine-whip (MIT, patch-gg/pixelfx@5294518) |
| 遠程出招 ranged cast (glint along the engine shot angle) | 出招 | `impacts/hit-spark` | pixelfx impacts/hit-spark (MIT, patch-gg/pixelfx@5294518) |
| 脈衝法器 pulse weapons (鈴/鼓…) — non-earth | 出招 | `lightning/thunderclap` | pixelfx lightning/thunderclap (MIT, patch-gg/pixelfx@5294518) |
| 脈衝法器 pulse weapons — earth | 出招 | `impacts/ground-slam` | pixelfx impacts/ground-slam (MIT, patch-gg/pixelfx@5294518) |
| 命中 single hit (metal/wood/fire) | 命中 | `impacts/hit-spark` | pixelfx impacts/hit-spark (MIT, patch-gg/pixelfx@5294518) |
| 命中 earth | 命中 | `impacts/blunt-hit` | pixelfx impacts/blunt-hit (MIT, patch-gg/pixelfx@5294518) |
| 命中 water | 命中 | `water/splash` | pixelfx water/splash (MIT, patch-gg/pixelfx@5294518) |
| 命中 範圍 aoe | 命中 | `explosions/small-explosion` | pixelfx explosions/small-explosion (MIT, patch-gg/pixelfx@5294518) |
| 命中 連鎖 chain | 命中 | `lightning/zap-hit` | pixelfx lightning/zap-hit (MIT, patch-gg/pixelfx@5294518) |
| 暴擊 crit | 命中 | `impacts/crit-hit` | pixelfx impacts/crit-hit (MIT, patch-gg/pixelfx@5294518) |
| 擊殺 normal | 擊殺 | `pickups/collect-burst` | pixelfx pickups/collect-burst (MIT, patch-gg/pixelfx@5294518) |
| 擊殺 精英 elite | 擊殺 | `holy/feather-burst` | pixelfx holy/feather-burst (MIT, patch-gg/pixelfx@5294518) |
| 擊殺 首領 boss | 擊殺 | `explosions/implosion` | pixelfx explosions/implosion (MIT, patch-gg/pixelfx@5294518) |
| 疾風 (doDash) | 技能發動 | `nature/leaf-storm` | pixelfx nature/leaf-storm (MIT, patch-gg/pixelfx@5294518) |
| 玉爆 (doBurst) | 技能發動 | `arcane/mana-burst` | pixelfx arcane/mana-burst (MIT, patch-gg/pixelfx@5294518) |
| 玉盾 (doAegis) | 技能發動 | `holy/divine-shield` | pixelfx holy/divine-shield (MIT, patch-gg/pixelfx@5294518) |
| 血包 (doHeal) | 技能發動 | `holy/heal-aoe` | pixelfx holy/heal-aoe (MIT, patch-gg/pixelfx@5294518) |
| 玉降 (doZone) | 技能發動 | `arcane/magic-circle-cast` | pixelfx arcane/magic-circle-cast (MIT, patch-gg/pixelfx@5294518) |
| 時停 (doTimeStop) | 技能發動 | `arcane/time-stop` | pixelfx arcane/time-stop (MIT, patch-gg/pixelfx@5294518) |
| 令咒 (doGeass) | 技能發動 | `shadow/hex-sigil` | pixelfx shadow/hex-sigil (MIT, patch-gg/pixelfx@5294518) |
| 凝時 (toggleSlow) | 技能發動 | `arcane/rune-circle` | pixelfx arcane/rune-circle (MIT, patch-gg/pixelfx@5294518) |
| 架式 (doStance) | 技能發動 | `impacts/parry` | pixelfx impacts/parry (MIT, patch-gg/pixelfx@5294518) |
| 營火 (doIgnite) | 技能發動 | `fire/fire-ring` | pixelfx fire/fire-ring (MIT, patch-gg/pixelfx@5294518) |
| 受傷 player hurt | 受傷 | `impacts/hit-spark` | pixelfx impacts/hit-spark (MIT, patch-gg/pixelfx@5294518) |


## 剔走 (art bible §3: sci-fi / guns / cartoon 唔入)

| 剔走 | 理由 |
|---|---|
| scifi/* (12) | sci-fi tech (EMP, hologram, laser grid, warp) — fails bible axis 1, fake-future ban |
| projectiles/bullet-tracer, muzzle-*, laser-bolt, plasma-shot, rocket, homing-missile | guns / sci-fi |
| moves/pistol-shots, moves/rocket-launcher | guns |
| explosions/nuke, grenade, barrel-explosion, plasma-explosion, firework-rocket, cartoon-pow | modern ordnance / cartoon register |
| lightning/tesla-coil, plasma-ball, spark-arc | electrical apparatus (spark-arc draws two metal electrodes) — sci-fi |
| impacts/shield-block | hex-grid energy shield = hologram look |
| critters/* (12) | cartoon critters; NightHunt monsters are its own codex sprites |
| transitions/crt-off, glitch-wipe | screen-tech look; transitions are UI, not world FX |
| impacts/hit-flash, arcane/blink-in, arcane/blink-out, holy/heal, spawn/soul-rise, spawn/shatter-death | paints the stock grey dummy body; NightHunt draws its own hunter/monster sprites, so a humanoid body over them reads wrong |
| moves/* acted chains (12) | whole acted moves need the pixelfx body; their timing data is already covered by the engine's own hit-stop table (FEEL / grantHitStop), which this layer follows |

## Material ramps (dual-axis test: 材料千年有、光影現代先做到)

Element anchors are read from the engine's `ELEMENTS[el].col` at runtime; dark / bright ends are mineral.
No neon, indigo tech glow or hologram blue (test fails on hue 215–265° with saturation > 0.45).

| key | material | ramp (dark → bright) |
|---|---|---|
| metal | 琥珀・金 | #2e1d06 #7c6222 #c19e3b #f2c94c #f7da80 #fbe8aa #fff4cf |
| wood | 翡翠 | #08291c #37795c #60be93 #7df0bb #a9f6d2 #cbfbe4 #eafff4 |
| water | 藍玉 | #0b2530 #446e7a #76aeba #9adbe8 #bce8f1 #d7f3f9 #effcff |
| fire | 紅瑪瑙 | #3a0e0a #89462b #ce7748 #ff9a5c #ffbc8f #ffd8b8 #fff0dc |
| earth | 赭石・青銅 | #2c1a0c #715332 #ad8553 #d8a86a #e8c598 #f4ddbc #fff1dc |
| jade | 玉 | #072a1c #207351 #36b37f #46e0a0 #87ecc1 #bbf6dc #e8fff3 |
| violet | 紫玉 | #1e0f2a #5a4070 #8f6bad #b48ad8 #ceb0e8 #e4cff4 #f6eaff |
| rose | 粉玉 | #33121f #7b5369 #bb8caa #e8b4d8 #f1cce5 #f9dfef #fff0f8 |
| blood | 血玉 | #2a0806 #732e21 #b35039 #e0684a #ec9a84 #f6c3b3 #ffe6dc |

## Gates

- `npm test` → `test/pixelfx.test.mjs` (coverage of all 457 weapons + skills, every effect renders, ramps, vendoring, seam, layer). Mutation: drop the hp-dropped check → red.
- `npm run gate:client` → `tools/pixelfx-seam.mjs`: real page, real engine fire → hit → kill, skills through the engine's input path, overlay pixels, pointer unchanged, hit-stop freeze + resume, reduced motion. Mutation: unhook `killEnemy` → red.

## Known engine finding (not fixed here — values are law in `play/index.html`)

34 `MID_OPS` rows added in WAVE-65…81 have no `stage`; the engine's `draftPool` throws `od.stage[0]` whenever
its random pick lands on one, so that level-up draft fails to open. The seam allow-lists exactly this signature.
