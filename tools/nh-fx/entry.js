// Night Hunt lair alarm effects: pixelfx (MIT, patch-gg/pixelfx@5294518) drawn on the engine's own 2D
// canvas, in world coordinates. Built to play/nh-fx.js by build.mjs — edit here, never the built file.
//   alarm → ui/exclamation over the sleeping guardian ・ wake → impacts/ground-slam under it
// Colours come from the JadeFall material ramps (same table as svelte-mvp app/src/fx/catalog.ts):
// blood jade for the alarm, bronze earth for the wake. Recolour by option only, vendored code is verbatim.
import { createFx, createFrame, clearFrame, composite } from './vendor/pixelfx/src/core/fx.js'
import * as exclamation from './vendor/pixelfx/src/fx/ui/exclamation.js'
import * as groundSlam from './vendor/pixelfx/src/fx/impacts/ground-slam.js'

const BLOOD = ['#2a0806', '#733020', '#b3523a', '#e0684a', '#e29a88', '#e9c3b2', '#ffe6dc']
const EARTH = ['#2c1a0c', '#714f32', '#ad8453', '#d8a86a', '#e8c598', '#f4ddbc', '#fff1dc']
const FX = { alarm: { mod: exclamation, palette: BLOOD, scale: 1 }, wake: { mod: groundSlam, palette: EARTH, scale: 1, opts: { stone: '#6b4a2c', reach: 60 } } }

const live = []
const stats = { alarm: 0, wake: 0, drawn: 0, errors: 0 }
function spawn (kind, x, y) {
  const d = FX[kind]; if (!d) return false
  try {
    const m = d.mod.meta, [w, h] = m.size, [ox, oy] = m.origin ?? [w / 2, h / 2]
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d')
    if (live.length >= 4) live.shift()
    live.push({ fx: createFx(d.mod, { x: ox, y: oy, palette: d.palette, ...d.opts, seed: stats[kind] + 3 }), frame: createFrame(w, h), c, g, img: g.createImageData(w, h), x, y, ox, oy, w, h, s: d.scale })
    stats[kind]++
    return true
  } catch { stats.errors++; return false }
}
// dt = real seconds; an effect never throws into the engine's render
function draw (ctx, dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const f = live[i]
    try {
      f.fx.update(Math.min(dt, 0.1))
      if (f.fx.done()) { live.splice(i, 1); continue }
      clearFrame(f.frame); f.fx.draw(f.frame); composite(f.frame, f.img.data, null); f.g.putImageData(f.img, 0, 0)
      const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false
      ctx.drawImage(f.c, f.x - f.ox * f.s, f.y - f.oy * f.s, f.w * f.s, f.h * f.s)
      ctx.imageSmoothingEnabled = sm; stats.drawn++
    } catch { stats.errors++; live.splice(i, 1) }
  }
}
window.NHFX = { spawn, draw, stats, clear () { live.length = 0 } }
