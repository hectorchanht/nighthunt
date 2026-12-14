// Worker router + Durable Object entry, unit level (no workerd): the HTTP surface that decides who may
// create a room and who may enter one. `cloudflare:workers` is stubbed with a bare DurableObject base so
// worker.ts imports under Node; the DO's ctx/storage/sockets are in-memory fakes.
// e2e (test/e2e/run.mjs, wrangler dev) covers the real runtime; this file pins the refusal paths so a
// router edit that drops a check turns red without a browser or a local worker.
import { describe, it, expect, vi, beforeAll } from 'vitest';

vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    ctx: any; env: any;
    constructor(ctx: any, env: any) { this.ctx = ctx; this.env = env; }
  },
}));

import worker, { CoopRoom, type Env } from '../../src/worker';
import { signRoom, verifyRoom, type RoomConfig } from '../../src/sign';
import { CANON, rulesAudit } from '../../src/rules';

const SECRET = 'test-secret-0123456789abcdef';
const ORIGIN = 'https://coop.example.test';

// ---- fakes ----
class FakeSocket {
  sent: string[] = [];
  closed: { code: number; reason: string } | null = null;
  readyState = 1;
  att: unknown = null;
  send(s: string) { this.sent.push(s); }
  close(code: number, reason: string) { this.closed = { code, reason }; this.readyState = 3; }
  serializeAttachment(a: unknown) { this.att = a; }
  deserializeAttachment() { return this.att; }
  last() { return JSON.parse(this.sent[this.sent.length - 1]); }
  welcome() { return this.sent.map((x) => JSON.parse(x)).find((x) => x.t === 'welcome'); }
}

beforeAll(() => {
  (globalThis as any).WebSocketPair = class { 0 = new FakeSocket(); 1 = new FakeSocket(); };
  (globalThis as any).WebSocket ??= { OPEN: 1 };
  // Node's Response refuses status 101; the Workers runtime allows it for the upgrade reply.
  const Real = globalThis.Response;
  (globalThis as any).Response = class extends Real {
    constructor(body: any, init?: any) {
      if (init?.status === 101) { super(body, { ...init, status: 200 }); (this as any).upgraded = init.webSocket; }
      else super(body, init);
    }
  };
});

function fakeCtx() {
  const store = new Map<string, unknown>();
  const sockets: { ws: FakeSocket; tags: string[] }[] = [];
  const ctx = {
    alarm: null as number | null,
    store, sockets,
    blockConcurrencyWhile: (fn: () => Promise<void>) => fn(),
    storage: {
      get: async (k: string) => structuredClone(store.get(k)),
      put: async (k: string, v: unknown) => { store.set(k, structuredClone(v)); },
      setAlarm: async (t: number) => { ctx.alarm = t; },
      deleteAlarm: async () => { ctx.alarm = null; },
    },
    acceptWebSocket: (ws: FakeSocket, tags: string[]) => { sockets.push({ ws, tags }); },
    getWebSockets: (tag?: string) => sockets.filter((x) => !tag || x.tags.includes(tag)).map((x) => x.ws),
  };
  return ctx;
}

function fakeEnv(extra: Partial<Env> = {}) {
  const calls: { name: string; req: Request }[] = [];
  const env: any = {
    ROOM_SECRET: SECRET,
    ROOM: {
      idFromName: (name: string) => ({ name }),
      get: (id: { name: string }) => ({ fetch: async (req: Request) => { calls.push({ name: id.name, req }); return new Response('forwarded'); } }),
    },
    ...extra,
  };
  return { env: env as Env, calls };
}

const cfg = (over: Partial<RoomConfig> = {}): RoomConfig => ({ v: 1, room: 'roomabcd1234', size: 2, stage: 'wave', seed: 42, exp: Date.now() + 3600_000, ...over });
const wsReq = (token: string, extra = '') => new Request(`${ORIGIN}/api/coop/ws?room=${encodeURIComponent(token)}${extra}`, { headers: { upgrade: 'websocket' } });
const post = (body: string) => new Request(`${ORIGIN}/api/coop/rooms`, { method: 'POST', body, headers: { 'content-type': 'application/json' } });

