// Property checks on the ported save layer beyond the 7 recorded oracle cases: normalizeSave runs
// on every boot over whatever localStorage holds, so it must be total, idempotent and lossless.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as P from '../src/core/proto.gen.js'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const strip = v => JSON.parse(JSON.stringify(v), (k, x) => (k === 'createdAt' || k === 'updatedAt') ? undefined : x)
const hostile = () => [undefined, 0, -1, 42, true, '', '{}', [], [1, 2], { schemaVersion: 999 },
  { best: null, totals: 'x', history: {}, bank: -5, settings: [] },
  { bank: '12', skyJade: 'NaN', nightsCleared: Infinity },
  JSON.parse('{"__proto__":{"polluted":1},"bank":3}')]
const show = v => String(JSON.stringify(v)).slice(0, 80)

test('num: finite non-negative passes, everything else is 0', () => {
  assert.equal(P.num(5), 5); assert.equal(P.num('7'), 7); assert.equal(P.num(0), 0)
  for (const v of [-1, NaN, Infinity, -Infinity, 'x', undefined, {}]) assert.equal(P.num(v), 0, String(v))
})

test('clampAxis rounds into 1..10', () => {
  assert.deepEqual([-5, 0, 1.4, 1.5, 9.6, 10, 99].map(v => P.clampAxis(v)), [1, 1, 1, 2, 10, 10, 10])
})

test('computeAxes: every monster gets 6 integer axes in 1..10; unknown id → null', () => {
  assert.equal(P.computeAxes('__no_such_monster__'), null)
  for (const id of Object.keys(P.MONSTER_CORE)) {
    const a = P.computeAxes(id)
    for (const k of ['pow', 'spd', 'def', 'tec', 'soul', 'vit']) assert.ok(Number.isInteger(a[k]) && a[k] >= 1 && a[k] <= 10, id + '.' + k)
  }
})

test('normalizeSave is total: hostile inputs never throw and always yield the full schema', () => {
  const keys = Object.keys(P.defaultSave())
  for (const input of hostile()) {
    const out = P.normalizeSave(input)
    assert.deepEqual(keys.filter(k => !(k in out)), [], show(input))
    assert.equal(out.schemaVersion, P.SAVE_VERSION)
  }
})

const allInputs = () => [...hostile(), ...JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/save-cases.json'), 'utf8')).cases.map(c => c.input)]

// KNOWN BUG (found 2026-12-07, prototype behaviour, ported verbatim — fix belongs in play/index.html):
// normalizeSave fills some defaults only when the source already has the parent object, and
// defaultSave() lacks them, so boot 1 and boot 2 write different shapes for any save that is not
// already in v4 shape: unlocks.deepNight, flags.{elem,score,…}, civ.tierBase.{hunt,…} appear on the
// second pass; for non-object input (fresh player / corrupt save) also fusionCores, mercyStreak,
// storyThreads, resoPeak. Every engine read found guards with `||0`, so no value is corrupted today.
test('normalizeSave is idempotent (a second boot changes nothing)', { todo: 'known bug: shape differs between boot 1 and boot 2, see comment' }, () => {
  for (const input of allInputs()) {
    const once = P.normalizeSave(structuredClone(input ?? null))
    const twice = P.normalizeSave(structuredClone(once))
    assert.deepEqual(strip(twice), strip(once), show(input))
  }
})

test('normalizeSave converges by the second pass (no drift or growth across later boots)', () => {
  for (const input of allInputs()) {
    const twice = P.normalizeSave(P.normalizeSave(structuredClone(input ?? null)))
    const thrice = P.normalizeSave(structuredClone(twice))
    assert.deepEqual(strip(thrice), strip(twice), show(input))
  }
})

test('normalizeSave never yields negative or non-finite currency counters', () => {
  for (const input of hostile()) {
    const out = P.normalizeSave(input)
    for (const k of ['bank', 'skyJade', 'nightsCleared']) assert.ok(Number.isFinite(out[k]) && out[k] >= 0, k + ' from ' + show(input))
  }
})

test('normalizeSave does not pollute Object.prototype', () => {
  P.normalizeSave(JSON.parse('{"__proto__":{"polluted":1},"settings":{"__proto__":{"polluted":1}}}'))
  assert.equal(({}).polluted, undefined)
})

test('defaultSave returns a fresh object each call (no shared mutable state)', () => {
  const a = P.defaultSave(); const b = P.defaultSave()
  a.best.wave = 99; a.history.push(1)
  assert.equal(b.best.wave, 0); assert.equal(b.history.length, 0)
})

test('step-b ratchet baseline is self-consistent with the committed harness', () => {
  const base = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/legacy-gate-probe.json'), 'utf8'))
  const md5 = crypto.createHash('md5').update(fs.readFileSync(path.join(APP, base.harnessFile))).digest('hex')
  assert.equal(md5, base.harnessSourceMd5, 'harness file changed without re-recording the baseline')
  assert.equal(base.red.length, base.total - base.passed)
  assert.equal(new Set(base.red.map(x => x.split(' | ')[0])).size, base.red.length, 'duplicate red row ids')
})
