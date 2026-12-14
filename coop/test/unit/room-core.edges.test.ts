// room-core branches room-core.test.ts does not reach: determinism, lobby seat churn, phase guards,
// non-boss timeout, draft caps, scheduler (nextWake), and an all-AI room that must still end.
import { describe, it, expect } from 'vitest';
import { newRoom, join, leave, apply, tick, nextWake, publicState, currentPicker, type RoomState } from '../../src/room-core';
import { STAGES, MAX_WEAPONS, TIER_DMG, DRAFT_POOL, CANON, type Timings } from '../../src/rules';
import type { RoomConfig } from '../../src/sign';

const T: Timings = { waveMs: 60_000, draftTurnMs: 15_000, aiTickMs: 500, lobbyIdleMs: 60_000 };
let k = 0;
const key = () => `k${++k}`;
const cfg = (over: Partial<RoomConfig> = {}): RoomConfig => ({ v: 1, room: 'room0001abcd', size: 3, stage: 'wave', seed: 7, exp: 9e15, ...over });
function seated(over: Partial<RoomConfig> = {}) {
  const s = newRoom(cfg(over));
  for (let i = 0; i < s.cfg.size; i++) join(s, `p${i}`, null, key);
  return s;
}
const start = (s: RoomState, now = 0) => s.seats.forEach((x) => apply(s, x.idx, { t: 'ready' }, now, T));
const clearWave = (s: RoomState) => { for (const e of s.enemies) e.hp = 1; };
function killAll(s: RoomState, now: number) {
  // every live enemy at 1 hp; seat 0 sword-hits each one (cooldown reset between hits)
  clearWave(s);
  for (const e of [...s.enemies]) { s.seats[0].lastFire = {}; apply(s, 0, { t: 'hit', enemy: e.id, weapon: 'sword' }, now, T); }
}

describe('determinism: the seed is the whole roll', () => {
  it('same seed → identical rosters and drops; another seed → a different roster', () => {
    const roster = (seed: number) => { const s = seated({ seed }); start(s); return s.enemies.map((e) => e.kind).join(','); };
    expect(roster(7)).toBe(roster(7));
    const seeds = [1, 2, 3, 4, 5, 6, 8, 9].map(roster);
    expect(seeds.some((r) => r !== roster(7))).toBe(true);
  });
});

describe('lobby seat churn', () => {
  it('names are cleaned (control chars, angle brackets, 16-char cap) and blank names get 獵手N', () => {
    const s = newRoom(cfg({ size: 5 }));
    const a = join(s, '<script>\u0007bob</script>', null, key);
    const b = join(s, '   ', null, key);
    const c = join(s, 'x'.repeat(40), null, key);
    expect(a.ok && a.seat.name).toBe('scriptbob/script');
    expect(b.ok && b.seat.name).toBe('獵手2');
    expect(c.ok && c.seat.name.length).toBe(16);
  });

  it('a lobby leave frees the seat and re-indexes the rest; the room can fill again and start', () => {
    const s = seated({ size: 3 });
    const keyOf2 = s.seats[2].key;
    leave(s, 1, 0, T);
    expect(s.seats.map((x) => x.idx)).toEqual([0, 1]);
    expect(s.seats[1].key).toBe(keyOf2);
    expect(s.seats.every((x) => !x.ai)).toBe(true);
    const r = join(s, 'new', null, key);
    expect(r.ok && r.seat.idx).toBe(2);
    start(s);
    expect(s.phase).toBe('wave');
  });

  it('the run starts only when the room is full and every seat is ready', () => {
    const s = newRoom(cfg({ size: 2 }));
    join(s, 'a', null, key);
    apply(s, 0, { t: 'ready' }, 0, T);
    expect(s.phase).toBe('lobby');
    join(s, 'b', null, key);
    expect(s.phase).toBe('lobby');
    apply(s, 1, { t: 'ready' }, 0, T);
    expect(s.phase).toBe('wave');
  });
});

