// pixelfx attack effects (Node half). The Chrome half (tools/pixelfx-seam.mjs, in `npm run gate:client`) plays
// a real run on the built client and checks cast / hit / kill / skill effects reach the screen.
//   • coverage: every engine weapon (all WEAPONS keys, from the prototype's own tables) and every skill resolves
//     to a vendored effect; every vendored effect renders visible pixels in its NightHunt material ramp
//   • materials: ramps start dark and end bright, anchor on the engine's element colours, no banned hues
//   • vendoring: MIT LICENSE + NOTICE present, no Math.random / Date.now (the engine's seeded runs share them)
//   • seam: hooks call the engine first and return its result; effects only on real landed hits / new deaths /
//     skills that fired; an effect failure never breaks the engine; an engine error plays nothing
//   • layer: budget caps, AoE dedupe, hit-stop freeze, camera transform
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { VENDORED, castSpec, hitSpec, killSpec, SKILL_FX, HURT_FX, ramp, MATERIAL, inventory, probeSkill, skillFired } from '../src/fx/catalog.ts'
import { MODULES } from '../src/fx/registry.ts'
import { FxLayer, BUDGET_BY_TIER } from '../src/fx/layer.ts'
import { hookEngine } from '../src/fx/bridge.ts'
import { createFx, createFrame, composite } from '../src/vendor/pixelfx/src/core/fx.js'
import { WEAPONS, WMETA, ELEMENTS } from '../src/core/proto.gen.js'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const VENDOR = path.join(APP, 'src/vendor/pixelfx')
const hexRgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const lum = c => { const [r, g, b] = hexRgb(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b }

test('every engine weapon resolves to a vendored cast effect and every element hit to a vendored hit effect', () => {
  const keys = Object.keys(WEAPONS)
  assert.ok(keys.length > 400, 'WEAPONS table read from the prototype (' + keys.length + ')')
  const used = new Set()
  for (const k of keys) {
    const def = WEAPONS[k], cls = def.cls || (WMETA[k] || [])[0], el = (WMETA[k] || [])[1]
    const c = castSpec({ cls, el, aoePulse: !!def.aoePulse })
    const h = hitSpec({ el, aoe: !!(def.aoe || def.aoePulse), chain: !!def.chain })
    for (const s of [c, h]) { assert.ok(MODULES[s.id], k + ' → ' + s.id + ' not vendored'); used.add(s.id) }
  }
  // the matrix really branches: melee per element, ranged glint, pulse, aoe, chain all exercised by real weapons
  for (const id of ['melee/sword-slash', 'melee/hammer-smash', 'melee/spear-sweep', 'melee/heavy-cleave', 'nature/vine-whip', 'impacts/hit-spark', 'explosions/small-explosion', 'lightning/zap-hit']) assert.ok(used.has(id), id + ' never chosen by a real weapon')
})

test('every skill, kill tier and the hurt flash map to a vendored effect; inventory lists them all', () => {
  for (const s of Object.values(SKILL_FX)) assert.ok(MODULES[s.id], s.fn + ' → ' + s.id)
  for (const e of [{}, { elite: true }, { boss: true }]) assert.ok(MODULES[killSpec(e).id])
  assert.ok(MODULES[hitSpec({ crit: true }).id]); assert.ok(MODULES[HURT_FX.id])
  assert.deepEqual(Object.keys(MODULES).sort(), [...VENDORED].sort(), 'registry = catalog VENDORED')
  const inv = inventory()
  for (const role of ['cast', 'hit', 'kill', 'skill', 'hurt']) assert.ok(inv.some(r => r.role === role), role)
  for (const r of inv) assert.match(r.source, /pixelfx .*MIT/)
  // every skill button the engine ships has a row (dash/burst/aegis are the engine's skill order)
  for (const k of ['dash', 'burst', 'aegis']) assert.ok(inv.some(r => r.action.includes(SKILL_FX[k].fn)), k)
})

test('every vendored effect renders visible pixels in a NightHunt ramp', () => {
  for (const id of VENDORED) {
    const mod = MODULES[id], [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin ?? [w / 2, h / 2]
    const fx = createFx(mod, { x: ox, y: oy, palette: ramp('jade') })
    const frame = createFrame(w, h), rgba = new Uint8ClampedArray(w * h * 4)
    let best = 0
    for (let i = 0; i < 24; i++) { fx.update(1 / 30); frame.color.fill(0); frame.light.fill(0); fx.draw(frame); composite(frame, rgba, null); let n = 0; for (let j = 3; j < rgba.length; j += 4) if (rgba[j] > 40) n++; best = Math.max(best, n) }
    assert.ok(best > 30, id + ' drew ' + best + ' visible pixels')
  }
})

test('material ramps: dark → bright, anchored on the engine element colours, no neon / indigo tech hues', () => {
  for (const el of ['metal', 'wood', 'water', 'fire', 'earth']) assert.equal(MATERIAL[el].anchor.toLowerCase(), ELEMENTS[el].col.toLowerCase(), el + ' fallback = engine ELEMENTS colour')
  for (const m of Object.keys(MATERIAL)) {
    const r = ramp(m)
    assert.equal(r.length, 7)
    assert.ok(lum(r[0]) < 45 && lum(r[6]) > 200, m + ' runs dark → bright')
    for (const c of r) {
      const [R, G, B] = hexRgb(c), mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx ? (mx - mn) / mx : 0
      let hue = 0; if (mx !== mn) { hue = mx === R ? ((G - B) / (mx - mn)) % 6 : mx === G ? (B - R) / (mx - mn) + 2 : (R - G) / (mx - mn) + 4; hue = (hue * 60 + 360) % 360 }
      assert.ok(!(hue > 215 && hue < 265 && sat > 0.45 && mx > 90), m + ' ' + c + ' is indigo / hologram blue (banned)')
    }
  }
  assert.equal(ramp('water', '#123456')[3], '#123456', 'engine colour wins over fallback')
  assert.equal(ramp('water', 'not-a-colour')[3], MATERIAL.water.anchor)
})

test('vendored pixelfx: MIT licence + notice kept, commit pinned, no Math.random / Date.now', () => {
  assert.match(fs.readFileSync(path.join(VENDOR, 'LICENSE'), 'utf8'), /MIT License/)
  assert.match(fs.readFileSync(path.join(VENDOR, 'NOTICE.md'), 'utf8'), /Hugo Duprez/)
  assert.match(fs.readFileSync(path.join(VENDOR, 'VENDOR.md'), 'utf8'), /5294518ce7c72e48b6100a744596e0acf57f2826/)
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])
  for (const f of walk(path.join(VENDOR, 'src')).filter(f => f.endsWith('.js'))) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /Math\.random|Date\.now/, f)
  for (const f of walk(path.join(APP, 'src/fx'))) assert.doesNotMatch(fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, ''), /Math\.random\(/, f)
})

