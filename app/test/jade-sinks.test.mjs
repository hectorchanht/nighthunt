// Jade late-sink seam (economy grill, agent-board docs/nighthunt-death-legacy-brief.md, 2026-12-13).
// The brief settles "jade has no sink once META_DEFS is maxed" with facts read from ../play/index.html:
// the capped first tier (META_DEFS + UNLOCK_DEFS) costs 3,925 jade, and the late sink is 強化 (enhAttempt,
// +10 ceiling per weapon, across every WEAPONS entry) plus the recurring 封存 / 合靈 / continue sinks, all live.
// If a prototype wave removes a late sink or re-prices the capped tier, this goes red, so the brief's
// balance line is re-checked instead of silently going stale.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const ENGINE = fs.readFileSync(new URL('../../play/index.html', import.meta.url), 'utf8')

function arrayLiteral(name) {
  const m = ENGINE.match(new RegExp('const ' + name + '\\s*=\\s*(\\[[\\s\\S]*?\\n\\]);'))
  assert.ok(m, name + ' not found in play/index.html')
  return vm.runInNewContext('(' + m[1] + ')')
}

test('capped first tier still costs what the brief says (3,925 jade)', () => {
  const meta = arrayLiteral('META_DEFS')
  let metaTotal = 0
  for (const d of meta) for (let l = 0; l < d.max; l++) metaTotal += d.cost(l)
  const unlocks = arrayLiteral('UNLOCK_DEFS')
  const unlockTotal = unlocks.reduce((s, d) => s + d.cost * (d.stack ? d.max : 1), 0)
  assert.equal(metaTotal, 3215, 'META_DEFS total changed: update the Economy grill row in the brief')
  assert.equal(unlockTotal, 710, 'UNLOCK_DEFS total changed: update the Economy grill row in the brief')
})

test('late sink 強化 is live: per-weapon +10 ceiling, rising cost, spends SAVE.bank', () => {
  const src = ENGINE.match(/function enhAttempt\(k\)\{[\s\S]*?\n\}/)
  assert.ok(src, 'enhAttempt gone: the brief names it as the uncapped late sink')
  assert.match(src[0], /cost=30\+lv\*25/, 'enhAttempt cost formula changed: re-run the brief balance line')
  assert.match(src[0], /lv>=10/, 'enhAttempt ceiling changed')
  assert.match(src[0], /SAVE\.bank-=cost/, 'enhAttempt no longer spends bank jade')
  const table = vm.runInNewContext('(' + ENGINE.match(/const ENH_TABLE=(\[[^;]*\]);/)[1] + ')')
  assert.equal(table.length, 10)
  const weapons = ENGINE.slice(ENGINE.indexOf('const WEAPONS'), ENGINE.indexOf('const WEAPONS') + 400000)
  const count = (weapons.match(/^\s{2}[a-z_0-9]+\s*:\s*\{/gm) || []).length
  assert.ok(count >= 100, 'WEAPONS breadth ' + count + ' too small for 強化 to stay an uncapped sink')
})

test('recurring per-run sinks are live (封存, 合靈, continue)', () => {
  for (const fn of ['function sealCostFor(', 'function fusionFee(', 'function recallFee(', 'function continueCost('])
    assert.ok(ENGINE.includes(fn), fn + ' gone: the brief names it as a recurring jade sink')
  assert.match(ENGINE, /function continueCost\(\)\{ return 40\+\(SAVE\.continueUses\|\|0\)\*30; \}/)
})

test('強化 lives on the same camp screen as META_DEFS (no second shop)', () => {
  const render = ENGINE.indexOf('$("metaRows").innerHTML=META_DEFS')
  const panel = ENGINE.indexOf('wp.id="weaponPermPanel"')
  assert.ok(render > 0 && panel > 0, 'camp META rows or weaponPermPanel moved')
})