describe('worker router', () => {
  it('OPTIONS answers CORS preflight for GET/POST only', async () => {
    const r = await worker.fetch(new Request(`${ORIGIN}/api/coop/rooms`, { method: 'OPTIONS' }), fakeEnv().env);
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-methods')).toBe('GET,POST');
  });

  it('health is ok only with a secret and a clean rules audit, and names the canon md5', async () => {
    const ok = await (await worker.fetch(new Request(`${ORIGIN}/api/coop/health`), fakeEnv().env)).json() as any;
    expect(rulesAudit()).toEqual([]);
    expect(ok).toMatchObject({ ok: true, secret: true, canon: { md5: CANON.md5 } });
    const noSecret = await (await worker.fetch(new Request(`${ORIGIN}/api/coop/health`), fakeEnv({ ROOM_SECRET: '' }).env)).json() as any;
    expect(noSecret.ok).toBe(false);
    expect(noSecret.secret).toBe(false);
  });

  it('rules prints the same canon numbers the room plays by', async () => {
    const r = await (await worker.fetch(new Request(`${ORIGIN}/api/coop/rules`), fakeEnv().env)).json() as any;
    expect(r.canon.md5).toBe(CANON.md5);
    expect(r.draftPool.map((w: any) => w.id)).toContain('sword');
  });

  it('room creation refuses bad JSON and anything but size 2/3/5 × stage wave/lair', async () => {
    const { env } = fakeEnv();
    expect(((await (await worker.fetch(post('{nope'), env)).json()) as any).code).toBe('bad_json');
    for (const body of [{ size: 4, stage: 'wave' }, { size: 3, stage: 'pvp' }, { size: 0 }, {}, { size: 3 }]) {
      const r = await worker.fetch(post(JSON.stringify(body)), env);
      expect(r.status).toBe(400);
      expect(((await r.json()) as any).code).toBe('bad_room_request');
    }
    expect((await worker.fetch(new Request(`${ORIGIN}/api/coop/rooms`), env)).status).toBe(404); // GET is not create
  });

  it('room creation returns a signed link that verifies, points at the play page and names this server', async () => {
    const { env } = fakeEnv({ PLAY_URL: 'https://play.example.test/next/' });
    const r = await worker.fetch(post(JSON.stringify({ size: 3, stage: 'lair' })), env);
    expect(r.status).toBe(200);
    const body = await r.json() as any;
    const v = await verifyRoom(body.token, SECRET);
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(v.cfg).toEqual(body.cfg);
      expect(v.cfg).toMatchObject({ v: 1, size: 3, stage: 'lair' });
      expect(v.cfg.room).toMatch(/^[a-z0-9]{8,32}$/);
      expect(v.cfg.exp - Date.now()).toBeGreaterThan(23 * 3600_000);
    }
    const link = new URL(body.link);
    expect(link.origin + link.pathname).toBe('https://play.example.test/next/');
    expect(link.searchParams.get('room')).toBe(body.token);
    expect(link.searchParams.get('coop')).toBe(ORIGIN);
  });

  it('two rooms never share an id', async () => {
    const { env } = fakeEnv();
    const ids = new Set<string>();
    for (let i = 0; i < 20; i++) ids.add(((await (await worker.fetch(post('{"size":2,"stage":"wave"}'), env)).json()) as any).cfg.room);
    expect(ids.size).toBe(20);
  });

  it('ws: non-upgrade → 426, tampered / expired / foreign-secret token → 403, never reaches a room', async () => {
    const { env, calls } = fakeEnv();
    const good = await signRoom(cfg(), SECRET);
    expect((await worker.fetch(new Request(`${ORIGIN}/api/coop/ws?room=${good}`), env)).status).toBe(426);
    const [body, mac] = good.split('.');
    const forged = Buffer.from(JSON.stringify({ ...cfg(), size: 5 })).toString('base64url') + '.' + mac;
    const expired = await signRoom(cfg({ exp: Date.now() - 1 }), SECRET);
    const foreign = await signRoom(cfg(), 'another-secret-0123456789');
    for (const [tok, code] of [[forged, 'bad_signature'], [expired, 'expired'], [foreign, 'bad_signature'], ['', 'malformed'], [body, 'malformed']] as const) {
      const r = await worker.fetch(wsReq(tok), env);
      expect(r.status).toBe(403);
      expect(((await r.json()) as any).code).toBe(code);
    }
    expect(calls).toEqual([]);
  });

  it('ws: a valid token is routed to the Durable Object named by its own room id', async () => {
    const { env, calls } = fakeEnv();
    const r = await worker.fetch(wsReq(await signRoom(cfg({ room: 'zzzz9999yyyy' }), SECRET)), env);
    expect(await r.text()).toBe('forwarded');
    expect(calls.map((c) => c.name)).toEqual(['zzzz9999yyyy']);
  });

  it('unknown paths → 404', async () => {
    expect((await worker.fetch(new Request(`${ORIGIN}/api/coop/admin`), fakeEnv().env)).status).toBe(404);
  });
});

