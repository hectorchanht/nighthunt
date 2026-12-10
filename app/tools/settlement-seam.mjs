// Slice 2 seam (Chrome half): the native Svelte 結算 settlement must show the engine's numbers.
//   node tools/settlement-seam.mjs --root dist [shot.png]       built client, served locally
//   node tools/settlement-seam.mjs --url https://…/next/ [shot.png]   a deployed client
// For seeded end-of-run states it starts a real engine run (newGame), sets the run's numbers, calls the
// engine's own showEnd() — the path every finish/death/bank-night takes — and fails (exit 1) unless:
//   • __nhClient.settlement.native (the seam hooked; otherwise the engine grid is what players see)
//   • every Svelte cell's final text === the engine's own cell text (#stWave …, which the engine still
//     writes) AND === the value read straight from the engine state in this script
//   • the count-up is visibly counting early and settles within the canon 1.5 s (+ one frame)
//   • the engine's own grid is hidden and the Svelte grid is visible inside the open #endOverlay
//   • no uncaught page error
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openPage, serveDir } from './cdp.mjs'
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] }
const shot = process.argv.slice(2).find(a => a.endsWith('.png'))
const srv = arg('--url') ? null : await serveDir(path.resolve(APP, arg('--root') || 'dist'))
const base = arg('--url') || srv.url
const fail = []
const CASES = [
  { name: 'won-deep', set: { wave: 12, kills: 4321, level: 17, totalJade: 987, time: 754.6, bestCombo: 58, hordeKills: 9, tideWaves: [30, 41, 44], won: true } },
  { name: 'died-early', set: { wave: 2, kills: 37, level: 3, totalJade: 12, time: 59.99, bestCombo: 4, hordeKills: 0, tideWaves: [], won: false } },
  { name: 'zeros', set: { wave: 0, kills: 0, level: 1, totalJade: 0, time: 0, bestCombo: 0, hordeKills: undefined, tideWaves: [7], won: false } },
  // the engine as shipped: if its showEnd throws part-way (WAVE-122 malformed pool → renderMenu), its own
  // grid keeps stale numbers; the Svelte grid must still show this run's numbers from engine state
  { name: 'engine-as-shipped', raw: true, set: { wave: 7, kills: 812, level: 9, totalJade: 230, time: 333.3, bestCombo: 21, hordeKills: 3, tideWaves: [50], won: false } },
]
const page = await openPage(base)
try {
  await page.waitFor('document.readyState === "complete" && typeof normalizeSave === "function" && window.__nhClient && window.__nhClient.settlement', 180000)
  const st = await page.evaluate('JSON.stringify(window.__nhClient.settlement)').then(JSON.parse)
  if (!st.native) throw new Error('settlement seam not hooked: ' + st.reason)
  for (const c of CASES) {
    const r = await page.evaluate(`(async () => {
      const s = ${JSON.stringify(c.set)};
      newGame();
      Object.assign(G, { wave: s.wave, kills: s.kills, totalJade: s.totalJade, time: s.time, bestCombo: s.bestCombo, hordeKills: s.hordeKills, tideWaves: s.tideWaves, won: s.won });
      G.player.level = s.level;
      // known prototype data bug (WAVE-122-LATVIA fb2557e, wave 16 pool: missing comma after ["sedna121",2])
      // makes the engine's showEnd throw before it writes its grid. Patch it in memory for the engine-text
      // comparison cases only; the raw case runs the engine as shipped.
      const pool = WAVE_TABLE[15] && WAVE_TABLE[15].pool, orig = pool && pool.slice();
      const engineBug = WAVE_TABLE.some(r => r.pool.some(p => !Array.isArray(p)));
      if (!${!!c.raw} && engineBug) WAVE_TABLE.forEach(r => { for (let i = r.pool.length - 1; i >= 0; i--) if (!Array.isArray(r.pool[i])) r.pool.splice(i, 1) });
      const t0 = performance.now();
      let threw = null; try { showEnd() } catch (e) { threw = String(e && e.message || e) }
      if (orig) { pool.length = 0; pool.push(...orig) }
      await new Promise(r => setTimeout(r, 250));
      const early = [...document.querySelectorAll('.nh-settle [data-stat]')].map(n => [n.dataset.stat, n.querySelector('.num').textContent]);
      while (document.querySelector('.nh-settle')?.dataset.settled !== '1' && performance.now() - t0 < 5000) await new Promise(r => setTimeout(r, 16));
      const settledMs = performance.now() - t0;
      const cells = Object.fromEntries([...document.querySelectorAll('.nh-settle [data-stat]')].map(n => [n.dataset.stat, { shown: n.querySelector('.num').textContent, final: n.dataset.final, value: n.dataset.value, label: n.querySelector('dt').textContent, icon: !!n.querySelector('.ico svg') }]));
      const engine = Object.fromEntries(['stWave','stKills','stLevel','stJade','stTime','stCombo','stTide','stHordeKO'].map(id => [id, document.getElementById(id).textContent]));
      const truth = { wave: G.wave, kills: G.kills, level: G.player.level, jade: G.totalJade, time: G.time, combo: G.bestCombo, tide: tideAvg(), hordeKO: G.hordeKills || 0 };
      const ov = document.getElementById('endOverlay');
      const vis = { overlayOn: ov.classList.contains('on'), engineGrid: getComputedStyle(ov.querySelector('.stat-grid')).display, svelteGrid: getComputedStyle(document.querySelector('.nh-settle')).display };
      return { engineBug, threw, early, settledMs, countUpMs: window.__nhClient.settlement.countUpMs, cells, engine, truth, vis, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
    })()`, { awaitPromise: true })
    const ids = { wave: 'stWave', kills: 'stKills', level: 'stLevel', jade: 'stJade', time: 'stTime', combo: 'stCombo', tide: 'stTide', hordeKO: 'stHordeKO' }
    for (const [k, id] of Object.entries(ids)) {
      const cell = r.cells[k]
      if (!cell) { fail.push(`${c.name}: no Svelte cell ${k}`); continue }
      if (!c.raw && cell.shown !== r.engine[id]) fail.push(`${c.name}: ${k} shows "${cell.shown}" but the engine printed "${r.engine[id]}"`)
      if (cell.final !== cell.shown) fail.push(`${c.name}: ${k} settled text "${cell.shown}" ≠ final "${cell.final}"`)
      const want = r.truth[k] === null ? '' : String(r.truth[k])
      if (cell.value !== want) fail.push(`${c.name}: ${k} value ${cell.value} ≠ engine state ${want}`)
      if (!cell.icon) fail.push(`${c.name}: ${k} has no icon`)
      if (cell.label.length > 8) fail.push(`${c.name}: ${k} label is not oneLine-short ("${cell.label}")`)
    }
    if (!c.raw && r.threw) fail.push(`${c.name}: engine showEnd threw with the known bug patched — ${r.threw}`)
    if (c.raw && r.engineBug && !r.threw) fail.push(`${c.name}: engine bug present but showEnd did not throw (seam assumption changed)`)
    if (!r.vis.overlayOn) fail.push(`${c.name}: #endOverlay not open`)
    if (r.vis.engineGrid !== 'none') fail.push(`${c.name}: engine grid still visible (${r.vis.engineGrid})`)
    if (r.vis.svelteGrid === 'none') fail.push(`${c.name}: Svelte grid hidden`)
    if (r.countUpMs === null || r.countUpMs > 1500 + 34) fail.push(`${c.name}: count-up took ${r.countUpMs} ms (canon ≤ 1500)`)
    const counting = r.early.some(([k, t]) => r.cells[k] && t !== r.cells[k].final)
    if (!r.reduced && c.set.kills > 100 && !counting) fail.push(`${c.name}: no count-up seen at 250 ms`)
    console.log(JSON.stringify({ case: c.name, engineBug: r.engineBug, engineThrew: r.threw, engineCells: c.raw ? r.engine : undefined, countUpMs: r.countUpMs, settledMs: Math.round(r.settledMs), counting, shown: Object.fromEntries(Object.entries(r.cells).map(([k, v]) => [k, v.shown])) }))
  }
  if (shot) await page.screenshot(shot)
  if (page.errors.length) fail.push('page errors: ' + page.errors.slice(0, 3).join(' | '))
} catch (e) { fail.push(String(e.message || e)) } finally { await page.close(); srv?.close() }
if (fail.length) { console.error('settlement seam: RED\n- ' + fail.join('\n- ')); process.exit(1) }
console.log('settlement seam: green — ' + CASES.length + ' seeded end states, Svelte grid = engine numbers, count-up ≤ 1.5 s')
process.exit(0)
