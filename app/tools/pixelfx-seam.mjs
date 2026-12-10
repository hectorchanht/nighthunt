// pixelfx attack effects seam (Chrome half; Node half = test/pixelfx.test.mjs).
//   node tools/pixelfx-seam.mjs --root dist [shot.png]          built client, served locally
//   node tools/pixelfx-seam.mjs --url https://…/next/ [shot.png]  a deployed client
// Plays a real run on the real engine — the engine's own loop auto-fires (this script never calls fireWeapon
// or damageEnemy) — and fails (exit 1) unless:
//   • __nhClient.fx is active with fireWeapon / damageEnemy / killEnemy and every skill function hooked
//   • 出招 cast, 命中 hit and 擊殺 kill effects were spawned by the engine's own fire → hit → kill chain
//   • skills pressed through the engine's input path (skillInput / doZone / doTimeStop / doHeal …) play their effect
//   • the overlay canvas really has effect pixels on it, sits right after #game, pointer-events none,
//     and the engine's canvas still receives the pointer (elementFromPoint)
//   • while the engine holds a hit-stop (grantHitStop, the engine's own function) the effects freeze
//   • reduced motion (the engine's REDUCED) clears effects and spawns none
//   • no effect error, no uncaught page error
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openPage, serveDir } from './cdp.mjs'
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] }
const shot = process.argv.slice(2).find(a => a.endsWith('.png'))
const srv = arg('--url') ? null : await serveDir(path.resolve(APP, arg('--root') || 'dist'))
const base = arg('--url') || srv.url
const fail = []
const page = await openPage(base + (base.includes('?') ? '&' : '?') + 'nhdebug=1')
try {
  await page.waitFor('document.readyState === "complete" && typeof newGame === "function" && window.__nhClient && window.__nhClient.fx && window.__nhClient.fx.reason !== "loading"', 180000)
  const r = await page.evaluate(`(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const fx = window.__nhClient.fx, cv = document.getElementById('nhFx');
    const pixels = () => { const g = cv.getContext('2d'); const d = g.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 24) n++; return n };
    const out = { hooks: fx.hooks, placement: null, phases: {}, maxPixels: 0, freeze: null, reduced: null };
    out.placement = { afterGame: document.getElementById('game').nextElementSibling === cv, pe: getComputedStyle(cv).pointerEvents, z: getComputedStyle(cv).zIndex };
    newGame(); try { launchRun() } catch (e) {} await wait(600);
    // launch may open the prep / first draft screens; the effects under test live in the play loop
    if (G.mode !== 'play') { G.mode = 'play'; try { hideAll() } catch (e) {} await wait(300) }
    out.mode = G.mode;
    const p = G.player;
    // a ring of weak prey right in range. Headless Chrome on swiftshader paints the 16 MB engine at a few fps,
    // so — like the legacy harness — step the engine's own simulation (update(dt)); the engine still picks
    // targets, fires, lands hits and kills by itself. A rAF yield between steps lets the overlay draw.
    const ring = () => { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; try { spawnEnemy('mini', p.x + Math.cos(a) * 70, p.y + Math.sin(a) * 70) } catch (e) {} } };
    const frame = () => new Promise(r => requestAnimationFrame(() => r()));
    ring();
    const t0 = performance.now(); let steps = 0;
    while (steps < 400 && !(fx.spawned.cast > 2 && fx.spawned.hit > 2 && fx.spawned.kill > 0)) {
      for (let i = 0; i < 4; i++) { update(0.05); steps++ }
      if (G.mode !== 'play') { G.mode = 'play'; try { hideAll() } catch (e) {} }
      await frame(); out.maxPixels = Math.max(out.maxPixels, pixels());
      if (G.enemies.filter(e => !e.dead).length < 3) ring();
    }
    out.phases.combat = { ...fx.spawned, steps, ms: Math.round(performance.now() - t0) };
    // skills through the engine's own input paths
    const skills = {};
    // kills level the hunter up → the engine opens its draft; the effects under test live in the play loop
    const play = () => { if (G.mode !== 'play') { G.mode = 'play'; try { hideAll() } catch (e) {} } };
    const press = async (name, fn) => { const before = fx.spawned.skill; let ret; play(); try { ret = fn() } catch (e) { skills[name] = 'threw ' + e.message; return } await frame(); skills[name] = fx.spawned.skill > before ? fx.last.skill : 'none (engine returned ' + JSON.stringify(ret) + ', mode ' + G.mode + ', skipped ' + fx.skipped.skill + ')'; out.maxPixels = Math.max(out.maxPixels, pixels()) };
    G.skills.dash.cd = 0; await press('dash', () => skillInput('dash'));
    G.skills.burst.cd = 0; await press('burst', () => (typeof skillUnlocked === 'function' && !skillUnlocked('burst')) ? doBurst() : skillInput('burst'));
    G.zone = 100; G.zoneT = 0; await press('zone', () => doZone());
    G.zoneT = 0; G.freezeT = 0; G.zone = 100; await press('timeStop', () => doTimeStop()); G.freezeT = 0;
    G.healPacks = 2; G.player.hp = Math.max(1, Math.floor(G.player.maxHp * 0.5)); await press('heal', () => doHeal());
    out.skills = skills;
    for (let i = 0; i < 3; i++) { await frame(); out.maxPixels = Math.max(out.maxPixels, pixels()) }
    // hit-stop: the engine's own grantHitStop holds the world → effect time stands still, then resumes
    play(); G.skills.burst.cd = 0; try { doBurst() } catch (e) {}
    await frame(); await frame(); play();
    grantHitStop(5, true); await frame();
    const c0 = fx.clock; await wait(300); const c1 = fx.clock, held = G.hitStop > 0;
    // quiet world for the resume check: live prey would let the engine's own loop grant fresh kill hit-stops
    for (const e of G.enemies) e.dead = true;
    G.hitStop = 0; for (let i = 0; i < 12 && fx.clock === c1; i++) { play(); G.hitStop = 0; await frame() }
    out.freeze = { heldClockDelta: +(c1 - c0).toFixed(4), held, resumedDelta: +(fx.clock - c1).toFixed(4), frozenFrames: fx.frozenFrames };
    // pointer still lands on the engine canvas
    const gr = document.getElementById('game').getBoundingClientRect();
    // whatever the engine page has at a world point (its canvas, or a HUD control over it) must be the same
    // with the overlay present and with it removed: the overlay never takes a pointer
    const pts = [[0.5, 0.4], [0.3, 0.6], [0.7, 0.75], [0.5, 0.9]].map(([fx_, fy]) => [gr.left + gr.width * fx_, gr.top + gr.height * fy]);
    const at = () => pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? (e.id || e.tagName) : null });
    const withFx = at(); cv.style.display = 'none'; const without = at(); cv.style.display = '';
    out.pointerTarget = { withFx, without, same: JSON.stringify(withFx) === JSON.stringify(without) && !withFx.includes('nhFx') };
    // reduced motion clears and blocks
    play(); REDUCED = true; await frame(); await frame(); const sp = JSON.stringify(fx.spawned); ring(); for (let i = 0; i < 40; i++) update(0.05); await frame(); await frame();
    out.reduced = { live: fx.live, pixels: pixels(), spawnedSame: JSON.stringify(fx.spawned) === sp };
    REDUCED = false;
    out.final = { spawned: fx.spawned, skipped: fx.skipped, errors: fx.errors, lastIds: fx.lastIds, tier: fx.tier };
    return out;
  })()`, { awaitPromise: true, timeout: 120000 })
  const need = ['fireWeapon', 'damageEnemy', 'killEnemy', 'doDash', 'doBurst', 'doAegis', 'doHeal', 'doZone', 'doTimeStop', 'doGeass', 'toggleSlow', 'doStance', 'doIgnite']
  for (const n of need) if (!r.hooks?.hooked?.includes(n)) fail.push('not hooked: ' + n)
  if (!r.placement.afterGame) fail.push('overlay not right after #game')
  if (r.placement.pe !== 'none') fail.push('overlay pointer-events ' + r.placement.pe)
  if (!r.pointerTarget.same) fail.push('overlay changes what the pointer lands on ' + JSON.stringify(r.pointerTarget))
  const c = r.phases.combat
  if (!(c.cast > 0)) fail.push('no 出招 cast effect from the engine auto-fire')
  if (!(c.hit > 0)) fail.push('no 命中 hit effect')
  if (!(c.kill > 0)) fail.push('no 擊殺 kill effect')
  const want = { dash: 'nature/leaf-storm', burst: 'arcane/mana-burst', zone: 'arcane/magic-circle-cast', timeStop: 'arcane/time-stop', heal: 'holy/heal-aoe' }
  for (const [k, id] of Object.entries(want)) if (r.skills[k] !== id) fail.push(`skill ${k}: ${r.skills[k]} (want ${id})`)
  if (!(r.maxPixels > 200)) fail.push('overlay never showed effect pixels (max ' + r.maxPixels + ')')
  if (!r.freeze.held || r.freeze.heldClockDelta !== 0 || !(r.freeze.resumedDelta > 0)) fail.push('effects did not hold during the engine hit-stop / resume after it ' + JSON.stringify(r.freeze))
  if (r.reduced.live !== 0 || r.reduced.pixels !== 0 || !r.reduced.spawnedSame) fail.push('reduced motion did not clear/stop effects ' + JSON.stringify(r.reduced))
  if (r.final.errors) fail.push('effect errors: ' + r.final.errors)
  // Known prototype data bug (found 2026-12-10 by this seam, not caused by it): 34 MID_OPS rows added in
  // WAVE-65…81 have no `stage`, so the engine's draftPool throws `od.stage[0]` whenever its Math.random pick
  // lands on one (the level-up draft then fails to open). Reported in the board result note; allow-listed by
  // its exact signature only — any other page error still fails this gate.
  const KNOWN = e => /reading '0'/.test(e) && /at draftPool /.test(e)
  const known = page.errors.filter(KNOWN), other = page.errors.filter(e => !KNOWN(e))
  if (known.length) console.warn('WARN known prototype bug (MID_OPS rows without stage → draftPool throws) ×' + known.length)
  if (other.length) fail.push('page errors: ' + other.slice(0, 3).join(' | '))
  console.log(JSON.stringify({ mode: r.mode, combat: c, skills: r.skills, maxPixels: r.maxPixels, freeze: r.freeze, pointer: r.pointerTarget, reduced: r.reduced, final: r.final }, null, 1))
  if (shot) {
    // evidence frame: a fresh burst of real combat, captured mid-effect
    await page.evaluate(`(async () => {
      const fr = () => new Promise(r => requestAnimationFrame(() => r())), play = () => { if (G.mode !== 'play') { G.mode = 'play'; try { hideAll() } catch (e) {} } };
      play(); const p = G.player;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; try { spawnEnemy('mini', p.x + Math.cos(a) * 55, p.y + Math.sin(a) * 55) } catch (e) {} }
      G.zoneT = 0; G.zone = 100; doZone();
      for (let i = 0; i < 8; i++) { update(0.05); play(); await fr() }
      G.skills.burst.cd = 0; doBurst(); play(); await fr(); await fr();
    })()`, { awaitPromise: true })
    await page.screenshot(shot); console.log('shot', shot)
  }
} catch (e) { fail.push(String(e && e.stack || e)) } finally { await page.close(); srv?.close() }
if (fail.length) { console.error('PIXELFX SEAM FAIL\n - ' + fail.join('\n - ')); process.exit(1) }
console.log('pixelfx seam: green')
