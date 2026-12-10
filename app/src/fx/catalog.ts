// 夜獵 × pixelfx — which effect plays on which attack / skill / hit / kill, and in which material.
// One table (this file) feeds the runtime (src/fx/layer.ts via src/fx/mount.ts), the coverage test
// (test/pixelfx.test.mjs: every WEAPONS key and every skill resolves to a vendored effect) and the
// mapping doc (docs/pixelfx-mapping.md). Pure data + pure functions: no DOM, no engine access.
//
// Art bible dual-axis test (JadeFall 2026-11-29): (1) the material could exist 1,000 years ago — every ramp
// runs from a mineral dark (agate, jade, amber, bronze, amethyst) up through the engine's own element colour to
// a warm near-white, never neon, indigo tech glow or hologram blue; (2) the light/motion is something only a
// modern engine renders — pixelfx's additive light buffer and 120 Hz sub-stepped particles. Effects that fail
// (1) — guns, sci-fi, cartoon, critters — are in EXCLUDED with the reason.

export type Role = 'cast' | 'hit' | 'kill' | 'skill' | 'hurt'
export type Element = 'metal' | 'wood' | 'water' | 'fire' | 'earth'
export type Material = Element | 'jade' | 'violet' | 'rose' | 'blood'

/** Material ramps. Element anchors are read from the engine (ELEMENTS[el].col) at runtime — one owner per
 *  colour; `anchor` here is only the fallback used when the engine table is missing (and by Node tests). */
export const MATERIAL: Record<Material, { name: string; dark: string; anchor: string; hi: string }> = {
  metal: { name: '琥珀・金', dark: '#2e1d06', anchor: '#f2c94c', hi: '#fff4cf' },
  wood: { name: '翡翠', dark: '#08291c', anchor: '#7df0bb', hi: '#eafff4' },
  water: { name: '藍玉', dark: '#0b2530', anchor: '#9adbe8', hi: '#effcff' },
  fire: { name: '紅瑪瑙', dark: '#3a0e0a', anchor: '#ff9a5c', hi: '#fff0dc' },
  earth: { name: '赭石・青銅', dark: '#2c1a0c', anchor: '#d8a86a', hi: '#fff1dc' },
  jade: { name: '玉', dark: '#072a1c', anchor: '#46e0a0', hi: '#e8fff3' },
  violet: { name: '紫玉', dark: '#1e0f2a', anchor: '#b48ad8', hi: '#f6eaff' },
  rose: { name: '粉玉', dark: '#33121f', anchor: '#e8b4d8', hi: '#fff0f8' },
  blood: { name: '血玉', dark: '#2a0806', anchor: '#e0684a', hi: '#ffe6dc' },
}

const hex = (c: string): [number, number, number] => {
  const h = c.replace('#', '')
  const f = h.length === 3 ? h.split('').map(x => x + x).join('') : h
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)]
}
const toHex = (rgb: number[]) => '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)) }

/** A 7-step dark → bright ramp: mineral dark, the material's colour, a warm near-white. pixelfx resamples
 *  it to each effect's own palette length (resolveOptions → fit). */
export function ramp(mat: Material, anchor?: string): string[] {
  const m = MATERIAL[mat], a = anchor && /^#[0-9a-f]{3,6}$/i.test(anchor) ? anchor : m.anchor
  return [m.dark, mix(m.dark, a, 0.4), mix(m.dark, a, 0.75), a, mix(a, m.hi, 0.4), mix(a, m.hi, 0.72), m.hi]
}

export interface FxSpec {
  /** pixelfx effect id, `<category>/<name>` */
  id: string
  mat: Material | 'element'
  /** world units per art pixel */
  scale: number
  /** cut a long one-shot short (seconds; pixelfx fades it over 0.3 s) */
  maxLife?: number
  /** stays on the player while it plays */
  follow?: 'player'
}

