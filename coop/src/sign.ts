// Room link = URL state, server-signed (Hector 2026-11-29 21:55, security requirement).
// token = base64url(JSON config) + "." + base64url(HMAC-SHA256(secret, body)).
// A tampered token never verifies; the Durable Object re-checks it against the
// config it stored at first join, so even a valid token for another room is refused.

export interface RoomConfig {
  v: 1;
  room: string;            // room id (Durable Object name)
  size: 2 | 3 | 5;         // party size (2/3/5 per Hector; 3 = canonical cell)
  stage: 'wave' | 'lair';  // wave-mode stage or lair-boss stage
  seed: number;            // uint32, drives every server roll
  exp: number;             // epoch ms after which the link is dead
}

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function unb64url(s: string): Uint8Array {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function key(secret: string): Promise<CryptoKey> {
  if (!secret || secret.length < 16) throw new Error('ROOM_SECRET missing or shorter than 16 chars');
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signRoom(cfg: RoomConfig, secret: string): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(cfg)));
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(body)));
  return `${body}.${b64url(mac)}`;
}

export type VerifyResult = { ok: true; cfg: RoomConfig } | { ok: false; code: 'malformed' | 'bad_signature' | 'invalid_config' | 'expired' };

export async function verifyRoom(token: string, secret: string, now = Date.now()): Promise<VerifyResult> {
  if (typeof token !== 'string' || token.length > 2048) return { ok: false, code: 'malformed' };
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, code: 'malformed' };
  let mac: Uint8Array;
  try { mac = unb64url(parts[1]); } catch { return { ok: false, code: 'malformed' }; }
  const good = await crypto.subtle.verify('HMAC', await key(secret), mac, enc.encode(parts[0]));
  if (!good) return { ok: false, code: 'bad_signature' };
  let cfg: RoomConfig;
  try { cfg = JSON.parse(dec.decode(unb64url(parts[0]))); } catch { return { ok: false, code: 'malformed' }; }
  if (!validConfig(cfg)) return { ok: false, code: 'invalid_config' };
  if (cfg.exp < now) return { ok: false, code: 'expired' };
  return { ok: true, cfg };
}

export function validConfig(c: any): c is RoomConfig {
  return !!c && c.v === 1 && typeof c.room === 'string' && /^[a-z0-9]{8,32}$/.test(c.room)
    && [2, 3, 5].includes(c.size) && (c.stage === 'wave' || c.stage === 'lair')
    && Number.isInteger(c.seed) && c.seed >= 0 && c.seed <= 0xffffffff
    && Number.isFinite(c.exp);
}

export function sameConfig(a: RoomConfig, b: RoomConfig): boolean {
  return a.v === b.v && a.room === b.room && a.size === b.size && a.stage === b.stage && a.seed === b.seed && a.exp === b.exp;
}
