// Pixi v8 world-layer bootstrap with the P0 black-screen watchdog (prototype lesson: a renderer that
// initialises but draws nothing must fall back, not leave the player on a black screen).
// Order is tried left to right; each candidate must (1) initialise and (2) draw a known colour that
// reads back from the frame. A candidate failing either step is destroyed and the next one is tried.
// Pure logic is injectable (create / verify) so the fallback chain is unit-tested without a GPU.
import type { Renderer } from 'pixi.js'

export type RendererKind = 'webgl' | 'webgpu' | 'canvas'
export interface Attempt { kind: RendererKind; ok: boolean; reason: string; ms: number }
export interface WorldBoot<R = Renderer> { renderer: R | null; kind: RendererKind | 'none'; attempts: Attempt[] }

/** Probe colour = canon jade (--jade #3ec98f). */
export const PROBE_RGB: readonly [number, number, number] = [0x3e, 0xc9, 0x8f]

export function pixelMatches(px: ArrayLike<number>, rgb: readonly number[] = PROBE_RGB, tol = 8): boolean {
  if (!px || px.length < 3) return false
  return Math.abs(px[0] - rgb[0]) <= tol && Math.abs(px[1] - rgb[1]) <= tol && Math.abs(px[2] - rgb[2]) <= tol
}

export interface BootDeps<R> {
  create: (kind: RendererKind) => Promise<R>
  verify: (r: R) => Promise<ArrayLike<number>>
  destroy: (r: R) => void
  now?: () => number
}

export async function bootWorld<R>(order: readonly RendererKind[], deps: BootDeps<R>): Promise<WorldBoot<R>> {
  const now = deps.now ?? (() => performance.now())
  const attempts: Attempt[] = []
  for (const kind of order) {
    const t0 = now()
    let r: R | null = null
    try {
      r = await deps.create(kind)
      const px = await deps.verify(r)
      if (pixelMatches(px)) {
        attempts.push({ kind, ok: true, reason: 'drew probe colour', ms: now() - t0 })
        return { renderer: r, kind, attempts }
      }
      attempts.push({ kind, ok: false, reason: 'blank frame (read ' + Array.from(px).slice(0, 4).join(',') + ')', ms: now() - t0 })
    } catch (e) {
      attempts.push({ kind, ok: false, reason: 'init threw: ' + String((e as Error)?.message ?? e).slice(0, 120), ms: now() - t0 })
    }
    if (r) { try { deps.destroy(r) } catch { /* already broken */ } }
  }
  return { renderer: null, kind: 'none', attempts }
}

/** Real Pixi v8 deps. Pixi is imported lazily so this module loads in Node for tests. */
export async function pixiDeps(size = 16): Promise<BootDeps<Renderer>> {
  const PIXI = await import('pixi.js')
  return {
    create: kind => PIXI.autoDetectRenderer({ preference: [kind], width: size, height: size, background: 0x000000, antialias: false }) as Promise<Renderer>,
    verify: async r => {
      const stage = new PIXI.Container()
      stage.addChild(new PIXI.Graphics().rect(0, 0, size, size).fill((PROBE_RGB[0] << 16) | (PROBE_RGB[1] << 8) | PROBE_RGB[2]))
      r.render(stage)
      const { pixels, width } = r.extract.pixels({ target: stage, frame: new PIXI.Rectangle(0, 0, size, size) })
      const i = ((size >> 1) * width + (size >> 1)) * 4
      stage.destroy({ children: true })
      return [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]]
    },
    destroy: r => r.destroy(),
  }
}
