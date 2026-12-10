// Step c seam: the black-screen watchdog fallback chain (prototype P0 lesson). Runs in Node with fake
// renderers; the real Pixi v8 path is exercised in Chrome by `npm run gate:client` (?nhdebug probe).
import test from 'node:test'
import assert from 'node:assert/strict'
import { bootWorld, pixelMatches, PROBE_RGB } from '../src/world/renderer.ts'

const fake = (script) => {
  const destroyed = []
  return {
    destroyed,
    deps: {
      create: async kind => { const s = script[kind]; if (s === 'throw') throw new Error(kind + ' unsupported'); return { kind } },
      verify: async r => (script[r.kind] === 'blank' ? [0, 0, 0, 255] : [...PROBE_RGB, 255]),
      destroy: r => destroyed.push(r.kind),
      now: () => 0,
    },
  }
}

test('pixelMatches accepts the probe colour within tolerance and rejects black / short input', () => {
  assert.equal(pixelMatches([0x3e, 0xc9, 0x8f, 255]), true)
  assert.equal(pixelMatches([0x3e + 8, 0xc9 - 8, 0x8f, 255]), true)
  assert.equal(pixelMatches([0x3e + 9, 0xc9, 0x8f, 255]), false)
  assert.equal(pixelMatches([0, 0, 0, 255]), false)
  assert.equal(pixelMatches([]), false)
})

test('first healthy renderer wins and is not destroyed', async () => {
  const f = fake({ webgl: 'ok', canvas: 'ok' })
  const b = await bootWorld(['webgl', 'canvas'], f.deps)
  assert.equal(b.kind, 'webgl'); assert.deepEqual(f.destroyed, []); assert.equal(b.attempts.length, 1)
})

test('black frame on webgl → destroyed, falls back to canvas (watchdog)', async () => {
  const f = fake({ webgl: 'blank', canvas: 'ok' })
  const b = await bootWorld(['webgl', 'canvas'], f.deps)
  assert.equal(b.kind, 'canvas'); assert.deepEqual(f.destroyed, ['webgl'])
  assert.match(b.attempts[0].reason, /blank frame/)
})

test('init throw → next candidate; all failing → kind none, no renderer leaked', async () => {
  const f = fake({ webgl: 'throw', canvas: 'blank' })
  const b = await bootWorld(['webgl', 'canvas'], f.deps)
  assert.equal(b.kind, 'none'); assert.equal(b.renderer, null); assert.deepEqual(f.destroyed, ['canvas'])
  assert.match(b.attempts[0].reason, /init threw: webgl unsupported/)
})