describe('CoopRoom Durable Object', () => {
  async function room(env = fakeEnv().env) {
    const ctx = fakeCtx();
    const r = new CoopRoom(ctx as any, env);
    await Promise.resolve();
    return { r, ctx };
  }
  const joinAs = async (r: CoopRoom, token: string, extra = '') => r.fetch(wsReq(token, extra));
  const sockOf = (res: Response) => (res as any).upgraded as FakeSocket | undefined;
  const serverSock = (ctx: ReturnType<typeof fakeCtx>, i: number) => ctx.sockets[i].ws;

  it('re-verifies the token inside the room (tamper refused even if the Worker were bypassed)', async () => {
    const { r, ctx } = await room();
    const good = await signRoom(cfg(), SECRET);
    const forged = good.split('.')[0] + '.' + 'A'.repeat(43);
    expect((await joinAs(r, forged)).status).toBe(403);
    expect(ctx.store.size).toBe(0);
  });

  it('a validly signed link with a different config cannot enter a room born with another', async () => {
    const { r } = await room();
    expect(sockOf(await joinAs(r, await signRoom(cfg({ size: 2 }), SECRET), '&name=a'))).toBeTruthy();
    const other = await joinAs(r, await signRoom(cfg({ size: 5 }), SECRET), '&name=b');
    expect(other.status).toBe(403);
    expect(((await other.json()) as any).code).toBe('room_mismatch');
  });

  it('join persists state, welcomes with a seat key, and a full room answers 409', async () => {
    const { r, ctx } = await room();
    const tok = await signRoom(cfg({ size: 2 }), SECRET);
    await joinAs(r, tok, '&name=one');
    await joinAs(r, tok, '&name=two');
    const welcome = serverSock(ctx, 0).welcome();
    expect(welcome).toMatchObject({ t: 'welcome', seat: 0, rejoined: false });
    expect(typeof welcome.key).toBe('string');
    expect((ctx.store.get('state') as any).seats.map((x: any) => x.name)).toEqual(['one', 'two']);
    const third = await joinAs(r, tok, '&name=three');
    expect(third.status).toBe(409);
    expect(((await third.json()) as any).code).toBe('room_full');
  });

  it('a rejoin with the seat key closes the stale socket, and that close does not hand the seat to AI', async () => {
    const { r, ctx } = await room();
    const tok = await signRoom(cfg({ size: 2 }), SECRET);
    await joinAs(r, tok, '&name=one');
    await joinAs(r, tok, '&name=two');
    for (const i of [0, 1]) await r.webSocketMessage(serverSock(ctx, i) as any, JSON.stringify({ t: 'ready' }));
    expect((ctx.store.get('state') as any).phase).toBe('wave');
    const key = serverSock(ctx, 0).welcome().key;
    await joinAs(r, tok, `&seat=${encodeURIComponent(key)}`);
    const stale = serverSock(ctx, 0);
    expect(stale.closed).toEqual({ code: 4000, reason: 'replaced' });
    await r.webSocketClose(stale as any);
    const s = ctx.store.get('state') as any;
    expect(s.seats[0].ai).toBe(false);
    expect(s.seats[0].connected).toBe(true);
  });

  it('a real disconnect mid-run hands the seat to the 助戰 AI and arms the AI tick alarm', async () => {
    const { r, ctx } = await room();
    const tok = await signRoom(cfg({ size: 2 }), SECRET);
    await joinAs(r, tok, '&name=one');
    await joinAs(r, tok, '&name=two');
    for (const i of [0, 1]) await r.webSocketMessage(serverSock(ctx, i) as any, JSON.stringify({ t: 'ready' }));
    const before = Date.now();
    await r.webSocketClose(serverSock(ctx, 1) as any);
    expect((ctx.store.get('state') as any).seats[1].ai).toBe(true);
    expect(ctx.alarm).not.toBeNull();
    expect(ctx.alarm! - before).toBeLessThanOrEqual(500 + 50); // DEFAULT aiTickMs, not the 60 s wave deadline
  });

  it('oversized, binary and non-JSON frames are refused with an error, state untouched', async () => {
    const { r, ctx } = await room();
    await joinAs(r, await signRoom(cfg(), SECRET), '&name=one');
    const ws = serverSock(ctx, 0);
    const v0 = (ctx.store.get('state') as any).version;
    await r.webSocketMessage(ws as any, 'x'.repeat(1025));
    expect(ws.last()).toEqual({ t: 'err', code: 'bad_message' });
    await r.webSocketMessage(ws as any, new ArrayBuffer(4));
    expect(ws.last()).toEqual({ t: 'err', code: 'bad_message' });
    await r.webSocketMessage(ws as any, '{not json');
    expect(ws.last()).toEqual({ t: 'err', code: 'bad_json' });
    await r.webSocketMessage(ws as any, JSON.stringify({ t: 'damage', amount: 9999 }));
    expect(ws.last()).toEqual({ t: 'err', code: 'bad_intent' });
    expect((ctx.store.get('state') as any).version).toBe(v0);
  });

  it('a preset signal is broadcast to every hunter; free text is not', async () => {
    const { r, ctx } = await room();
    const tok = await signRoom(cfg({ size: 2 }), SECRET);
    await joinAs(r, tok, '&name=one');
    await joinAs(r, tok, '&name=two');
    await r.webSocketMessage(serverSock(ctx, 0) as any, JSON.stringify({ t: 'signal', code: 'help' }));
    expect(serverSock(ctx, 1).last()).toEqual({ t: 'signal', seat: 0, code: 'help' });
    await r.webSocketMessage(serverSock(ctx, 0) as any, JSON.stringify({ t: 'signal', code: 'buy gold at …' }));
    expect(serverSock(ctx, 0).last()).toEqual({ t: 'err', code: 'bad_signal' });
    expect(serverSock(ctx, 1).sent.some((x) => x.includes('buy gold'))).toBe(false);
  });

  it('state broadcasts carry each socket its own seat index and never a seat key', async () => {
    const { r, ctx } = await room();
    const tok = await signRoom(cfg({ size: 2 }), SECRET);
    await joinAs(r, tok, '&name=one');
    await joinAs(r, tok, '&name=two');
    const keys = [0, 1].map((i) => serverSock(ctx, i).welcome().key);
    const lastState = (i: number) => serverSock(ctx, i).sent.map((x) => JSON.parse(x)).filter((x) => x.t === 'state').pop();
    expect(lastState(0).you).toBe(0);
    expect(lastState(1).you).toBe(1);
    for (const i of [0, 1]) for (const k of keys) expect(JSON.stringify(lastState(i))).not.toContain(k);
  });

  it('a socket whose seat no longer exists is closed 4001', async () => {
    const { r, ctx } = await room();
    await joinAs(r, await signRoom(cfg(), SECRET), '&name=one');
    const ws = serverSock(ctx, 0);
    ws.att = { key: 'not-a-seat' };
    await r.webSocketMessage(ws as any, JSON.stringify({ t: 'ready' }));
    expect(ws.closed?.code).toBe(4001);
  });

  it('WAVE_MS / DRAFT_TURN_MS / AI_TICK_MS env overrides take effect; junk falls back to defaults', async () => {
    const run = async (extra: Partial<Env>) => {
      const { r, ctx } = await room(fakeEnv(extra).env);
      const tok = await signRoom(cfg({ size: 2 }), SECRET);
      await joinAs(r, tok, '&name=one');
      await joinAs(r, tok, '&name=two');
      const t0 = Date.now();
      for (const i of [0, 1]) await r.webSocketMessage(serverSock(ctx, i) as any, JSON.stringify({ t: 'ready' }));
      return (ctx.store.get('state') as any).deadline - t0;
    };
    const custom = await run({ WAVE_MS: '5000' });
    expect(custom).toBeGreaterThanOrEqual(5000);
    expect(custom).toBeLessThan(6000);
    for (const junk of ['abc', '-1', '0', '']) {
      const d = await run({ WAVE_MS: junk });
      expect(d).toBeGreaterThanOrEqual(60_000);
      expect(d).toBeLessThan(61_000);
    }
  });
});
