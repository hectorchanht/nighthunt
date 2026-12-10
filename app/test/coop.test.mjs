// Co-op client seam (Node half): the client sends intents only — never a number the server computes —
// reads room links safely, turns the engine's own weapon fire into a hit on the room's shared beasts,
// and the fireWeapon hook never changes or breaks the engine's fire. The Chrome half
// (tools/coop-seam.mjs, in `npm run gate:client`) audits every frame a real page sent to a real room.
import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeIntent, auditFrame, readRoomParams, allowedBase, wsUrl, roomIdOf, chooseHit } from '../src/coop/protocol.ts'
import { hookFireWeapon } from '../src/coop/bridge.ts'

const TOKEN = Buffer.from(JSON.stringify({ v: 1, room: 'abc123room', size: 3, stage: 'wave', seed: 1, exp: 9e12 })).toString('base64url') + '.c2lnbmF0dXJlc2lnbmF0dXJl'

test('encodeIntent rebuilds frames from the allow-list: injected numbers never leave the client', () => {
  const evil = { t: 'hit', enemy: 4, weapon: 'sword', dmg: 9999, damage: 1e6, hp: 0, jade: 500, cost: 0 }
  const frame = JSON.parse(encodeIntent(evil))
  assert.deepEqual(frame, { t: 'hit', enemy: 4, weapon: 'sword' })
  assert.deepEqual(JSON.parse(encodeIntent({ t: 'pick', option: 1, cost: 0, pool: 999 })), { t: 'pick', option: 1 })
  assert.deepEqual(JSON.parse(encodeIntent({ t: 'pick', option: null })), { t: 'pick', option: null })
  assert.deepEqual(JSON.parse(encodeIntent({ t: 'ready', fragments: 99 })), { t: 'ready' })
  assert.deepEqual(JSON.parse(encodeIntent({ t: 'signal', code: 'go', text: 'free chat' })), { t: 'signal', code: 'go' })
})

test('encodeIntent refuses malformed intents instead of sending them', () => {
  assert.throws(() => encodeIntent({ t: 'hit', enemy: 1.5, weapon: 'sword' }))
  assert.throws(() => encodeIntent({ t: 'hit', enemy: -1, weapon: 'sword' }))
  assert.throws(() => encodeIntent({ t: 'hit', enemy: 1, weapon: 9999 }))
  assert.throws(() => encodeIntent({ t: 'pick', option: 2.5 }))
  assert.throws(() => encodeIntent({ t: 'signal', code: '<b>hi</b>' }))
  assert.throws(() => encodeIntent({ t: 'damage', amount: 9999 }))
})

test('auditFrame flags anything that is not a pure intent', () => {
  assert.deepEqual(auditFrame('{"t":"hit","enemy":3,"weapon":"bow"}'), [])
  assert.deepEqual(auditFrame('{"t":"ready"}'), [])
  assert.match(auditFrame('{"t":"hit","enemy":3,"weapon":"bow","dmg":9999}').join(), /extra field dmg/)
  assert.match(auditFrame('{"t":"pick","option":0,"cost":0}').join(), /extra field cost/)
  assert.match(auditFrame('{"t":"hit","enemy":"3","weapon":"bow"}').join(), /enemy not an id/)
  assert.match(auditFrame('{"t":"score","n":1}').join(), /unknown intent/)
  assert.match(auditFrame('nope').join(), /not json/)
})

test('room links: solo without ?room, server origin allow-listed, tampered shapes refused', () => {
  assert.equal(readRoomParams(''), null)
  assert.equal(readRoomParams('?nhdebug=1'), null)
  const ok = readRoomParams(`?room=${TOKEN}&coop=${encodeURIComponent('https://nighthunt-coop-preview.dawn.workers.dev/x')}&name=阿玉`)
  assert.equal(ok.ok, true); assert.equal(ok.room.base, 'https://nighthunt-coop-preview.dawn.workers.dev'); assert.equal(ok.room.name, '阿玉')
  assert.deepEqual(readRoomParams(`?room=${TOKEN}`), { ok: false, code: 'no_coop_server' })
  assert.equal(readRoomParams(`?room=${TOKEN}`, 'http://127.0.0.1:8799').ok, true)
  assert.deepEqual(readRoomParams(`?room=${TOKEN}&coop=https://evil.example.com`), { ok: false, code: 'coop_server_not_allowed' })
  assert.deepEqual(readRoomParams('?room=short&coop=http://127.0.0.1:1'), { ok: false, code: 'bad_room_link' })
  assert.equal(allowedBase('http://nighthunt-coop.dawn.workers.dev'), null) // plain http only for localhost
  assert.equal(allowedBase('https://coop.dawnstudio.app'), 'https://coop.dawnstudio.app')
  assert.equal(allowedBase('https://dawnstudio.app.evil.com'), null)
  assert.equal(allowedBase('https://other-worker.dawn.workers.dev'), null)
})

