// 夜獵 co-op room connection. Owns the WebSocket, the seat key (sessionStorage, per room) and the
// server's public state. Every frame leaves through encodeIntent() and is logged on `sent` so the
// seam gate can audit exactly what the page sent. Rejoin: a dropped socket reconnects with the seat
// key, which hands the hunter back from the 助戰 AI.
import { encodeIntent, wsUrl, roomIdOf, chooseHit, type Intent, type PubState, type RoomParams } from './protocol'

export type Link = 'connecting' | 'open' | 'reconnecting' | 'failed'
export interface Signal { seat: number; code: string; at: number }

const SENT_CAP = 4000

export class CoopRoom {
  link = $state<Link>('connecting')
  state = $state<PubState | null>(null)
  you = $state(-1)
  error = $state<string | null>(null)
  /** intent awaiting the server's reply (spinner on its button) */
  pending = $state<'ready' | 'pick' | null>(null)
  focus = $state<number | null>(null)
  signals = $state<Signal[]>([])
  /** every frame this page sent, verbatim (seam gate audits these) */
  sent: string[] = []
  fires = 0
  hits = 0
  rejected: Record<string, number> = {}

  private ws: WebSocket | null = null
  private tries = 0
  private closedByUs = false
  private lastSent: Record<string, number> = {}
  private cdMs: Record<string, number> = {}
  private readonly keyName: string

  constructor (readonly room: RoomParams, private name: string) {
    this.keyName = 'nh-coop-seat:' + roomIdOf(room.token)
    void this.loadRules()
    this.connect()
  }

  private async loadRules () {
    try {
      const r = await fetch(new URL('/api/coop/rules', this.room.base))
      const j = await r.json() as { draftPool?: { id: string; cd: number }[] }
      for (const w of j.draftPool || []) this.cdMs[w.id] = w.cd * 1000
    } catch { /* cooldowns unknown: the server still judges, the client just may send a few early */ }
  }

  private seatKey (): string | null { try { return sessionStorage.getItem(this.keyName) } catch { return null } }

  private connect () {
    const key = this.seatKey()
    const ws = new WebSocket(wsUrl(this.room, this.name, key))
    this.ws = ws
    let welcomed = false
    ws.onmessage = ev => {
      let m: Record<string, unknown>
      try { m = JSON.parse(String(ev.data)) } catch { return }
      if (m.t === 'welcome') {
        welcomed = true; this.tries = 0; this.link = 'open'; this.error = null
        this.you = m.seat as number; this.state = m.state as PubState
        try { sessionStorage.setItem(this.keyName, String(m.key)) } catch { /* private mode: no rejoin */ }
      } else if (m.t === 'state') {
        this.state = m.state as PubState; this.you = m.you as number; this.settlePending()
      } else if (m.t === 'err') {
        const code = String(m.code)
        this.rejected[code] = (this.rejected[code] || 0) + 1
        if (code !== 'cooldown' && code !== 'no_target') { this.pending = null; this.error = code }
      } else if (m.t === 'signal') {
        this.signals = [...this.signals.slice(-4), { seat: m.seat as number, code: String(m.code), at: Date.now() }]
      }
    }
    ws.onclose = () => {
      if (this.ws !== ws || this.closedByUs) return
      this.pending = null
      // refused before any welcome with a stored key: the key is stale (room reset / other device)
      if (!welcomed && key && this.tries >= 1) { try { sessionStorage.removeItem(this.keyName) } catch { /* ignore */ } }
      if (++this.tries > 5) { this.link = 'failed'; this.error = this.error || (welcomed ? 'connection_lost' : 'join_refused'); return }
      this.link = welcomed || key ? 'reconnecting' : 'connecting'
      setTimeout(() => this.connect(), Math.min(8000, 400 * 2 ** this.tries))
    }
  }

  private settlePending () {
    const s = this.state
    if (!s || this.you < 0) return
    if (this.pending === 'ready' && (s.phase !== 'lobby' || s.seats[this.you]?.ready)) this.pending = null
    if (this.pending === 'pick' && (s.phase !== 'draft' || s.draft?.picker !== this.you)) this.pending = null
  }

  retry () { this.tries = 0; this.error = null; this.link = 'connecting'; this.connect() }

  private send (it: Intent): boolean {
    const ws = this.ws
    if (!ws || ws.readyState !== WebSocket.OPEN) return false
    const frame = encodeIntent(it)
    ws.send(frame)
    if (this.sent.length < SENT_CAP) this.sent.push(frame)
    return true
  }

  ready () { if (this.pending) return; this.error = null; if (this.send({ t: 'ready' })) this.pending = 'ready' }
  pick (option: number | null) { if (this.pending) return; this.error = null; if (this.send({ t: 'pick', option })) this.pending = 'pick' }
  signal (code: string) { this.send({ t: 'signal', code }) }

  /** The engine fired one of its weapons: strike the room's shared enemies with a room weapon. */
  engineFired (key: string) {
    this.fires++
    const now = Date.now()
    const it = chooseHit(this.state, this.you, key, now, this.lastSent, this.cdMs, this.focus)
    if (it && it.t === 'hit' && this.send(it)) { this.lastSent[it.weapon] = now; this.hits++ }
  }

  close () { this.closedByUs = true; this.ws?.close() }
}
