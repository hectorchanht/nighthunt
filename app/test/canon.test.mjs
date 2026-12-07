// canon.js is the oracle of the step-a gate: every "零改數值" check compares fnv(canonSerialize(x)).
// If the serializer ever stops telling two values apart, the gate goes green on a real divergence,
// silently. These tests pin the distinctions the gate relies on.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canonSerialize as S, fnv } from '../src/core/canon.js'

test('fnv matches the published FNV-1a 32-bit vectors and appends the length', () => {
  assert.equal(fnv(''), '811c9dc5:0')
  assert.equal(fnv('a'), 'e40c292c:1')
  assert.equal(fnv('foobar'), 'bf9cf968:6')
  assert.match(fnv('x'.repeat(1000)), /^[0-9a-f]{8}:1000$/)
})

test('canonSerialize separates values JSON.stringify collapses', () => {
  const distinct = [0, -0, NaN, Infinity, -Infinity, null, undefined, '0', 'null', false, 1n]
  const out = distinct.map(v => S(v))
  assert.equal(new Set(out).size, distinct.length, out.join(' '))
  assert.notEqual(S({ a: undefined }), S({}))
  assert.notEqual(S([undefined]), S([null]))
  assert.notEqual(S([]), S({}))
})

test('canonSerialize is key-order sensitive (insertion order is part of the canon)', () => {
  assert.notEqual(S({ a: 1, b: 2 }), S({ b: 2, a: 1 }))
})

test('canonSerialize covers Map, Set, RegExp, functions, instances, host objects', () => {
  assert.notEqual(S(new Map([[1, 2]])), S(new Map([[1, 3]])))
  assert.notEqual(S(new Set([1])), S([1]))
  assert.notEqual(S(/a/g), S(/a/i))
  // functions serialize as their source: a changed body must change the hash
  assert.notEqual(S(function f () { return 1 }), S(function f () { return 2 }))
  class Foo {}
  assert.equal(S(new Foo()), '"∅inst:Foo"')
  assert.equal(S({ nodeType: 1 }), '"∅host"')
  assert.equal(S(Object.create(null)), '{}')
})

test('canonSerialize terminates on cycles and keeps shared (non-cyclic) refs', () => {
  const a = { x: 1 }; a.self = a
  assert.equal(S(a), '{"x":1,"self":"∅cycle"}')
  const shared = { v: 1 }
  assert.equal(S([shared, shared]), '[{"v":1},{"v":1}]')
})

test('canonSerialize is self-contained (it is injected into the page via toString)', () => {
  // eslint-disable-next-line no-new-func
  const clone = new Function('return (' + S.toString() + ')')()
  const v = { a: [1, -0, NaN, 'x'], m: new Map([['k', undefined]]) }
  assert.equal(clone(v), S(v))
})
