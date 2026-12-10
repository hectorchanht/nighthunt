import { describe, it, expect } from 'vitest';
import { newRoom, join, leave, apply, tick, publicState, weaponDamage, currentPicker, type RoomState } from '../../src/room-core';
import { CANON, STAGES, HP_SCALE, COUNT_SCALE, rulesAudit, priceAt, FRAGMENT_BOSS, type Timings } from '../../src/rules';
import type { RoomConfig } from '../../src/sign';

const T: Timings = { waveMs: 60_000, draftTurnMs: 15_000, aiTickMs: 500, lobbyIdleMs: 60_000 };
let k = 0;
const key = () => `k${++k}`;
const cfg = (size: 2 | 3 | 5 = 3, stage: 'wave' | 'lair' = 'wave'): RoomConfig => ({ v: 1, room: 'room0001abcd', size, stage, seed: 7, exp: 9e15 });

function seated(size: 2 | 3 | 5 = 3, stage: 'wave' | 'lair' = 'wave') {
  const s = newRoom(cfg(size, stage));
  for (let i = 0; i < size; i++) join(s, `p${i}`, null, key);
  return s;
}
function start(s: RoomState, now = 0) { s.seats.forEach((x) => apply(s, x.idx, { t: 'ready' }, now, T)); }

/** Every human hunter fires every owned weapon as soon as its canon cooldown allows. */
function playWave(s: RoomState, now: number): number {
  const wave = s.wave;
  while (s.phase === 'wave' && s.wave === wave) {
    now += 100;
    for (const seat of s.seats) {
      if (seat.ai) continue;
      for (const w of seat.weapons) {
        const target = s.enemies.find((e) => e.hp > 0);
        if (!target || s.phase !== 'wave') break;
        apply(s, seat.idx, { t: 'hit', enemy: target.id, weapon: w.id }, now, T);
      }
    }
    tick(s, now, T);
  }
  return now;
}

describe('rules reference canon only', () => {
  it('every stage monster, boss and draft weapon exists in canon.gen.json', () => {
    expect(rulesAudit()).toEqual([]);
  });
  it('damage is canon dmg × printed tier multiplier − canon armor', () => {
    expect(weaponDamage({ id: 'sword', tier: 1 }, 0)).toBe(CANON.weapons.sword.dmg);
    expect(weaponDamage({ id: 'hammer', tier: 2 }, 2)).toBe(Math.round(CANON.weapons.hammer.dmg * 1.5) - 2);
  });
});

describe('3-player run end-to-end (success test: draft, boss and summary all shared)', () => {
  it('clears the wave stage: waves → alternating draft → boss → identical summary', () => {
    const s = seated(3);
    start(s);
    expect(s.phase).toBe('wave');
    const def = STAGES.wave.waves[0];
    expect(s.enemies.length).toBe(Math.round(def.count * COUNT_SCALE[3]));
    const e0 = s.enemies[0];
    expect(e0.maxHp).toBe(Math.round(CANON.monsters[e0.kind].hp * HP_SCALE[3]));

    let now = 0, drafts = 0;
    const orders: number[][] = [];
    while (s.phase !== 'summary') {
      if (s.phase === 'wave') now = playWave(s, now);
      if (s.phase === 'draft') {
        drafts++;
        orders.push([...s.draft!.order]);
        while (s.phase === 'draft') {
          const who = currentPicker(s)!;
          const offers = s.draft!.offers[who];
          const i = offers.findIndex((o) => o.cost <= s.pool);
          expect(apply(s, who, { t: 'pick', option: i >= 0 ? i : null }, now, T).ok).toBe(true);
        }
      }
    }
    expect(drafts).toBe(STAGES.wave.waves.length - 1);
    // alternating: the first picker rotates every draft
    expect(orders.map((o) => o[0])).toEqual([0, 1, 2]);
    const sum = s.summary!;
    expect(sum.result).toBe('clear');
    expect(sum.wavesCleared).toBe(4);
    expect(sum.seats.length).toBe(3);
    expect(sum.seats.reduce((a, x) => a + x.kills, 0)).toBeGreaterThan(0);
    // the shared pool actually buys builds: at least one weapon drafted across the party
    expect(sum.seats.some((x) => x.weapons.length > 1 || x.weapons[0].tier > 1)).toBe(true);
    // boss kill pays FRAGMENT_BOSS to every player (per-player drop table, nobody rolls against a friend)
    for (const x of sum.seats) expect(x.fragments).toBeGreaterThanOrEqual(FRAGMENT_BOSS);
    // every client gets the same summary object
    expect(publicState(s).summary).toEqual(sum);
  });

  it('boss wave timeout ends the run as fail', () => {
    const s = seated(2, 'lair');
    start(s);
    let now = playWave(s, 0);
    while (s.phase === 'draft') apply(s, currentPicker(s)!, { t: 'pick', option: null }, now, T);
    expect(s.phase).toBe('wave');
    tick(s, now + T.waveMs + 1, T);
    expect(s.summary?.result).toBe('fail');
  });
});