export const VENDORED = [
  'melee/sword-slash', 'melee/hammer-smash', 'melee/spear-sweep', 'melee/heavy-cleave', 'nature/vine-whip',
  'lightning/thunderclap', 'impacts/ground-slam', 'impacts/hit-spark', 'impacts/crit-hit', 'impacts/blunt-hit',
  'water/splash', 'explosions/small-explosion', 'lightning/zap-hit', 'pickups/collect-burst', 'holy/feather-burst',
  'explosions/implosion', 'nature/leaf-storm', 'arcane/mana-burst', 'holy/divine-shield', 'holy/heal-aoe',
  'arcane/magic-circle-cast', 'arcane/time-stop', 'shadow/hex-sigil', 'arcane/rune-circle', 'impacts/parry', 'fire/fire-ring',
] as const

// ---- 出招 cast: the moment a weapon fires (engine fireWeapon returned true) ----
const MELEE_CAST: Record<Element, FxSpec> = {
  metal: { id: 'melee/sword-slash', mat: 'element', scale: 0.55 },
  earth: { id: 'melee/hammer-smash', mat: 'element', scale: 0.5, maxLife: 0.6 },
  water: { id: 'melee/spear-sweep', mat: 'element', scale: 0.5, maxLife: 0.6 },
  fire: { id: 'melee/heavy-cleave', mat: 'element', scale: 0.5, maxLife: 0.7 },
  wood: { id: 'nature/vine-whip', mat: 'element', scale: 0.45, maxLife: 0.8 },
}
export interface WeaponShape { cls?: string; el?: string | null; aoePulse?: boolean; aoe?: number; chain?: number }
export function castSpec(w: WeaponShape): FxSpec {
  const el = asElement(w.el)
  if (w.aoePulse) return el === 'earth' ? { id: 'impacts/ground-slam', mat: 'element', scale: 0.55, maxLife: 0.7 } : { id: 'lightning/thunderclap', mat: 'element', scale: 0.55, maxLife: 0.8 }
  if (w.cls === 'melee') return MELEE_CAST[el ?? 'metal']
  // ranged release: a small directional glint along the shot (aimed at the engine's own shot angle)
  return { id: 'impacts/hit-spark', mat: 'element', scale: 0.32 }
}

// ---- 命中 hit: damage actually landed on an enemy (engine damageEnemy, hp went down) ----
export interface HitShape { el?: string | null; crit?: boolean; aoe?: boolean; chain?: boolean }
export function hitSpec(h: HitShape): FxSpec {
  const el = asElement(h.el)
  if (h.crit) return { id: 'impacts/crit-hit', mat: el ? 'element' : 'metal', scale: 0.5 }
  if (h.chain) return { id: 'lightning/zap-hit', mat: 'element', scale: 0.4 }
  if (h.aoe) return { id: 'explosions/small-explosion', mat: 'element', scale: 0.3, maxLife: 0.7 }
  if (el === 'earth') return { id: 'impacts/blunt-hit', mat: 'element', scale: 0.4, maxLife: 0.5 }
  if (el === 'water') return { id: 'water/splash', mat: 'element', scale: 0.35, maxLife: 0.6 }
  return { id: 'impacts/hit-spark', mat: el ? 'element' : 'jade', scale: 0.55 }
}

// ---- 擊殺 kill: an enemy newly dead (engine killEnemy) ----
export function killSpec(e: { boss?: boolean; elite?: boolean }): FxSpec {
  if (e.boss) return { id: 'explosions/implosion', mat: 'jade', scale: 0.8 }
  if (e.elite) return { id: 'holy/feather-burst', mat: 'jade', scale: 0.6, maxLife: 1.2 }
  return { id: 'pickups/collect-burst', mat: 'jade', scale: 0.7 }
}