describe('phase guards', () => {
  it('ready / hit / pick outside their phase → wrong_phase; unknown intent → bad_intent', () => {
    const s = seated({ size: 2 });
    expect(apply(s, 0, { t: 'hit', enemy: 1, weapon: 'sword' }, 0, T)).toEqual({ ok: false, code: 'wrong_phase' });
    expect(apply(s, 0, { t: 'pick', option: 0 }, 0, T)).toEqual({ ok: false, code: 'wrong_phase' });
    start(s);
    expect(apply(s, 0, { t: 'ready' }, 0, T)).toEqual({ ok: false, code: 'wrong_phase' });
    expect(apply(s, 0, { t: 'pick', option: 0 }, 0, T)).toEqual({ ok: false, code: 'wrong_phase' });
    expect(apply(s, 0, null as any, 0, T)).toEqual({ ok: false, code: 'bad_intent' });
    expect(apply(s, 0, { t: 'damage' } as any, 0, T)).toEqual({ ok: false, code: 'bad_intent' });
    expect(apply(s, 9, { t: 'ready' }, 0, T)).toEqual({ ok: false, code: 'no_seat' });
  });

  it('a dead or unknown enemy is no_target and costs no cooldown', () => {
    const s = seated({ size: 2 }); start(s);
    const e = s.enemies[0];
    e.hp = 0;
    expect(apply(s, 0, { t: 'hit', enemy: e.id, weapon: 'sword' }, 0, T)).toEqual({ ok: false, code: 'no_target' });
    expect(apply(s, 0, { t: 'hit', enemy: 99999, weapon: 'sword' }, 0, T)).toEqual({ ok: false, code: 'no_target' });
    expect(apply(s, 0, { t: 'hit', enemy: s.enemies[1].id, weapon: 'sword' }, 0, T).ok).toBe(true);
  });

  it('a non-integer draft option is bad_option', () => {
    const s = seated({ size: 2 }); start(s);
    killAll(s, 0);
    expect(s.phase).toBe('draft');
    const who = currentPicker(s)!;
    for (const option of [1.5, NaN, -0.5] as number[]) expect(apply(s, who, { t: 'pick', option }, 0, T)).toEqual({ ok: false, code: 'bad_option' });
  });

  it('signals: only the preset list, echoed with the sender seat', () => {
    const s = seated({ size: 2 });
    expect(apply(s, 1, { t: 'signal', code: 'boss' }, 0, T)).toEqual({ ok: true, event: { t: 'signal', seat: 1, code: 'boss' } });
    expect(apply(s, 1, { t: 'signal', code: 'hello' }, 0, T)).toEqual({ ok: false, code: 'bad_signal' });
  });
});

describe('wave timeout', () => {
  it('a non-boss wave timing out moves on to the draft (not a fail) and drops the leftovers', () => {
    const s = seated({ size: 2 }); start(s);
    expect(STAGES.wave.waves[0].boss).toBeUndefined();
    tick(s, T.waveMs + 1, T);
    expect(s.phase).toBe('draft');
    expect(s.summary).toBeNull();
    expect(s.enemies).toEqual([]);
  });
});

describe('draft caps', () => {
  it('never offers a 7th weapon or a tier past IV; a maxed hunter gets no offers and auto-skips', () => {
    const s = seated({ size: 2 }); start(s);
    const maxed = DRAFT_POOL.slice(0, MAX_WEAPONS).map((id) => ({ id, tier: TIER_DMG.length }));
    s.seats[0].weapons = maxed.map((w) => ({ ...w }));
    s.seats[1].weapons = DRAFT_POOL.slice(0, MAX_WEAPONS).map((id) => ({ id, tier: 1 }));
    killAll(s, 0);
    expect(s.phase).toBe('draft');
    const offers = s.draft!.offers;
    expect(offers[0]).toEqual([]);
    for (const o of offers[1]) {
      expect(o.kind).toBe('tier');
      expect(DRAFT_POOL.slice(0, MAX_WEAPONS)).toContain(o.weapon);
    }
    // seat 0 has nothing to buy: its timeout auto-pick is a skip and its build is unchanged
    s.pool = 1e9;
    while (s.phase === 'draft') tick(s, (s.deadline ?? 0) + 1, T);
    expect(s.seats[0].weapons).toEqual(maxed);
    expect(s.seats[1].weapons.length).toBe(MAX_WEAPONS);
    expect(s.seats[1].weapons.every((w) => w.tier <= TIER_DMG.length)).toBe(true);
  });
});