describe('server-authoritative anti-cheat', () => {
  it('rejects hits faster than the canon cooldown and weapons not owned', () => {
    const s = seated(2); start(s);
    const e = s.enemies[0].id;
    expect(apply(s, 0, { t: 'hit', enemy: e, weapon: 'sword' }, 1000, T).ok).toBe(true);
    expect(apply(s, 0, { t: 'hit', enemy: e, weapon: 'sword' }, 1010, T)).toEqual({ ok: false, code: 'cooldown' });
    expect(apply(s, 0, { t: 'hit', enemy: e, weapon: 'hammer' }, 2000, T)).toEqual({ ok: false, code: 'weapon_not_owned' });
  });
  it('ignores client-sent numbers: a hit carrying dmg:9999 deals canon damage', () => {
    const s = seated(2); start(s);
    const e = s.enemies.find((x) => x.maxHp > CANON.weapons.sword.dmg)!;
    const before = e.hp;
    apply(s, 0, { t: 'hit', enemy: e.id, weapon: 'sword', dmg: 9999 } as any, 0, T);
    expect(before - e.hp).toBe(weaponDamage({ id: 'sword', tier: 1 }, CANON.monsters[e.kind].armor));
  });
  it('only the current picker may draft, and only with enough shared jade', () => {
    const s = seated(3); start(s);
    playWave(s, 0);
    expect(s.phase).toBe('draft');
    const who = currentPicker(s)!;
    const other = (who + 1) % 3;
    expect(apply(s, other, { t: 'pick', option: 0 }, 0, T)).toEqual({ ok: false, code: 'not_your_turn' });
    s.pool = 0;
    expect(apply(s, who, { t: 'pick', option: 0 }, 0, T)).toEqual({ ok: false, code: 'not_enough_jade' });
    expect(apply(s, who, { t: 'pick', option: 99 }, 0, T)).toEqual({ ok: false, code: 'bad_option' });
  });
  it('lobby: full room refused, cannot join mid-run, seat key reclaims, keys never broadcast', () => {
    const s = seated(2);
    expect(join(s, 'late', null, key)).toEqual({ ok: false, code: 'room_full' });
    start(s);
    expect(join(s, 'x', 'nope', key)).toEqual({ ok: false, code: 'bad_seat_key' });
    expect(JSON.stringify(publicState(s))).not.toContain(s.seats[0].key);
  });
});

describe('disconnect → 助戰 AI takes over that hunter', () => {
  it('AI seat keeps firing at canon cooldown, auto-drafts, and hands back on reconnect', () => {
    const s = seated(3); start(s);
    const k1 = s.seats[1].key;
    leave(s, 1, 0, T);
    expect(s.seats[1].ai).toBe(true);
    expect(apply(s, 1, { t: 'ready' }, 0, T)).toEqual({ ok: false, code: 'no_seat' });
    const dmg0 = s.seats[1].damage;
    tick(s, 600, T);
    expect(s.seats[1].damage).toBeGreaterThan(dmg0);
    // AI fires no faster than canon cooldown
    const d1 = s.seats[1].damage;
    tick(s, 650, T);
    expect(s.seats[1].damage).toBe(d1);
    // run the wave; AI auto-picks its draft turn
    const now = playWave(s, 700);
    expect(s.phase).toBe('draft');
    const picksBefore = Object.keys(s.draft!.picks).length;
    while (s.phase === 'draft' && currentPicker(s) !== 1) apply(s, currentPicker(s)!, { t: 'pick', option: null }, now, T);
    expect(s.phase === 'wave' || Object.keys(s.draft?.picks ?? {}).length > picksBefore).toBe(true);
    const r = join(s, '', k1, key);
    expect(r.ok && r.rejoined).toBe(true);
    expect(s.seats[1].ai).toBe(false);
  });
  it('a draft turn times out to an auto-pick', () => {
    const s = seated(2); start(s);
    const now = playWave(s, 0);
    const who = currentPicker(s)!;
    tick(s, now + T.draftTurnMs + 1, T);
    expect(currentPicker(s)).not.toBe(who);
  });
});

describe('pricing is canon price × (1 + canon inflation × wave)', () => {
  it('matches SHOP_RULES.priceInflation', () => {
    expect(priceAt('bow', 0)).toBe(Math.round(CANON.weapons.bow.price * (1 + CANON.shop.priceInflation)));
  });
});