test('wsUrl / roomIdOf', () => {
  const u = new URL(wsUrl({ token: TOKEN, base: 'https://nighthunt-coop-preview.dawn.workers.dev', name: '' }, '阿玉', 'seat-key-1'))
  assert.equal(u.protocol, 'wss:'); assert.equal(u.pathname, '/api/coop/ws')
  assert.equal(u.searchParams.get('room'), TOKEN); assert.equal(u.searchParams.get('name'), '阿玉'); assert.equal(u.searchParams.get('seat'), 'seat-key-1')
  assert.equal(new URL(wsUrl({ token: TOKEN, base: 'http://127.0.0.1:8799', name: '' }, 'a', null)).protocol, 'ws:')
  assert.equal(roomIdOf(TOKEN), 'abc123room')
})

const state = (over = {}) => ({
  room: 'r', size: 3, stage: 'wave', phase: 'wave', wave: 0, wavesTotal: 4, pool: 0, deadline: null, version: 1,
  enemies: [{ id: 7, kind: 'qiongqi', hp: 50, maxHp: 90, boss: false }, { id: 8, kind: 'bifang', hp: 20, maxHp: 90, boss: false }, { id: 9, kind: 'luwu', hp: 0, maxHp: 900, boss: true }],
  seats: [{ idx: 0, name: 'a', connected: true, ai: false, ready: true, weapons: [{ id: 'sword', tier: 1 }, { id: 'bow', tier: 1 }], kills: 0, damage: 0, fragments: 0 }],
  draft: null, summary: null, ...over,
})

test('chooseHit: engine fire → one hit intent on a live shared beast, room weapon, local cooldown respected', () => {
  const cd = { sword: 1000, bow: 800 }
  assert.deepEqual(chooseHit(state(), 0, 'bow', 0, {}, cd, null), { t: 'hit', enemy: 8, weapon: 'bow' }) // lowest hp, fired weapon owned
  assert.deepEqual(chooseHit(state(), 0, 'jadeshot', 0, {}, cd, null), { t: 'hit', enemy: 8, weapon: 'sword' }) // engine weapon not in room build → first ready
  assert.deepEqual(chooseHit(state(), 0, 'bow', 0, {}, cd, 7), { t: 'hit', enemy: 7, weapon: 'bow' }) // focus wins
  assert.deepEqual(chooseHit(state(), 0, 'bow', 0, {}, cd, 9), { t: 'hit', enemy: 8, weapon: 'bow' }) // dead focus ignored
  assert.deepEqual(chooseHit(state(), 0, 'bow', 500, { bow: 0 }, cd, null), { t: 'hit', enemy: 8, weapon: 'sword' }) // bow cooling
  assert.equal(chooseHit(state(), 0, 'bow', 500, { bow: 0, sword: 0 }, cd, null), null) // all cooling
  assert.equal(chooseHit(state({ phase: 'draft' }), 0, 'bow', 0, {}, cd, null), null)
  assert.equal(chooseHit(state(), -1, 'bow', 0, {}, cd, null), null)
  assert.equal(chooseHit(null, 0, 'bow', 0, {}, cd, null), null)
  assert.equal(chooseHit(state({ enemies: [] }), 0, 'bow', 0, {}, cd, null), null)
})

test('hookFireWeapon runs the engine fire first, returns its result, relays only real fire, never breaks it', () => {
  const calls = []
  const w = { fireWeapon (weapon) { calls.push(weapon.key); return weapon.key !== 'miss' } }
  const heard = []
  assert.equal(hookFireWeapon(k => heard.push(k), () => {}, w), null)
  assert.equal(w.fireWeapon({ key: 'sword' }), true)
  assert.equal(w.fireWeapon({ key: 'miss' }), false)
  assert.deepEqual(calls, ['sword', 'miss']); assert.deepEqual(heard, ['sword'])
  assert.equal(hookFireWeapon(() => heard.push('twice'), () => {}, w), null) // idempotent: no double wrap
  w.fireWeapon({ key: 'bow' }); assert.deepEqual(heard, ['sword', 'bow'])

  const fails = []
  const w2 = { fireWeapon: () => true }
  hookFireWeapon(() => { throw new Error('shell boom') }, e => fails.push(e.message), w2)
  assert.equal(w2.fireWeapon({ key: 'x' }), true); assert.deepEqual(fails, ['shell boom'])

  assert.equal(hookFireWeapon(() => {}, () => {}, {}), 'engine fireWeapon not found')
})
