// Mount the pixelfx attack-effect layer: one overlay canvas right above the engine's #game canvas inside
// #gameWrap (pointer-events: none — input still lands on the engine's canvas exactly as before), the engine
// hooks (bridge.ts) and a rAF loop that reads the engine camera every frame. The effect code (vendored
// pixelfx core + 26 effects) is a lazily loaded chunk so first paint does not wait for it.
// Status on window.__nhClient.fx — the seam gate (tools/pixelfx-seam.mjs) and ?nhdebug read it.
import { peekEngine, hookEngine, type HookReport } from './bridge.ts'
import { HURT_FX, type Role } from './catalog.ts'

export interface FxStatus {
  active: boolean
  reason: string
  hooks: HookReport | null
  spawned: Record<Role, number>
  skipped: Record<Role, number>
  live: number
  drawn: number
  lastIds: string[]
  /** last effect id per role */
  last: Partial<Record<Role, string>>
  errors: number
  frozenFrames: number
  /** effect time actually advanced (s): stands still while the engine holds a hit-stop */
  clock: number
  reduced: boolean
  tier: number
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const peekView = new Function(`return {
  W: typeof W !== "undefined" ? W : 0, H: typeof H !== "undefined" ? H : 0, DPR: typeof DPR !== "undefined" ? DPR : 1,
  Z: typeof camZoomCur !== "undefined" ? camZoomCur : 1,
}`) as () => { W: number; H: number; DPR: number; Z: number }

export function mountFx(): FxStatus {
  const status: FxStatus = { active: false, reason: 'loading', hooks: null, spawned: { cast: 0, hit: 0, kill: 0, skill: 0, hurt: 0 }, skipped: { cast: 0, hit: 0, kill: 0, skill: 0, hurt: 0 }, live: 0, drawn: 0, lastIds: [], last: {}, errors: 0, frozenFrames: 0, clock: 0, reduced: false, tier: 0 }
  const game = document.getElementById('game'), wrap = document.getElementById('gameWrap')
  if (!game || !wrap) { status.reason = 'engine #game / #gameWrap missing'; console.error('[nh-fx]', status.reason); return status }
  void import('./layer.ts').then(({ FxLayer, canvasSurface }) => {
    const layer = new FxLayer()
    const canvas = document.createElement('canvas')
    canvas.id = 'nhFx'
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none;image-rendering:pixelated;touch-action:none;'
    game.insertAdjacentElement('afterend', canvas)
    const surface = canvasSurface(canvas)
    status.hooks = hookEngine({
      spawn: (role, spec, x, y, o) => layer.spawn(role, spec, x, y, o),
      error: e => { layer.stats.errors++; if (layer.stats.errors <= 3) console.error('[nh-fx]', e) },
    })
    if (status.hooks.missing.length) console.error('[nh-fx] engine functions missing, their effects are off:', status.hooks.missing.join(', '))
    status.active = status.hooks.hooked.length > 0
    status.reason = status.active ? 'hooked' : 'no engine function found'
    let last = performance.now(), lastHp = NaN, hurtCd = 0, wasPlaying = false
    const loop = (t: number) => {
      requestAnimationFrame(loop)
      const dt = Math.min(0.1, (t - last) / 1000); last = t
      try {
        const v = peekEngine(), G = v.G, vw = peekView()
        const playing = !!(G && G.mode === 'play')
        status.reduced = v.REDUCED
        if (!playing || v.REDUCED) {
          if (wasPlaying || layer.live.length) { layer.clear(); surface.begin({ camX: 0, camY: 0, zoom: 1, shakeX: 0, shakeY: 0, w: vw.W, h: vw.H, dpr: vw.DPR }); surface.end() }
          wasPlaying = playing; lastHp = NaN
        } else {
          wasPlaying = true
          layer.tier = status.tier = v.GOV ? v.GOV.tier | 0 : 0
          // player hurt: the engine has many damage paths; the hp drop is the one fact they all share
          const hp = G.player ? G.player.hp : NaN
          hurtCd = Math.max(0, hurtCd - dt)
          if (hp < lastHp && hurtCd <= 0) { layer.spawn('hurt', HURT_FX, G.player.x, G.player.y - 10, { flip: (status.spawned.hurt & 1) === 1 }); hurtCd = 0.25 } // no Math.random: the engine's seeded runs share it
          lastHp = hp
          const frozen = (G.hitStop || 0) > 0
          if (frozen) status.frozenFrames++
          layer.tick(dt, frozen)
          layer.draw(surface, { camX: G.cam ? G.cam.x : 0, camY: G.cam ? G.cam.y : 0, zoom: vw.Z || 1, shakeX: G.shakeX || 0, shakeY: G.shakeY || 0, w: vw.W, h: vw.H, dpr: vw.DPR })
        }
      } catch (e) { layer.stats.errors++; if (layer.stats.errors <= 3) console.error('[nh-fx]', e) }
      const s = layer.stats
      status.spawned = s.spawned; status.skipped = s.skipped; status.live = s.live; status.drawn = s.drawn; status.lastIds = s.lastIds; status.last = s.last; status.errors = s.errors; status.clock = s.clock
    }
    requestAnimationFrame(loop)
  }).catch(e => { status.reason = 'fx chunk failed: ' + String((e as Error)?.message ?? e); console.error('[nh-fx]', e) })
  return status
}
