// MVP step a gate — data layer + save schema, ported verbatim from the prototype.
// Oracle = fixtures captured from the prototype running in headless Chrome (tools/extract-proto.mjs).
// Every test here fails if the port and the prototype disagree by one byte.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { canonSerialize, fnv } from '../src/core/canon.js'
import * as P from '../src/core/proto.gen.js'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const fx = f => JSON.parse(fs.readFileSync(path.join(APP, 'fixtures', f), 'utf8'))
const snap = fx('proto-snapshot.json')
const saves = fx('save-cases.json')

test('fixtures were captured from the prototype bytes currently in play/index.html (drift gate)', () => {
  const md5 = crypto.createHash('md5').update(fs.readFileSync(path.join(APP, '../play/index.html'))).digest('hex')
  assert.equal(snap.md5, md5, 'prototype changed since the last extract — run `npm run extract` and review the diff')
  assert.equal(saves.md5, md5)
})

test('every canon data table hashes identically to the prototype in Chrome (零改數值)', () => {
  const names = Object.keys(snap.hashes)
  assert.ok(names.length > 1000, 'expected the full table set, got ' + names.length)
  const diverged = names.filter(n => fnv(canonSerialize(P[n])) !== snap.hashes[n])
  assert.deepEqual(diverged, [], 'divergence list')
})

test('core tables are present and non-trivial', () => {
  for (const n of ['MONSTER_CORE', 'ENEMIES', 'WEAPONS']) assert.ok(Object.keys(P[n]).length > 100, n)
  // derive passes ran (WMETA → class/element; core → axes): the runtime values, not the raw rows
  const w = Object.values(P.WEAPONS)[0]; assert.ok(w.cls && w.element && w.targeting)
  const m = Object.values(P.MONSTER_CORE)[0]; assert.ok(m.axes && typeof m.axes.pow === 'number')
})

for (const c of saves.cases) {
  test('normalizeSave matches the prototype: ' + c.id, () => {
    const out = P.normalizeSave(JSON.parse(JSON.stringify(c.input)))
    // createdAt/updatedAt are Date.now() stamps taken at normalize time — only their presence/type is law
    const mask = v => JSON.parse(JSON.stringify(v), (k, x) => (k === 'createdAt' || k === 'updatedAt') && typeof x === 'number' ? '<ts>' : x)
    assert.deepEqual(mask(out), mask(c.output))
  })
}

test('save migration is lossless for every field the engine writes (玩家記錄神聖)', () => {
  const c = saves.cases.find(x => x.id === 'written-fields-sentinel')
  const dropped = saves.written.filter(k => !(k in c.output))
  assert.deepEqual(dropped, [])
  assert.ok(saves.written.length > 100)
})

test('coreAudit reports zero divergence on the ported tables', () => {
  const r = P.coreAudit()
  assert.ok(Array.isArray(r), 'coreAudit returns a list of findings')
  // "sprite 未 bake" rows audit the render layer (sprites bake on a canvas at boot) — that seam is the
  // Pixi world layer (MVP step c), not data. Every other finding is a data divergence and fails here.
  const sprite = r.filter(x => /sprite 未 bake/.test(x))
  const data = r.filter(x => !/sprite 未 bake/.test(x))
  assert.deepEqual(data, [])
  assert.ok(sprite.length === r.length)
})
