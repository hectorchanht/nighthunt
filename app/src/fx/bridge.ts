// Engine seam for pixelfx attack effects. The hosted engine stays byte-identical (gates assert its md5), so
// the seam is runtime: fireWeapon / damageEnemy / killEnemy and the skill functions are top-level function
// declarations of the engine's classic script — writable window properties that every engine call site
// (including skillInput's `{ dash:doDash, … }` table, built per call) looks up by name. Each wrapper runs the
// engine's own function first and returns its result unchanged; the effect is decided from the engine's
// state before/after (hp went down, enemy newly dead, cooldown started …). An effect failure is counted and
// swallowed; an engine error propagates unchanged and plays no effect.
import { castSpec, hitSpec, killSpec, SKILL_FX, probeSkill, skillFired, asElement, type FxSpec, type Role, type SkillKey } from './catalog.ts'

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Sink {
  spawn(role: Role, spec: FxSpec, x: number, y: number, o?: { anchor?: string; elementMat?: any; flip?: boolean; aim?: number; follow?: () => { x: number; y: number } | null; until?: () => boolean }): boolean
  error(e: unknown): void
}

/** Engine lexical globals (let/const are not window properties; a Function body in global scope sees them). */
export interface EnginePeek { G: any; REDUCED: boolean; ELEMENTS: any; WEAPONS: any; WMETA: any; effElement: ((k: string) => string | null) | null; GOV: any }
export const peekEngine = new Function(`return {
  G: typeof G !== "undefined" ? G : null,
  REDUCED: typeof REDUCED !== "undefined" ? !!REDUCED : false,
  ELEMENTS: typeof ELEMENTS !== "undefined" ? ELEMENTS : null,
  WEAPONS: typeof WEAPONS !== "undefined" ? WEAPONS : null,
  WMETA: typeof WMETA !== "undefined" ? WMETA : null,
  effElement: typeof effElement === "function" ? effElement : null,
  GOV: typeof GOV !== "undefined" ? GOV : null,
}`) as () => EnginePeek

type Fn = ((...a: any[]) => any) & { __nhFx?: true }
const TAG = '__nhFx'

function wrap<S>(w: any, name: string, before: (args: any[]) => S, after: (s: S, ret: any, args: any[]) => void, sink: Sink): boolean {
  const orig: Fn = w[name]
  if (typeof orig !== 'function') return false
  if (orig[TAG]) return true
  const wrapped: Fn = function (this: unknown, ...args: any[]) {
    let s: S | undefined, ok = true
    try { s = before(args) } catch (e) { ok = false; sink.error(e) }
    const ret = orig.apply(this, args) // engine first; its errors propagate untouched
    if (ok) { try { after(s as S, ret, args) } catch (e) { sink.error(e) } }
    return ret
  }
  wrapped[TAG] = true
  // keep anything other seams hung on the engine function (e.g. co-op's own tag) reachable
  for (const k of Object.keys(orig)) if (k !== TAG) (wrapped as any)[k] = (orig as any)[k]
  w[name] = wrapped
  return true
}

export interface HookReport { hooked: string[]; missing: string[] }

/** Hook the engine. `peek` and `w` are injectable for tests. */
export function hookEngine(sink: Sink, peek: () => EnginePeek = peekEngine, w: any = window): HookReport {
  const hooked: string[] = [], missing: string[] = []
  const on = (name: string, ok: boolean) => (ok ? hooked : missing).push(name)
  const live = () => { const v = peek(); return v.G && v.G.mode === 'play' && !v.REDUCED ? v : null }
  const elOf = (v: EnginePeek, key: unknown) => {
    if (typeof key !== 'string' || !v.WEAPONS || !v.WEAPONS[key]) return null
    try { return asElement(v.effElement ? v.effElement(key) : null) } catch { return null }
  }
  const colOf = (v: EnginePeek, el: string | null) => (el && v.ELEMENTS && v.ELEMENTS[el] ? v.ELEMENTS[el].col : undefined)
  const player = () => { const v = peek(); return v.G && v.G.player ? { x: v.G.player.x, y: v.G.player.y } : null }

  // 出招: a weapon fired (fireWeapon → true)
  on('fireWeapon', wrap(w, 'fireWeapon', () => null, (_s, ret, [wi]) => {
    const v = live(); if (!v || ret !== true || !wi) return
    const def = v.WEAPONS && v.WEAPONS[wi.key]; if (!def) return
    const el = elOf(v, wi.key), p = v.G.player
    const cls = def.cls || (v.WMETA && v.WMETA[wi.key] ? v.WMETA[wi.key][0] : 'ranged')
    const spec = castSpec({ cls, el, aoePulse: !!def.aoePulse })
    const aim = typeof p.atkA === 'number' ? p.atkA : (p.face < 0 ? Math.PI : 0)
    const flip = Math.cos(aim) < 0
    sink.spawn('cast', spec, p.x + Math.cos(aim) * 10, p.y - 8 + Math.sin(aim) * 10, { anchor: colOf(v, el), elementMat: el ?? 'jade', flip, aim: flip ? Math.PI - aim : aim })
  }, sink))

  // 命中: damage landed (hp went down; DoT ticks skipped — they would turn every burn into confetti)
  on('damageEnemy', wrap(w, 'damageEnemy', ([e]) => (e && typeof e.hp === 'number' ? e.hp : null), (hp0, _ret, [e, _raw, crit, srcKey]) => {
    if (hp0 === null || srcKey === 'dot' || !(e.hp < hp0)) return
    const v = live(); if (!v) return
    const def = typeof srcKey === 'string' && v.WEAPONS ? v.WEAPONS[srcKey] : null
    const el = elOf(v, srcKey)
    const spec = hitSpec({ el, crit: !!crit, aoe: !!(def && (def.aoe || def.aoePulse)), chain: !!(def && def.chain) })
    sink.spawn('hit', spec, e.x, e.y - (e.r || 10) * 0.4, { anchor: colOf(v, el), elementMat: el ?? 'jade', flip: !!(v.G.player && e.x < v.G.player.x) })
  }, sink))

  // 擊殺: enemy newly dead
  on('killEnemy', wrap(w, 'killEnemy', ([e]) => !!(e && e.dead), (wasDead, _ret, [e]) => {
    if (wasDead || !e || !e.dead) return
    const v = live(); if (!v) return
    sink.spawn('kill', killSpec({ boss: !!e.boss, elite: !!e.elite }), e.x, e.y)
  }, sink))

  // 技能
  for (const [k, fx] of Object.entries(SKILL_FX) as [SkillKey, typeof SKILL_FX[SkillKey]][]) {
    on(fx.fn, wrap(w, fx.fn, () => { const v = peek(); return { a: probeSkill(k, v.G), rings: v.G && v.G.rings ? v.G.rings.length : 0 } }, (s, _ret) => {
      const v = live(); if (!v) return
      if (!skillFired(k, s.a, probeSkill(k, v.G))) return
      const p = v.G.player
      let at = { x: p.x, y: p.y }
      if (fx.at === 'ring' && v.G.rings && v.G.rings.length > s.rings) { const r = v.G.rings[v.G.rings.length - 1]; at = { x: r.x, y: r.y } }
      const until = k === 'slow' ? () => { const g = peek().G; return !(g && g.slowOn) } : k === 'aegis' ? () => { const g = peek().G; return !(g && g.player && g.player.shieldT > 0) } : undefined
      sink.spawn('skill', fx, at.x, at.y, { follow: fx.follow === 'player' ? player : undefined, until })
    }, sink))
  }
  return { hooked, missing }
}
