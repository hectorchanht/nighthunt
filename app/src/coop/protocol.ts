// 夜獵 co-op client seam — pure protocol layer (no DOM, no sockets; Node tests import it directly).
// The room server (../../../coop, branch coop-room) is authoritative: the client sends INTENTS only —
// ready / hit(enemy id, weapon id) / pick(offer index | skip) / signal(preset code). It never sends a
// damage, hp, jade, cost or any other number the server computes. encodeIntent() is the only way a
// frame leaves the client and it rebuilds every frame from an allow-list, so a stray field (dmg:9999)
// cannot ride along.

export type Intent =
  | { t: 'ready' }
  | { t: 'hit'; enemy: number; weapon: string }
  | { t: 'pick'; option: number | null }
  | { t: 'signal'; code: string }

export interface RoomParams { token: string; base: string; name: string }

/** The only keys each intent may carry on the wire, and what each value must be. */
export const INTENT_SCHEMA = {
  ready: {},
  hit: { enemy: 'id', weapon: 'word' },
  pick: { option: 'index|null' },
  signal: { code: 'word' },
} as const

const WORD = /^[a-z][a-z0-9_]{0,31}$/
const isId = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1e9

/** Build the wire frame for an intent. Throws on anything outside INTENT_SCHEMA. */
export function encodeIntent (it: Intent): string {
  const t = (it as { t?: unknown })?.t
  if (t === 'ready') return JSON.stringify({ t })
  if (t === 'hit') {
    const { enemy, weapon } = it as { enemy: unknown; weapon: unknown }
    if (!isId(enemy)) throw new Error('coop: hit.enemy must be an enemy id')
    if (typeof weapon !== 'string' || !WORD.test(weapon)) throw new Error('coop: hit.weapon must be a weapon id')
    return JSON.stringify({ t, enemy, weapon })
  }
  if (t === 'pick') {
    const { option } = it as { option: unknown }
    if (option !== null && !(Number.isInteger(option) && (option as number) >= 0 && (option as number) < 16)) throw new Error('coop: pick.option must be an offer index or null')
    return JSON.stringify({ t, option })
  }
  if (t === 'signal') {
    const { code } = it as { code: unknown }
    if (typeof code !== 'string' || !WORD.test(code)) throw new Error('coop: signal.code must be a preset code')
    return JSON.stringify({ t, code })
  }
  throw new Error('coop: unknown intent ' + String(t))
}

/**
 * Check a frame the client sent against the intent schema. Returns the problems (empty = an intent).
 * Used by the seam gate on every frame that actually left the page.
 */
export function auditFrame (text: string): string[] {
  let m: Record<string, unknown>
  try { m = JSON.parse(text) } catch { return ['not json'] }
  const schema = (INTENT_SCHEMA as Record<string, Record<string, string>>)[String(m.t)]
  if (!schema) return ['unknown intent ' + String(m.t)]
  const bad: string[] = []
  for (const k of Object.keys(m)) if (k !== 't' && !(k in schema)) bad.push(`extra field ${k}`)
  for (const [k, kind] of Object.entries(schema)) {
    const v = m[k]
    if (kind === 'id' && !isId(v)) bad.push(`${k} not an id`)
    if (kind === 'word' && !(typeof v === 'string' && WORD.test(v))) bad.push(`${k} not a word`)
    if (kind === 'index|null' && !(v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 16))) bad.push(`${k} not an index`)
  }
  return bad
}

/** Hosts a room link may point the client at. Anything else is refused (no silent connect). */
export function allowedBase (raw: string): string | null {
  let u: URL
  try { u = new URL(raw) } catch { return null }
  const local = u.hostname === '127.0.0.1' || u.hostname === 'localhost'
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return null
  if (!local && !/(^|\.)nighthunt-coop(-preview)?\.[a-z0-9-]+\.workers\.dev$/.test(u.hostname) && !/(^|\.)dawnstudio\.app$/.test(u.hostname)) return null
  return u.origin
}

