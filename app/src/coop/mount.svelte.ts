// Mounts the co-op panel when the play URL carries ?room=<signed token>&coop=<room server>, and hooks
// the engine's weapon fire. Reports its state on window.__nhClient.coop so gates can prove what the
// page did (seam hooked, frames sent). Without ?room nothing mounts: solo play is untouched.
// Failures are loud (console error + status.reason + an on-screen message), never silent.
import { mount } from 'svelte'
import Coop from './Coop.svelte'
import { CoopRoom } from './room.svelte'
import { hookFireWeapon } from './bridge'
import { readRoomParams } from './protocol'

export interface Names {
  weapon: (id: string) => string
  monster: (id: string) => string
  icon: (name: string, size: number) => string
}

export interface CoopStatus {
  active: boolean
  reason: string | null
  hooked: boolean
  room: CoopRoom | null
}

// Engine tables are global lexical bindings of the classic engine script (not window properties).
const peek = new Function(`return {
  WEAPONS: typeof WEAPONS !== "undefined" ? WEAPONS : undefined,
  MONSTER_CORE: typeof MONSTER_CORE !== "undefined" ? MONSTER_CORE : undefined,
  iconSvg: typeof iconSvg === "function" ? iconSvg : undefined,
  SAVE: typeof SAVE !== "undefined" ? SAVE : undefined,
}`) as () => { WEAPONS?: Record<string, { name?: string }>; MONSTER_CORE?: Record<string, { name?: string }>; iconSvg?: (n: string, s: number) => string; SAVE?: { profile?: { name?: string } } }

export function engineNames (): Names {
  const e = peek()
  return {
    weapon: id => e.WEAPONS?.[id]?.name || id,
    monster: id => e.MONSTER_CORE?.[id]?.name || id,
    icon: (n, s) => e.iconSvg ? e.iconSvg(n, s) : '',
  }
}

/** The hunter's name: ?name= first, else the engine save's profile name (unless still the default). */
function hunterName (fromUrl: string): string {
  if (fromUrl) return fromUrl
  const n = String(peek().SAVE?.profile?.name || '').trim()
  return n && n !== '無名獵手' ? n.slice(0, 16) : ''
}

export function mountCoop (search = location.search, fallbackBase: string | null = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_COOP_BASE || null): CoopStatus {
  const status: CoopStatus = { active: false, reason: null, hooked: false, room: null }
  const p = readRoomParams(search, fallbackBase)
  if (!p) return status // solo
  const host = document.createElement('div')
  host.className = 'nh-coop-host'
  document.body.appendChild(host)
  if (!p.ok) {
    status.reason = p.code
    console.error('[nh coop] ' + p.code + ' — co-op not started, solo play continues')
    const room = { link: 'failed', state: null, error: p.code, retry () {} } as unknown as CoopRoom
    mount(Coop, { target: host, props: { room, names: engineNames() } })
    return status
  }
  const room = new CoopRoom(p.room, hunterName(p.room.name))
  status.room = room
  status.active = true
  const why = hookFireWeapon(key => room.engineFired(key), err => console.error('[nh coop] fire relay failed', err))
  if (why) { status.reason = why; console.error('[nh coop] ' + why + ' — room joined, but your weapons cannot strike the shared beasts') }
  else status.hooked = true
  mount(Coop, { target: host, props: { room, names: engineNames() } })
  return status
}
