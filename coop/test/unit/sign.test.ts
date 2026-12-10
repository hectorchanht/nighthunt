import { describe, it, expect } from 'vitest';
import { signRoom, verifyRoom, b64url, sameConfig, type RoomConfig } from '../../src/sign';

const SECRET = 'test-secret-0123456789abcdef';
const cfg: RoomConfig = { v: 1, room: 'abcd1234efgh', size: 3, stage: 'wave', seed: 42, exp: Date.now() + 60_000 };

describe('signed room link (URL = state, server-validated)', () => {
  it('round-trips a valid token', async () => {
    const tok = await signRoom(cfg, SECRET);
    const r = await verifyRoom(tok, SECRET);
    expect(r.ok && sameConfig(r.cfg, cfg)).toBe(true);
  });
  it('rejects a tampered size (3 → 5) even with the original MAC', async () => {
    const tok = await signRoom(cfg, SECRET);
    const [, mac] = tok.split('.');
    const forged = b64url(new TextEncoder().encode(JSON.stringify({ ...cfg, size: 5 }))) + '.' + mac;
    expect(await verifyRoom(forged, SECRET)).toEqual({ ok: false, code: 'bad_signature' });
  });
  it('rejects a token signed with another secret', async () => {
    const tok = await signRoom(cfg, 'another-secret-0123456789');
    expect(await verifyRoom(tok, SECRET)).toEqual({ ok: false, code: 'bad_signature' });
  });
  it('rejects expired, malformed and invalid-config tokens', async () => {
    expect((await verifyRoom(await signRoom({ ...cfg, exp: 1 }, SECRET), SECRET)).ok).toBe(false);
    expect(await verifyRoom('garbage', SECRET)).toEqual({ ok: false, code: 'malformed' });
    const bad = await signRoom({ ...cfg, size: 4 as any }, SECRET);
    expect(await verifyRoom(bad, SECRET)).toEqual({ ok: false, code: 'invalid_config' });
  });
  it('refuses to sign with a short secret (no silent weak keys)', async () => {
    await expect(signRoom(cfg, 'short')).rejects.toThrow(/ROOM_SECRET/);
  });
});