// ---- 技能 skills: engine function name → effect; `fired` says how the engine's own state shows it went off ----
export type SkillKey = 'dash' | 'burst' | 'aegis' | 'heal' | 'zone' | 'timeStop' | 'geass' | 'slow' | 'stance' | 'ignite'
export interface SkillFx extends FxSpec { fn: string; name: string; at: 'player' | 'ring' }
export const SKILL_FX: Record<SkillKey, SkillFx> = {
  dash: { fn: 'doDash', name: '疾風', id: 'nature/leaf-storm', mat: 'wood', scale: 0.5, maxLife: 0.45, at: 'player' },
  burst: { fn: 'doBurst', name: '玉爆', id: 'arcane/mana-burst', mat: 'jade', scale: 0.9, at: 'player', follow: 'player' },
  aegis: { fn: 'doAegis', name: '玉盾', id: 'holy/divine-shield', mat: 'jade', scale: 0.6, maxLife: 3, at: 'player', follow: 'player' },
  heal: { fn: 'doHeal', name: '血包', id: 'holy/heal-aoe', mat: 'rose', scale: 0.5, maxLife: 1.4, at: 'player', follow: 'player' },
  zone: { fn: 'doZone', name: '玉降', id: 'arcane/magic-circle-cast', mat: 'jade', scale: 0.7, at: 'player', follow: 'player' },
  timeStop: { fn: 'doTimeStop', name: '時停', id: 'arcane/time-stop', mat: 'water', scale: 0.8, at: 'player', follow: 'player' },
  geass: { fn: 'doGeass', name: '令咒', id: 'shadow/hex-sigil', mat: 'violet', scale: 0.45, maxLife: 2.2, at: 'ring' },
  slow: { fn: 'toggleSlow', name: '凝時', id: 'arcane/rune-circle', mat: 'water', scale: 0.55, at: 'player', follow: 'player' },
  stance: { fn: 'doStance', name: '架式', id: 'impacts/parry', mat: 'metal', scale: 0.45, at: 'player', follow: 'player' },
  ignite: { fn: 'doIgnite', name: '營火', id: 'fire/fire-ring', mat: 'fire', scale: 0.5, maxLife: 1.6, at: 'ring' },
}

/** Before/after probe of the engine state each skill changes when it really fires (a refused press — on
 *  cooldown, no jade, locked — changes nothing and plays nothing). Evaluated against the engine's G. */
export interface SkillProbe { cd?: number; packs?: number; zoneT?: number; freezeT?: number; geass?: number; slow?: boolean; rings?: number; lit?: boolean }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function probeSkill(k: SkillKey, G: any): SkillProbe {
  if (!G) return {}
  switch (k) {
    case 'dash': case 'burst': case 'aegis': return { cd: G.skills && G.skills[k] ? G.skills[k].cd : undefined }
    case 'heal': return { packs: G.healPacks || 0 }
    case 'zone': return { zoneT: G.zoneT || 0 }
    case 'timeStop': return { freezeT: G.freezeT || 0 }
    case 'geass': return { geass: G.geassLeft || 0 }
    case 'slow': return { slow: !!G.slowOn }
    case 'stance': return { rings: G.rings ? G.rings.length : 0 }
    case 'ignite': return { lit: !!(G.nearPit && G.nearPit.lit) }
  }
}
export function skillFired(k: SkillKey, a: SkillProbe, b: SkillProbe): boolean {
  switch (k) {
    case 'dash': case 'burst': case 'aegis': return !((a.cd ?? 0) > 0) && (b.cd ?? 0) > 0
    case 'heal': return (b.packs ?? 0) < (a.packs ?? 0)
    case 'zone': return !((a.zoneT ?? 0) > 0) && (b.zoneT ?? 0) > 0
    case 'timeStop': return !((a.freezeT ?? 0) > 0) && (b.freezeT ?? 0) > 0
    case 'geass': return (b.geass ?? 0) < (a.geass ?? 0)
    case 'slow': return !a.slow && !!b.slow
    case 'stance': return (b.rings ?? 0) > (a.rings ?? 0)
    case 'ignite': return !a.lit && !!b.lit
  }
}

// ---- player hurt ----
export const HURT_FX: FxSpec = { id: 'impacts/hit-spark', mat: 'blood', scale: 0.38 }

export function asElement(el: unknown): Element | null {
  return el === 'metal' || el === 'wood' || el === 'water' || el === 'fire' || el === 'earth' ? el : null
}