describe('scheduler', () => {
  it('nextWake: none in lobby / summary, the deadline in a human wave, the AI tick once a hunter drops', () => {
    const s = seated({ size: 2 });
    expect(nextWake(s, 0, T)).toBeNull();
    start(s, 1000);
    expect(nextWake(s, 1000, T)).toBe(1000 + T.waveMs);
    leave(s, 1, 2000, T);
    expect(nextWake(s, 2000, T)).toBe(2000 + T.aiTickMs);
    s.phase = 'summary';
    expect(nextWake(s, 2000, T)).toBeNull();
  });

  it('a disconnect after the summary does not flip the seat to AI', () => {
    const s = seated({ size: 2 }); start(s);
    s.phase = 'summary';
    leave(s, 0, 0, T);
    expect(s.seats[0].ai).toBe(false);
  });

  it('the current picker disconnecting hands the turn on at once', () => {
    const s = seated({ size: 3 }); start(s);
    killAll(s, 0);
    const who = currentPicker(s)!;
    leave(s, who, 0, T);
    expect(currentPicker(s)).not.toBe(who);
  });
});

describe('an all-AI room never stalls', () => {
  it('every hunter drops mid-run: ticking on nextWake alone ends the run, pool never negative', () => {
    for (const stage of ['wave', 'lair'] as const) {
      for (const size of [2, 3, 5] as const) {
        const s = seated({ size, stage, seed: 1234 + size });
        start(s);
        s.seats.forEach((x) => leave(s, x.idx, 0, T));
        let now = 0, steps = 0;
        while (s.phase !== 'summary' && steps++ < 20_000) {
          const at = nextWake(s, now, T);
          expect(at).not.toBeNull();
          now = at!;
          tick(s, now, T);
          expect(s.pool).toBeGreaterThanOrEqual(0);
        }
        expect(s.phase).toBe('summary');
        expect(['clear', 'fail']).toContain(s.summary!.result);
        expect(s.summary!.wavesTotal).toBe(STAGES[stage].waves.length);
      }
    }
  });

  it('AI fires at the lowest-hp live beast', () => {
    const s = seated({ size: 2 }); start(s);
    leave(s, 1, 0, T);
    s.seats[0].ai = true; // freeze seat 0 out of the way: make it AI too but with no weapons
    s.seats[0].weapons = [];
    const target = s.enemies[s.enemies.length - 1];
    target.hp = 1;
    tick(s, 0, T);
    expect(target.hp).toBe(0);
    expect(s.seats[1].kills).toBe(1);
  });
});

describe('publicState', () => {
  it('hides dead beasts, seat keys and fire timestamps', () => {
    const s = seated({ size: 2 }); start(s);
    apply(s, 0, { t: 'hit', enemy: s.enemies[0].id, weapon: 'sword' }, 0, T);
    s.enemies[1].hp = 0;
    const p = publicState(s);
    expect(p.enemies.find((e) => e.id === s.enemies[1].id)).toBeUndefined();
    const text = JSON.stringify(p);
    for (const seat of s.seats) expect(text).not.toContain(seat.key);
    expect(text).not.toContain('lastFire');
    expect(CANON.weapons.sword).toBeTruthy();
  });
});