/** Read ?room=<token>&coop=<server origin>[&name=] from the play URL. null = solo (no co-op UI). */
export function readRoomParams (search: string, fallbackBase: string | null = null): { ok: true; room: RoomParams } | { ok: false; code: string } | null {
  const q = new URLSearchParams(search)
  const token = q.get('room')
  if (!token) return null
  if (!/^[A-Za-z0-9_\-.]{16,2048}$/.test(token)) return { ok: false, code: 'bad_room_link' }
  const raw = q.get('coop') || fallbackBase
  if (!raw) return { ok: false, code: 'no_coop_server' }
  const base = allowedBase(raw)
  if (!base) return { ok: false, code: 'coop_server_not_allowed' }
  const name = (q.get('name') || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16)
  return { ok: true, room: { token, base, name } }
}

export function wsUrl (room: RoomParams, name: string, seatKey: string | null): string {
  const u = new URL('/api/coop/ws', room.base.replace(/^http/, 'ws'))
  u.searchParams.set('room', room.token)
  u.searchParams.set('name', name)
  if (seatKey) u.searchParams.set('seat', seatKey)
  return u.toString()
}

/** Room id from the signed token's payload (for the per-room seat key in sessionStorage). */
export function roomIdOf (token: string): string {
  try {
    const b64 = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')
    return String(JSON.parse(atob(b64 + '==='.slice((b64.length + 3) % 4))).room || token.slice(0, 24))
  } catch { return token.slice(0, 24) }
}

// ---- the engine's weapon fire → a hit intent on the room's shared enemies ----

export interface PubEnemy { id: number; kind: string; hp: number; maxHp: number; boss: boolean }
export interface PubSeat { idx: number; name: string; connected: boolean; ai: boolean; ready: boolean; weapons: { id: string; tier: number }[]; kills: number; damage: number; fragments: number }
export interface PubState {
  room: string; size: number; stage: string; phase: 'lobby' | 'wave' | 'draft' | 'summary'; wave: number; wavesTotal: number
  pool: number; deadline: number | null; version: number; enemies: PubEnemy[]; seats: PubSeat[]
  draft: null | { order: number[]; turn: number; picker: number | null; offers: Record<string, { kind: 'new' | 'tier'; weapon: string; cost: number }[]>; picks: Record<string, unknown> }
  summary: null | { result: 'clear' | 'fail'; stage: string; wavesCleared: number; wavesTotal: number; pool: number; seats: { idx: number; name: string; ai: boolean; kills: number; damage: number; fragments: number; weapons: { id: string; tier: number }[] }[] }
}

/**
 * The engine fired `firedKey` (its own weapon, its own cooldown). Pick which of this hunter's ROOM
 * weapons strikes which shared enemy. The server re-checks ownership and canon cooldown; the client
 * only skips weapons it knows are still cooling (cd from GET /api/coop/rules) so it does not spam
 * rejected intents. Target: the focused enemy if alive, else the lowest-hp one (same rule as 助戰 AI).
 */
export function chooseHit (s: PubState | null, you: number, firedKey: string, now: number, lastSent: Record<string, number>, cdMs: Record<string, number>, focus: number | null): Intent | null {
  if (!s || s.phase !== 'wave' || you < 0) return null
  const seat = s.seats[you]
  if (!seat || seat.ai) return null
  const alive = s.enemies.filter(e => e.hp > 0)
  if (!alive.length) return null
  const ready = (id: string) => lastSent[id] === undefined || now - lastSent[id] >= (cdMs[id] ?? 1000)
  const own = seat.weapons.find(w => w.id === firedKey && ready(w.id)) || seat.weapons.find(w => ready(w.id))
  if (!own) return null
  const target = (focus !== null && alive.find(e => e.id === focus)) || alive.slice().sort((a, b) => a.hp - b.hp || a.id - b.id)[0]
  return { t: 'hit', enemy: target.id, weapon: own.id }
}