// ---- seam: a fake engine shaped like the prototype ----
function fakeEngine () {
  const G = { mode: 'play', player: { x: 100, y: 100, hp: 50, face: 1, atkA: 0 }, skills: { dash: { cd: 0 }, burst: { cd: 0 }, aegis: { cd: 0 } }, rings: [], healPacks: 1, hitStop: 0 }
  const v = { G, REDUCED: false, ELEMENTS, WEAPONS, WMETA, effElement: k => (WMETA[k] || [])[1], GOV: { tier: 0 } }
  const calls = []
  const w = {
    fireWeapon: wi => { calls.push('fire'); return wi.key !== 'none' },
    damageEnemy: (e, raw, crit, src) => { calls.push('dmg'); if (raw === 'throw') throw new Error('engine boom'); e.hp -= raw; if (e.hp <= 0) w.killEnemy(e); return 'engine-ret' },
    killEnemy: e => { calls.push('kill'); e.dead = true },
    doDash: () => { if (G.skills.dash.cd > 0) return; G.skills.dash.cd = 2.5 },
    doBurst: () => { G.skills.burst.cd = 9; G.rings.push({ x: 1, y: 2 }) },
    doHeal: () => { if (G.healPacks <= 0) return; G.healPacks-- },
    doGeass: () => { G.geassLeft = (G.geassLeft || 0); return false },
  }
  return { G, v, w, calls }
}

