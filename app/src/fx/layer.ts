// Live pixelfx instances drawn over the engine's world, in the engine's own camera.
// Each instance renders into its own small pixelfx frame (art pixels), is composited to RGBA by pixelfx
// (colour + additive light), and blitted nearest-neighbour onto ONE overlay canvas at
//   screen = (world − cam) × zoom + shake     — the engine's render() transform, read every frame.
// Hit-feel follows the engine, it does not invent its own: while the engine holds a hit-stop (G.hitStop),
// is paused, or the world is otherwise not ticking, effects freeze on their contact frame; the engine's
// trauma shake moves them with the world. The engine owns every hit-stop / shake number (FEEL, grantHitStop).
//
// Why Canvas 2D for the blit and not a Pixi v8 renderer: pixelfx produces CPU pixels each frame, so a GPU
// path would only add one texture upload per effect per frame and a second live WebGL context next to the
// engine's Pixi v7 one (mobile browsers cap contexts and lose them under memory pressure). The blit is a
// seam (`Surface`) so the layer moves into the v8 world renderer when step c replaces the engine's Pixi v7.
import { createFx, createFrame, clearFrame, composite } from '../vendor/pixelfx/src/core/fx.js'
import { MODULES, type FxModule } from './registry.ts'
import { ramp, MATERIAL, type FxSpec, type Material, type Role } from './catalog.ts'

export interface View { camX: number; camY: number; zoom: number; shakeX: number; shakeY: number; w: number; h: number; dpr: number }

/** Where pixels go. Canvas 2D in the browser; a recorder in Node tests. */
export interface Surface {
  begin(view: View): void
  blit(src: { width: number; height: number; data: Uint8ClampedArray }, sx: number, sy: number, sw: number, sh: number): void
  end(): void
}

interface Inst {
  spec: FxSpec; role: Role; mod: FxModule; fx: ReturnType<typeof createFx>
  frame: ReturnType<typeof createFrame>; rgba: Uint8ClampedArray
  x: number; y: number; ox: number; oy: number; w: number; h: number
  anchor?: () => { x: number; y: number } | null
  until?: () => boolean
  age: number
}

export interface SpawnOpts {
  anchor?: string // engine element colour for mat:'element'
  flip?: boolean
  aim?: number
  follow?: () => { x: number; y: number } | null
  until?: () => boolean
  elementMat?: Material
}

export interface Budget { maxLive: number; hitPerSec: number; dedupeR: number; dedupeMs: number }
export const BUDGET_BY_TIER: Budget[] = [
  { maxLive: 32, hitPerSec: 18, dedupeR: 22, dedupeMs: 90 }, // engine GOV.tier 0 (flagship)
  { maxLive: 24, hitPerSec: 12, dedupeR: 26, dedupeMs: 110 },
  { maxLive: 18, hitPerSec: 9, dedupeR: 30, dedupeMs: 130 },
  { maxLive: 10, hitPerSec: 5, dedupeR: 40, dedupeMs: 180 }, // tier ≥ 3 (engine already cut its own particles)
]

export interface LayerStats { spawned: Record<Role, number>; skipped: Record<Role, number>; live: number; drawn: number; lastIds: string[]; last: Partial<Record<Role, string>>; errors: number; clock: number }

/** When full, a new effect evicts the oldest live effect of a LOWER rank (a skill you pressed beats a kill,
 *  a kill beats a hit, a hit beats a cast glint); equal or higher rank is never evicted — the new one is skipped. */
export const RANK: Record<Role, number> = { cast: 0, hit: 1, hurt: 2, kill: 3, skill: 4 }

export class FxLayer {
  live: Inst[] = []
  stats: LayerStats = { spawned: { cast: 0, hit: 0, kill: 0, skill: 0, hurt: 0 }, skipped: { cast: 0, hit: 0, kill: 0, skill: 0, hurt: 0 }, live: 0, drawn: 0, lastIds: [], last: {}, errors: 0, clock: 0 }
  tier = 0
  private hitWin = 0; private hitCount = 0
  private recent: { id: string; x: number; y: number; t: number }[] = []
  private clock = 0

  private now: () => number
  constructor(now: () => number = () => performance.now()) { this.now = now }

  budget(): Budget { return BUDGET_BY_TIER[Math.max(0, Math.min(3, this.tier | 0))] }

