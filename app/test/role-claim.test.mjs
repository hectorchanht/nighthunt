// A31 identity uniqueness gate — spec tests (pure; the Chrome seam runs the same spec on shipped bytes).
import test from 'node:test'
import assert from 'node:assert/strict'
import { roleClaimAudit, formatConflict, compareToBaseline, briefClaimCheck, parseBriefClaims } from '../src/core/role-claim.js'
import { nightHuntKindOf, collectNightHuntClaims, applyRoleClaimFixture } from '../src/core/role-claim.nighthunt.js'
import fs from 'node:fs'

const kindOf = nightHuntKindOf
const ids = ['a', 'b', 'gate', 'god']
const clean = [
  { id: 'a', role: 'roster', where: 'core.a.role' },
  { id: 'b', role: 'boss_lair', where: 'core.b.role' },
  { id: 'b', role: 'boss_lair', where: 'LAIRS.x.boss' },
  { id: 'gate', role: 'npc', where: 'core.gate.role' },
  { id: 'gate', role: 'npc', where: 'LAIRS.x.keeper' },
  { id: 'god', role: 'npc', where: 'core.god.role' },
  { id: 'god', role: 'npc_god', where: 'core.god.roles[0]' },
]

test('one ID, one kind: refinements (npc / npc_god) are not conflicts', () => {
  const r = roleClaimAudit({ ids, claims: clean, kindOf })
  assert.deepEqual(r.conflicts, [])
  assert.equal(r.claimed, 4)
})

test('dual-role drill: a gatekeeper that is also an elite FAILS and names ID + both roles', () => {
  const r = roleClaimAudit({ ids, claims: [...clean, { id: 'gate', role: 'elite', where: 'core.gate.roles[0]' }], kindOf })
  assert.equal(r.conflicts.length, 1)
  const line = formatConflict(r.conflicts[0])
  assert.match(line, /^gate — /)
  assert.match(line, /elite \[elite @ core\.gate\.roles\[0\]\]/)
  assert.match(line, /npc \[npc @ LAIRS\.x\.keeper; npc @ core\.gate\.role\]/)
})

test('unknown role is its own kind (typo never merges silently)', () => {
  const r = roleClaimAudit({ ids, claims: [...clean, { id: 'a', role: 'rosterr', where: 'typo' }], kindOf })
  assert.equal(r.conflicts.length, 1)
})

test('claims on IDs missing from the core are reported as dangling, not dropped', () => {
  const r = roleClaimAudit({ ids, claims: [...clean, { id: 'ghost', role: 'npc', where: 'LAIRS.y.keeper' }], kindOf })
  assert.deepEqual(r.dangling, ['ghost: npc @ LAIRS.y.keeper'])
})

test('malformed claim throws', () => {
  assert.throws(() => roleClaimAudit({ ids, claims: [{ id: 'a' }], kindOf }), /malformed claim/)
})

test('baseline ratchet: new / changed / healed all fail; known stays a finding', () => {
  const dual = [...clean, { id: 'gate', role: 'elite', where: 'w1' }]
  const rep = roleClaimAudit({ ids, claims: dual, kindOf })
  const base = { conflicts: rep.conflicts, dangling: [] }
  const same = compareToBaseline(rep, base)
  assert.equal(same.ok, true); assert.equal(same.known.length, 1)
  assert.match(compareToBaseline(rep, { conflicts: [] }).fail[0], /^NEW role conflict: gate/)
  const changed = roleClaimAudit({ ids, claims: [...dual, { id: 'gate', role: 'boss_lair', where: 'w2' }], kindOf })
  assert.match(compareToBaseline(changed, base).fail[0], /^CHANGED role conflict: gate/)
  const healed = roleClaimAudit({ ids, claims: clean, kindOf })
  assert.match(compareToBaseline(healed, base).fail[0], /^HEALED/)
})

test('brief stage blocks a new claim that collides with an existing role, before any build', () => {
  const r = briefClaimCheck({ ids, claims: clean, kindOf, proposals: [{ id: 'gate', role: 'elite' }, { id: 'newbie', role: 'roster' }] })
  assert.equal(r.ok, false)
  assert.match(r.block[0], /^gate — brief claims elite \(elite\) but it already is npc \(npc\)/)
  assert.deepEqual(r.fresh, ['newbie'])
  const dup = briefClaimCheck({ ids, claims: clean, kindOf, proposals: [{ id: 'n1', role: 'npc' }, { id: 'n1', role: 'elite' }] })
  assert.match(dup.block[0], /brief claims it twice/)
  assert.equal(briefClaimCheck({ ids, claims: clean, kindOf, proposals: [{ id: 'god', role: 'npc_god' }] }).ok, true)
})

test('brief parser reads the role-claims block; the shipped template parses', () => {
  assert.deepEqual(parseBriefClaims('x\n```role-claims\nfoo: npc  # keeper\n\nbar: elite\n```\n'), [{ id: 'foo', role: 'npc' }, { id: 'bar', role: 'elite' }])
  assert.equal(parseBriefClaims('no block'), null)
  const tpl = fs.readFileSync(new URL('../docs/content-brief-template.md', import.meta.url), 'utf8')
  const p = parseBriefClaims(tpl)
  assert.ok(p && p.length >= 1 && p.every(x => x.id && x.role), 'template role-claims block must parse')
})

test('adapter collector + fixture run self-contained against engine-shaped globals', () => {
  globalThis.MONSTER_CORE = { gate: { role: 'npc' }, god: { role: 'npc', roles: ['npc_god'] }, b: { role: 'boss_lair' } }
  globalThis.LAIRS = [{ id: 'x', boss: 'b', keeper: 'gate' }]
  try {
    // the seam injects these via toString — prove they need nothing from module scope
    const collect = new Function('return (' + collectNightHuntClaims.toString() + ')()')
    const apply = new Function('fx', 'return (' + applyRoleClaimFixture.toString() + ')(fx)')
    apply(JSON.parse(fs.readFileSync(new URL('../fixtures/role-claim-drill.json', import.meta.url), 'utf8')))
    const { ids: got, claims } = collect()
    const r = roleClaimAudit({ ids: got, claims, kindOf })
    assert.equal(r.conflicts.length, 1)
    assert.match(formatConflict(r.conflicts[0]), /^drill_dual_a31 — elite \[.*\] ≠ npc \[npc @ LAIRS\.drill_a31_lair\.keeper\]/)
  } finally { delete globalThis.MONSTER_CORE; delete globalThis.LAIRS }
})