test('hooks run the engine first, return its result, and play effects only on real events', () => {
  const { G, v, w, calls } = fakeEngine(), got = []
  const rep = hookEngine({ spawn: (role, spec, x, y) => { got.push([role, spec.id, Math.round(x), Math.round(y)]); return true }, error: e => { throw e } }, () => v, w)
  assert.ok(rep.hooked.includes('fireWeapon') && rep.hooked.includes('damageEnemy') && rep.hooked.includes('killEnemy') && rep.hooked.includes('doDash'))
  assert.ok(rep.missing.includes('doZone'), 'missing engine functions are reported, not silently skipped')
  const sword = Object.keys(WEAPONS).find(k => (WMETA[k] || [])[0] === 'melee' && (WMETA[k] || [])[1] === 'metal')
  assert.equal(w.fireWeapon({ key: sword }), true); assert.equal(got.at(-1)[0], 'cast'); assert.equal(got.at(-1)[1], 'melee/sword-slash')
  assert.equal(w.fireWeapon({ key: 'none' }), false); assert.equal(got.length, 1, 'no target → no cast effect')
  const e = { x: 200, y: 150, r: 10, hp: 30 }
  assert.equal(w.damageEnemy(e, 5, false, sword), 'engine-ret'); assert.equal(got.at(-1)[0], 'hit')
  w.damageEnemy(e, 0, false, sword); assert.equal(got.filter(g => g[0] === 'hit').length, 1, 'no hp lost → no hit effect')
  w.damageEnemy(e, 3, false, 'dot'); assert.equal(got.filter(g => g[0] === 'hit').length, 1, 'DoT ticks play nothing')
  w.damageEnemy(e, 99, true, sword)
  assert.deepEqual(got.slice(-2).map(g => g[0]).sort(), ['hit', 'kill']); assert.equal(got.find(g => g[0] === 'hit' && g[1] === 'impacts/crit-hit')?.[1], 'impacts/crit-hit')
  w.killEnemy(e); assert.equal(got.filter(g => g[0] === 'kill').length, 1, 'already dead → no second kill effect')
  w.doDash(); w.doDash(); assert.equal(got.filter(g => g[1] === 'nature/leaf-storm').length, 1, 'refused press (cooldown) plays nothing')
  w.doHeal(); w.doHeal(); assert.equal(got.filter(g => g[1] === 'holy/heal-aoe').length, 1)
  w.doGeass(); assert.equal(got.filter(g => g[1] === 'shadow/hex-sigil').length, 0)
  assert.throws(() => w.damageEnemy({ x: 0, y: 0, hp: 5 }, 'throw', false, sword), /engine boom/, 'engine errors propagate')
  assert.ok(calls.length > 5)
  // reduced motion (engine REDUCED) and non-play modes play nothing
  const n = got.length; v.REDUCED = true; w.damageEnemy({ x: 0, y: 0, r: 5, hp: 9 }, 2, false, sword); v.REDUCED = false
  G.mode = 'menu'; w.fireWeapon({ key: sword }); G.mode = 'play'
  assert.equal(got.length, n)
})

test('an effect failure never breaks the engine; hooking twice wraps once; other seams stay reachable', () => {
  const { v, w } = fakeEngine(); w.fireWeapon.__nhCoop = true
  let errs = 0
  hookEngine({ spawn: () => { throw new Error('fx boom') }, error: () => errs++ }, () => v, w)
  const f1 = w.fireWeapon
  hookEngine({ spawn: () => true, error: () => {} }, () => v, w)
  assert.equal(w.fireWeapon, f1, 'idempotent')
  assert.equal(w.fireWeapon.__nhCoop, true)
  const melee = Object.keys(WEAPONS).find(k => (WMETA[k] || [])[0] === 'melee')
  assert.equal(w.fireWeapon({ key: melee }), true); assert.equal(errs, 1)
})

