// 夜獵 co-op room server — Cloudflare Worker + Durable Object (one DO per room).
//   GET  /api/coop/health          canon md5 + rules audit (fails loud if rules name a missing canon id)
//   GET  /api/coop/rules           every printed number the server plays by
//   POST /api/coop/rooms           {size: 2|3|5, stage: "wave"|"lair"} → signed room link
//   GET  /api/coop/ws?room=<token>&name=<n>[&seat=<seatKey>]   WebSocket join / rejoin
// The token is verified in the Worker AND again in the Durable Object against the
// config stored at first join: a tampered link is refused, never given advantage.
import { DurableObject } from 'cloudflare:workers';
import { signRoom, verifyRoom, sameConfig, type RoomConfig } from './sign';
import { newRoom, join, leave, apply, tick, nextWake, publicState, type RoomState, type Intent } from './room-core';
import { printedRules, rulesAudit, CANON, DEFAULT_TIMINGS, type Timings } from './rules';

export interface Env {
  ROOM: DurableObjectNamespace<CoopRoom>;
  ROOM_SECRET: string;
  PLAY_ORIGIN?: string;
  /** full URL of the play page that reads ?room= (the Svelte client); default `${PLAY_ORIGIN}/play/` */
  PLAY_URL?: string;
  WAVE_MS?: string; DRAFT_TURN_MS?: string; AI_TICK_MS?: string;
}

const LINK_TTL_MS = 24 * 3600_000;
const MAX_MSG_BYTES = 1024;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' },
  });

function timings(env: Env): Timings {
  const n = (v: string | undefined, d: number) => (v && Number.isFinite(+v) && +v > 0 ? +v : d);
  return {
    waveMs: n(env.WAVE_MS, DEFAULT_TIMINGS.waveMs),
    draftTurnMs: n(env.DRAFT_TURN_MS, DEFAULT_TIMINGS.draftTurnMs),
    aiTickMs: n(env.AI_TICK_MS, DEFAULT_TIMINGS.aiTickMs),
    lobbyIdleMs: DEFAULT_TIMINGS.lobbyIdleMs,
  };
}

function randomRoomId(): string {
  const b = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(b, (x) => (x % 36).toString(36)).join('') + Date.now().toString(36).slice(-6);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type' } });
    }
    if (url.pathname === '/api/coop/health') {
      const audit = rulesAudit();
      return json({ ok: audit.length === 0 && !!env.ROOM_SECRET, canon: { source: CANON.source, md5: CANON.md5 }, audit, secret: !!env.ROOM_SECRET }, audit.length ? 500 : 200);
    }
    if (url.pathname === '/api/coop/rules') return json(printedRules());
    if (url.pathname === '/api/coop/rooms' && req.method === 'POST') {
      let body: any = {};
      try { body = await req.json(); } catch { return json({ ok: false, code: 'bad_json' }, 400); }
      const size = Number(body.size), stage = body.stage;
      if (![2, 3, 5].includes(size) || (stage !== 'wave' && stage !== 'lair')) return json({ ok: false, code: 'bad_room_request' }, 400);
      const cfg: RoomConfig = {
        v: 1, room: randomRoomId(), size: size as 2 | 3 | 5, stage,
        seed: crypto.getRandomValues(new Uint32Array(1))[0], exp: Date.now() + LINK_TTL_MS,
      };
      const token = await signRoom(cfg, env.ROOM_SECRET);
      const play = env.PLAY_URL || `${env.PLAY_ORIGIN || 'https://nighthunt.dawnstudio.app'}/play/`;
      // the link names this room server too (?coop=), so the client knows where to connect; the client
      // only accepts allow-listed hosts (app/src/coop/protocol.ts allowedBase)
      const link = `${play}?room=${encodeURIComponent(token)}&coop=${encodeURIComponent(url.origin)}`;
      return json({ ok: true, token, cfg, link, ws: `/api/coop/ws?room=${encodeURIComponent(token)}` });
    }
    if (url.pathname === '/api/coop/ws') {
      if (req.headers.get('upgrade') !== 'websocket') return json({ ok: false, code: 'expected_websocket' }, 426);
      const v = await verifyRoom(url.searchParams.get('room') || '', env.ROOM_SECRET);
      if (!v.ok) return json({ ok: false, code: v.code }, 403);
      return env.ROOM.get(env.ROOM.idFromName(v.cfg.room)).fetch(req);
    }
    return json({ ok: false, code: 'not_found' }, 404);
  },
};

