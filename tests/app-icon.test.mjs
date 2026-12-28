// conv-686/687: the maskable icon is cut into a circle by the launcher. The stone must run to the icon's edge (it once
// stopped at 81% and showed a square on black) and the ring must stay inside the safe zone, a circle of 40% radius.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decode, maskable } from '../tools/app-icon.mjs'

const icon = name => decode(readFileSync(new URL(`../${name}`, import.meta.url)))
const { w, h, px } = icon('icon-512-maskable.png')
const luma = (x, y) => { const o = (y * w + x) * 3; return 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2] }
// average light of the square ring of pixels that lies from..to px in from the edge
const band = (from, to) => {
  let sum = 0, n = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.min(x, y, w - 1 - x, h - 1 - y)
    if (d >= from && d < to) { sum += luma(x, y); n++ }
  }
  return sum / n
}

test('the stone runs to the edge: no black frame', () => {
  assert.deepEqual([w, h], [512, 512])
  const edge = band(0, 24), inside = band(56, 80)
  assert.ok(edge > inside * 0.6, `edge light ${edge.toFixed(1)}, stone further in ${inside.toFixed(1)}`)
})

test('a circle crop never touches the ring', () => {
  let reach = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (luma(x, y) > 60) reach = Math.max(reach, Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2) / w)
  assert.ok(reach > 0.25 && reach <= 0.4, `the mark reaches ${reach.toFixed(3)}, limit 0.4`)
})

test('the file is what tools/app-icon.mjs builds from icon-512.png', () => {
  assert.ok(maskable(icon('icon-512.png')).px.equals(px), 'run: node tools/app-icon.mjs')
})