test('skill probes: fired only when the engine state says so', () => {
  assert.equal(skillFired('zone', probeSkill('zone', { zoneT: 0 }), probeSkill('zone', { zoneT: 8 })), true)
  assert.equal(skillFired('zone', probeSkill('zone', { zoneT: 3 }), probeSkill('zone', { zoneT: 8 })), false)
  assert.equal(skillFired('slow', probeSkill('slow', { slowOn: true }), probeSkill('slow', { slowOn: false })), false, 'turning slow OFF plays nothing')
  assert.equal(skillFired('ignite', probeSkill('ignite', { nearPit: { lit: false } }), probeSkill('ignite', { nearPit: { lit: true } })), true)
})

test('layer: budget caps, AoE dedupe, hit-stop freezes, camera transform matches the engine render()', () => {
  let t = 0
  const L = new FxLayer(() => t)
  const hit = hitSpec({ el: 'metal' })
  for (let i = 0; i < 40; i++) L.spawn('hit', hit, i * 100, 0)
  assert.equal(L.stats.spawned.hit, BUDGET_BY_TIER[0].hitPerSec, 'hits per second capped')
  t = 2000; L.clear()
  assert.equal(L.spawn('hit', hit, 50, 50), true); assert.equal(L.spawn('hit', hit, 55, 52), false, 'same spot within the dedupe window plays once')
  t = 2200; assert.equal(L.spawn('hit', hit, 55, 52), true)
  // kills/skills evict hits when full
  L.clear(); L.tier = 3; t = 9000
  for (let i = 0; i < 20; i++) L.spawn('cast', castSpec({ cls: 'ranged' }), i * 50, 0)
  assert.equal(L.live.length, BUDGET_BY_TIER[3].maxLive)
  assert.equal(L.spawn('kill', killSpec({ boss: true }), 0, 0), true); assert.equal(L.live.length, BUDGET_BY_TIER[3].maxLive)
  // freeze: no time passes while the engine holds a hit-stop
  L.clear(); L.tier = 0; L.spawn('skill', SKILL_FX.burst, 0, 0)
  const inst = L.live[0], t0 = inst.fx.t
  L.tick(0.05, true); assert.equal(inst.fx.t, t0, 'frozen on contact')
  L.tick(0.05, false); assert.ok(inst.fx.t > t0)
  // maxLife cuts long one-shots; until() ends loops
  L.clear(); L.spawn('skill', SKILL_FX.dash, 0, 0); for (let i = 0; i < 40; i++) L.tick(1 / 30, false); assert.equal(L.live.length, 0, 'dash cut at maxLife + fade')
  let on = true; L.spawn('skill', SKILL_FX.slow, 0, 0, { until: () => !on }); for (let i = 0; i < 90; i++) L.tick(1 / 30, false); assert.equal(L.live.length, 1, 'slow circle loops while slow is on'); on = false; for (let i = 0; i < 20; i++) L.tick(1 / 30, false); assert.equal(L.live.length, 0)
  // camera: screen = (world − cam) × zoom + shake, art origin on the world point
  L.clear(); L.spawn('kill', killSpec({}), 300, 200); L.tick(0.05, false)
  const blits = []
  L.draw({ begin() {}, blit: (src, sx, sy, sw, sh) => blits.push({ src, sx, sy, sw, sh }), end() {} }, { camX: 100, camY: 50, zoom: 0.6, shakeX: 3, shakeY: -2, w: 400, h: 700, dpr: 2 })
  const k = killSpec({}), m = MODULES[k.id].meta, [ox, oy] = m.origin ?? [m.size[0] / 2, m.size[1] / 2]
  assert.equal(blits.length, 1)
  assert.ok(Math.abs(blits[0].sx - ((300 - 100) * 0.6 + 3 - ox * k.scale * 0.6)) < 1e-6)
  assert.ok(Math.abs(blits[0].sy - ((200 - 50) * 0.6 - 2 - oy * k.scale * 0.6)) < 1e-6)
  assert.ok(blits[0].src.data.some((v, i) => i % 4 === 3 && v > 0), 'pixels composited')
  // off screen: simulated, not drawn
  L.clear(); L.spawn('kill', killSpec({}), 99999, 0); L.tick(0.05, false); blits.length = 0
  L.draw({ begin() {}, blit: () => blits.push(1), end() {} }, { camX: 0, camY: 0, zoom: 1, shakeX: 0, shakeY: 0, w: 400, h: 700, dpr: 1 })
  assert.equal(blits.length, 0)
})