export class CoopRoom extends DurableObject<Env> {
  private s: RoomState | null = null;
  private t: Timings;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.t = timings(env);
    ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get<RoomState>('state')) ?? null; });
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    // Re-validate in the room itself: signature, expiry, and the exact config this room was born with.
    const v = await verifyRoom(url.searchParams.get('room') || '', this.env.ROOM_SECRET);
    if (!v.ok) return json({ ok: false, code: v.code }, 403);
    if (this.s && !sameConfig(this.s.cfg, v.cfg)) return json({ ok: false, code: 'room_mismatch' }, 403);
    if (!this.s) this.s = newRoom(v.cfg);

    const r = join(this.s, url.searchParams.get('name') || '', url.searchParams.get('seat'), () => crypto.randomUUID());
    if (!r.ok) return json({ ok: false, code: r.code }, 409);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    // a rejoin replaces any stale socket still holding this seat
    for (const ws of this.ctx.getWebSockets(r.seat.key)) { try { ws.close(4000, 'replaced'); } catch {} }
    this.ctx.acceptWebSocket(server, [r.seat.key]);
    server.serializeAttachment({ key: r.seat.key });
    await this.commit();
    server.send(JSON.stringify({ t: 'welcome', seat: r.seat.idx, key: r.seat.key, rejoined: r.rejoined, state: publicState(this.s) }));
    return new Response(null, { status: 101, webSocket: client });
  }

  private seatOf(ws: WebSocket): number {
    const key = (ws.deserializeAttachment() as { key?: string } | null)?.key;
    return this.s?.seats.findIndex((x) => x.key === key) ?? -1;
  }

  async webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer): Promise<void> {
    if (!this.s) return;
    if (typeof msg !== 'string' || msg.length > MAX_MSG_BYTES) { ws.send(JSON.stringify({ t: 'err', code: 'bad_message' })); return; }
    let it: Intent;
    try { it = JSON.parse(msg); } catch { ws.send(JSON.stringify({ t: 'err', code: 'bad_json' })); return; }
    const idx = this.seatOf(ws);
    if (idx < 0) { ws.close(4001, 'no_seat'); return; }
    const before = this.s.version;
    const out = apply(this.s, idx, it, Date.now(), this.t);
    if (!out.ok) ws.send(JSON.stringify({ t: 'err', code: out.code }));
    if (out.ok && out.event) this.broadcastRaw(out.event);
    if (this.s.version !== before) await this.commit();
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    if (!this.s) return;
    const idx = this.seatOf(ws);
    // a socket replaced by a rejoin must not flip its seat back to AI
    const key = (ws.deserializeAttachment() as { key?: string } | null)?.key;
    const stillHeld = key ? this.ctx.getWebSockets(key).some((x) => x !== ws && x.readyState === WebSocket.OPEN) : false;
    if (idx >= 0 && !stillHeld) { leave(this.s, idx, Date.now(), this.t); await this.commit(); }
  }

  async webSocketError(ws: WebSocket): Promise<void> { return this.webSocketClose(ws); }

  async alarm(): Promise<void> {
    if (!this.s) return;
    tick(this.s, Date.now(), this.t);
    await this.commit();
  }

  /** Persist, schedule the next tick, and push the same state to every hunter. */
  private async commit(): Promise<void> {
    const s = this.s!;
    await this.ctx.storage.put('state', s);
    const wake = nextWake(s, Date.now(), this.t);
    if (wake !== null) await this.ctx.storage.setAlarm(Math.max(wake, Date.now() + 10));
    else await this.ctx.storage.deleteAlarm();
    const state = publicState(s);
    for (const ws of this.ctx.getWebSockets()) {
      const key = (ws.deserializeAttachment() as { key?: string } | null)?.key;
      const you = s.seats.findIndex((x) => x.key === key);
      try { ws.send(JSON.stringify({ t: 'state', you, state })); } catch {}
    }
  }

  private broadcastRaw(ev: unknown): void {
    const text = JSON.stringify(ev);
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(text); } catch {} }
  }
}