  /** Start an effect at world (x, y). Returns false when the budget refuses it (never queues). */
  spawn(role: Role, spec: FxSpec, x: number, y: number, o: SpawnOpts = {}): boolean {
    const mod = MODULES[spec.id]
    if (!mod) { this.stats.errors++; return false }
    const b = this.budget(), t = this.now()
    if (role === 'hit') {
      const win = Math.floor(t / 1000)
      if (win !== this.hitWin) { this.hitWin = win; this.hitCount = 0 }
      if (this.hitCount >= b.hitPerSec) { this.stats.skipped.hit++; return false }
      // one burst per spot: an AoE that damages 12 enemies in one cell plays once there, not 12 times
      this.recent = this.recent.filter(r => t - r.t < b.dedupeMs)
      if (this.recent.some(r => r.id === spec.id && Math.hypot(r.x - x, r.y - y) < b.dedupeR)) { this.stats.skipped.hit++; return false }
    }
    if (this.live.length >= b.maxLive) {
      let victim = -1
      for (let i = 0; i < this.live.length; i++) if (RANK[this.live[i].role] < RANK[role] && (victim < 0 || RANK[this.live[i].role] < RANK[this.live[victim].role])) victim = i
      if (victim < 0) { this.stats.skipped[role]++; return false }
      this.live.splice(victim, 1)
    }
    const m = mod.meta, [w, h] = m.size, [ox, oy] = m.origin ?? [w / 2, h / 2]
    const mat: Material = spec.mat === 'element' ? (o.elementMat ?? 'jade') : spec.mat
    const opts: Record<string, unknown> = { x: ox, y: oy, palette: ramp(mat, spec.mat === 'element' ? o.anchor : MATERIAL[mat].anchor), seed: (this.stats.spawned[role] * 7919 + 17) % 9973 }
    if (o.flip) opts.flip = true
    if (typeof o.aim === 'number' && 'aim' in (m.options ?? {})) opts.aim = o.aim
    const fx = createFx(mod, opts)
    this.live.push({ spec, role, mod, fx, frame: createFrame(w, h), rgba: new Uint8ClampedArray(w * h * 4), x, y, ox, oy, w, h, anchor: o.follow, until: o.until, age: 0 })
    if (role === 'hit') { this.hitCount++; this.recent.push({ id: spec.id, x, y, t }) }
    this.stats.spawned[role]++
    this.stats.lastIds = [spec.id, ...this.stats.lastIds].slice(0, 8)
    this.stats.last[role] = spec.id
    return true
  }

  /** Advance by dt seconds. frozen = the engine is holding its world (hit-stop, pause): effects hold too. */
  tick(dt: number, frozen: boolean) {
    const step = frozen ? 0 : Math.min(dt, 0.1)
    this.clock += step
    this.stats.clock = this.clock
    for (const i of this.live) {
      try {
        if (i.anchor) { const p = i.anchor(); if (p) { i.x = p.x; i.y = p.y } }
        if (step > 0) { i.fx.update(step); i.age += step }
        if ((i.spec.maxLife && i.age >= i.spec.maxLife) || (i.until && i.until())) i.fx.stop()
      } catch { this.stats.errors++; i.fx.stop(); i.age = Infinity }
    }
    this.live = this.live.filter(i => !(i.fx.done() || i.age === Infinity))
    this.stats.live = this.live.length
  }

  draw(surface: Surface, view: View) {
    surface.begin(view)
    let drawn = 0
    for (const i of this.live) {
      const s = i.spec.scale * view.zoom
      const sx = (i.x - view.camX) * view.zoom + view.shakeX - i.ox * s
      const sy = (i.y - view.camY) * view.zoom + view.shakeY - i.oy * s
      const sw = i.w * s, sh = i.h * s
      if (sx > view.w || sy > view.h || sx + sw < 0 || sy + sh < 0) continue // off screen: keep simulating, skip pixels
      try {
        clearFrame(i.frame); i.fx.draw(i.frame); composite(i.frame, i.rgba, null)
        surface.blit({ width: i.w, height: i.h, data: i.rgba }, sx, sy, sw, sh); drawn++
      } catch { this.stats.errors++; i.age = Infinity }
    }
    this.stats.drawn = drawn
    surface.end()
  }

  clear() { this.live = []; this.stats.live = 0 }
}

/** Canvas 2D surface: per-size scratch canvases (putImageData can't scale), nearest-neighbour blit. */
export function canvasSurface(canvas: HTMLCanvasElement): Surface {
  const ctx = canvas.getContext('2d')!
  const scratch = new Map<string, { c: HTMLCanvasElement; g: CanvasRenderingContext2D; img: ImageData }>()
  let dpr = 1
  return {
    begin(v) {
      dpr = v.dpr
      const bw = Math.round(v.w * dpr), bh = Math.round(v.h * dpr)
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false
    },
    blit(src, sx, sy, sw, sh) {
      const k = src.width + 'x' + src.height
      let s = scratch.get(k)
      if (!s) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d')!; s = { c, g, img: g.createImageData(src.width, src.height) }; scratch.set(k, s) }
      s.img.data.set(src.data); s.g.putImageData(s.img, 0, 0)
      ctx.drawImage(s.c, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh))
    },
    end() { /* drawn in place */ },
  }
}