/** pixelfx categories / effects NOT used, and why (art bible + NightHunt theme). */
export const EXCLUDED: { what: string; why: string }[] = [
  { what: 'scifi/* (12)', why: 'sci-fi tech (EMP, hologram, laser grid, warp) — fails bible axis 1, fake-future ban' },
  { what: 'projectiles/bullet-tracer, muzzle-*, laser-bolt, plasma-shot, rocket, homing-missile', why: 'guns / sci-fi' },
  { what: 'moves/pistol-shots, moves/rocket-launcher', why: 'guns' },
  { what: 'explosions/nuke, grenade, barrel-explosion, plasma-explosion, firework-rocket, cartoon-pow', why: 'modern ordnance / cartoon register' },
  { what: 'lightning/tesla-coil, plasma-ball, spark-arc', why: 'electrical apparatus (spark-arc draws two metal electrodes) — sci-fi' },
  { what: 'impacts/shield-block', why: 'hex-grid energy shield = hologram look' },
  { what: 'critters/* (12)', why: 'cartoon critters; NightHunt monsters are its own codex sprites' },
  { what: 'transitions/crt-off, glitch-wipe', why: 'screen-tech look; transitions are UI, not world FX' },
  { what: 'impacts/hit-flash, arcane/blink-in, arcane/blink-out, holy/heal, spawn/soul-rise, spawn/shatter-death', why: 'paints the stock grey dummy body; NightHunt draws its own hunter/monster sprites, so a humanoid body over them reads wrong' },
  { what: 'moves/* acted chains (12)', why: 'whole acted moves need the pixelfx body; their timing data is already covered by the engine\'s own hit-stop table (FEEL / grantHitStop), which this layer follows' },
]

/** Inventory for the doc and the acceptance table: NightHunt action → effect → where it comes from. */
export function inventory(): { action: string; role: Role; effect: string; source: string }[] {
  const src = (id: string) => 'pixelfx ' + id + ' (MIT, patch-gg/pixelfx@5294518)'
  const rows: { action: string; role: Role; effect: string; source: string }[] = []
  for (const el of ['metal', 'earth', 'water', 'fire', 'wood'] as const) rows.push({ action: `近戰出招 melee cast — ${MATERIAL[el].name}`, role: 'cast', effect: MELEE_CAST[el].id, source: src(MELEE_CAST[el].id) })
  rows.push({ action: '遠程出招 ranged cast (glint along the engine shot angle)', role: 'cast', effect: castSpec({ cls: 'ranged' }).id, source: src('impacts/hit-spark') })
  rows.push({ action: '脈衝法器 pulse weapons (鈴/鼓…) — non-earth', role: 'cast', effect: 'lightning/thunderclap', source: src('lightning/thunderclap') })
  rows.push({ action: '脈衝法器 pulse weapons — earth', role: 'cast', effect: 'impacts/ground-slam', source: src('impacts/ground-slam') })
  for (const [action, h] of [['命中 single hit (metal/wood/fire)', {}], ['命中 earth', { el: 'earth' }], ['命中 water', { el: 'water' }], ['命中 範圍 aoe', { aoe: true }], ['命中 連鎖 chain', { chain: true }], ['暴擊 crit', { crit: true }]] as const) rows.push({ action, role: 'hit', effect: hitSpec(h).id, source: src(hitSpec(h).id) })
  for (const [action, e] of [['擊殺 normal', {}], ['擊殺 精英 elite', { elite: true }], ['擊殺 首領 boss', { boss: true }]] as const) rows.push({ action, role: 'kill', effect: killSpec(e).id, source: src(killSpec(e).id) })
  for (const s of Object.values(SKILL_FX)) rows.push({ action: `${s.name} (${s.fn})`, role: 'skill', effect: s.id, source: src(s.id) })
  rows.push({ action: '受傷 player hurt', role: 'hurt', effect: HURT_FX.id, source: src(HURT_FX.id) })
  return rows
}
