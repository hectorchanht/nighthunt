// Slice 2 seam (Node half): the settlement model reads every number from the engine view, prints it
// the way the engine prints it, counts up within the canon 1.5 s and lands exactly on the engine value;
// the showEnd hook runs the engine's own showEnd first and never breaks it. The Chrome half
// (tools/settlement-seam.mjs, in `npm run gate:client`) compares the rendered grid with the real engine.
import test from 'node:test'
import assert from 'node:assert/strict'
import { STATS, snapshot, countText, TOTAL_MS, COUNT_MS, STAGGER_MS, easeOutExpo } from '../src/settlement/model.ts'
import { hookShowEnd } from '../src/settlement/bridge.ts'

// the engine's own fmtTime (play/index.html), not a re-implementation used by the code under test
const fmtTime = s => { const m = Math.floor(s / 60), ss = Math.floor(s % 60); return m + ':' + (ss < 10 ? '0' : '') + ss }
const view = (G, tide = 37) => ({ G, fmtTime, tideAvg: () => tide, iconSvg: (n, sz) => `<svg data-i="${n}" width="${sz}"></svg>`, NUM_COL: { wave: '#7fd4c0', dmg: '#ff9a5c', level: '#ffe9a0', jade: '#46e0a0', time: '#c9b8f0', flame: '#e0684a', range: '#9adbe8', speed: '#cfe8dd' } })
const G = { wave: 12, kills: 4321, player: { level: 17 }, totalJade: 987, time: 754.6, bestCombo: 58, hordeKills: 9, won: true }

test('snapshot reads every number from the engine and prints it the way showEnd does', () => {
  const s = snapshot(view(G))
  const by = Object.fromEntries(s.stats.map(x => [x.key, x]))
  assert.equal(s.won, true)
  assert.deepEqual(s.stats.map(x => x.engineId), ['stWave', 'stKills', 'stLevel', 'stJade', 'stTime', 'stCombo', 'stTide', 'stHordeKO'])
  assert.equal(by.wave.text, '第 12 波'); assert.equal(by.wave.value, 12)
  assert.equal(by.kills.text, '4321'); assert.equal(by.level.text, 'Lv.17'); assert.equal(by.jade.text, '987')
  assert.equal(by.time.text, '12:34'); assert.equal(by.time.value, 754.6)
  assert.equal(by.combo.text, '×58'); assert.equal(by.tide.text, '37 分'); assert.equal(by.hordeKO.text, '9')
  assert.equal(snapshot(view({ ...G, hordeKills: undefined }, null)).stats.find(x => x.key === 'hordeKO').text, '0')
  assert.equal(snapshot(view(G, null)).stats.find(x => x.key === 'tide').text, '—')
  // icon + colour come from the engine's own tables
  assert.match(by.kills.iconHtml, /data-i="skull"/); assert.equal(by.kills.colour, '#ff9a5c')
})

test('a changed engine value changes the screen (numbers are read, not cached)', () => {
  const g = { ...G, player: { level: 17 } }
  const a = snapshot(view(g)); g.kills = 5; g.player.level = 2
  const b = snapshot(view(g))
  assert.equal(a.stats[1].text, '4321'); assert.equal(b.stats[1].text, '5'); assert.equal(b.stats[2].text, 'Lv.2')
})

test('count-up finishes within the canon 1.5 s and lands exactly on the engine text', () => {
  assert.ok(TOTAL_MS <= 1500, 'TOTAL_MS ' + TOTAL_MS)
  assert.equal(TOTAL_MS, COUNT_MS + STAGGER_MS * (STATS.length - 1))
  const s = snapshot(view(G))
  s.stats.forEach((x, i) => assert.equal(countText(x, i, TOTAL_MS, { fmtTime }), x.text, x.key))
  // mid-count is below the final value and monotonic, never overshoots
  const kills = s.stats[1]; let prev = -1
  for (let t = 0; t <= TOTAL_MS; t += 25) { const v = Number(countText(kills, 1, t, { fmtTime })); assert.ok(v >= prev && v <= 4321, t + 'ms → ' + v); prev = v }
  assert.ok(Number(countText(kills, 1, 200, { fmtTime })) < 4321)
  assert.equal(countText(s.stats[0], 0, 0, { fmtTime }), '第 0 波')
  assert.equal(easeOutExpo(1), 1); assert.equal(easeOutExpo(0), 0)
})

test('hook runs the engine showEnd first, then the shell; a shell failure never breaks the engine', () => {
  assert.match(hookShowEnd(() => {}, () => {}, { showEnd () {} }), /engine globals missing — G, fmtTime, tideAvg, iconSvg, NUM_COL/)
  const v = view(null); Object.assign(globalThis, { G: null, fmtTime, tideAvg: v.tideAvg, iconSvg: v.iconSvg, NUM_COL: v.NUM_COL })
  const calls = []
  const w = { showEnd: function () { calls.push('engine'); return 'r' } }
  assert.equal(hookShowEnd(() => calls.push('shell'), () => calls.push('fail'), w), null)
  assert.equal(w.showEnd(), 'r'); assert.deepEqual(calls, ['engine', 'shell'])
  assert.equal(hookShowEnd(() => calls.push('twice'), () => {}, w), null, 'idempotent: no double wrap')
  w.showEnd(); assert.deepEqual(calls.slice(2), ['engine', 'shell'])
  const w2 = { showEnd: () => 'e' }; let failed = null
  hookShowEnd(() => { throw new Error('boom') }, e => { failed = e.message }, w2)
  assert.equal(w2.showEnd(), 'e'); assert.equal(failed, 'boom')
  assert.equal(hookShowEnd(() => {}, () => {}, {}), 'engine showEnd not found')
  const w3 = { showEnd: () => { throw new Error('engine bug') } }; let shown = 0
  hookShowEnd(() => { shown++ }, () => {}, w3)
  assert.throws(() => w3.showEnd(), /engine bug/, 'engine error is not swallowed')
  assert.equal(shown, 1, 'the run numbers still render when the engine throws part-way')
})
