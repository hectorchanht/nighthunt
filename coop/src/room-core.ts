// Pure, deterministic co-op room state machine. No I/O, time passed in.
// The Durable Object (worker.ts) owns persistence, sockets and alarms; this file
// owns every rule. Server-authoritative: clients send intents (hit / pick / ready),
// never numbers — damage, drops and jade are computed here from canon.
import type { RoomConfig } from './sign';
import {
  CANON, STAGES, HP_SCALE, COUNT_SCALE, DRAFT_POOL, START_WEAPON, MAX_WEAPONS, TIER_DMG,
  DRAFT_OFFERS, CD_JITTER, JADE_MULT, FRAGMENT_CHANCE, FRAGMENT_BOSS, SIGNALS, priceAt, type Timings,
} from './rules';

export type Phase = 'lobby' | 'wave' | 'draft' | 'summary';

export interface OwnedWeapon { id: string; tier: number }
export interface Seat {
  idx: number; name: string; key: string;
  connected: boolean; ai: boolean; ready: boolean;
  weapons: OwnedWeapon[]; lastFire: Record<string, number>;
  kills: number; damage: number; fragments: number;
}
export interface Enemy { id: number; kind: string; hp: number; maxHp: number; boss: boolean }
export interface Offer { kind: 'new' | 'tier'; weapon: string; cost: number }
export interface Draft { order: number[]; turn: number; offers: Record<number, Offer[]>; picks: Record<number, Offer | null> }
export interface Summary {
  result: 'clear' | 'fail'; stage: string; wavesCleared: number; wavesTotal: number;
  pool: number; hpScale: number; countScale: number;
  seats: { idx: number; name: string; ai: boolean; kills: number; damage: number; fragments: number; weapons: OwnedWeapon[] }[];
}
export interface RoomState {
  cfg: RoomConfig; phase: Phase; wave: number; enemies: Enemy[]; nextEnemyId: number;
  pool: number; deadline: number | null; draft: Draft | null; seats: Seat[];
  rngCount: number; summary: Summary | null; version: number;
}

export type Intent =
  | { t: 'ready' }
  | { t: 'hit'; enemy: number; weapon: string }
  | { t: 'pick'; option: number | null }
  | { t: 'signal'; code: string };

export type Outcome = { ok: true; event?: { t: 'signal'; seat: number; code: string } } | { ok: false; code: string };

// ---- deterministic RNG: mulberry32 over (seed, counter) ----
function rand(s: RoomState): number {
  let t = (s.cfg.seed + 0x6d2b79f5 * ++s.rngCount) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function newRoom(cfg: RoomConfig): RoomState {
  return { cfg, phase: 'lobby', wave: 0, enemies: [], nextEnemyId: 1, pool: 0, deadline: null, draft: null, seats: [], rngCount: 0, summary: null, version: 0 };
}

const stageOf = (s: RoomState) => STAGES[s.cfg.stage];

/** Seat a player (new) or reclaim a seat with its key (reconnect: the 助戰 AI hands back). */
export function join(s: RoomState, name: string, key: string | null, newKey: () => string): { ok: true; seat: Seat; rejoined: boolean } | { ok: false; code: string } {
  if (key) {
    const seat = s.seats.find((x) => x.key === key);
    if (!seat) return { ok: false, code: 'bad_seat_key' };
    seat.connected = true; seat.ai = false; s.version++;
    return { ok: true, seat, rejoined: true };
  }
  if (s.phase !== 'lobby') return { ok: false, code: 'run_in_progress' };
  if (s.seats.length >= s.cfg.size) return { ok: false, code: 'room_full' };
  const clean = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || `獵手${s.seats.length + 1}`;
  const seat: Seat = {
    idx: s.seats.length, name: clean, key: newKey(), connected: true, ai: false, ready: false,
    weapons: [{ id: START_WEAPON, tier: 1 }], lastFire: {}, kills: 0, damage: 0, fragments: 0,
  };
  s.seats.push(seat); s.version++;
  return { ok: true, seat, rejoined: false };
}

/** Socket closed: in lobby the seat frees up; mid-run the 助戰 AI takes over that hunter. */
export function leave(s: RoomState, idx: number, now: number, t: Timings): void {
  const seat = s.seats[idx];
  if (!seat) return;
  if (s.phase === 'lobby') {
    s.seats.splice(idx, 1);
    s.seats.forEach((x, i) => (x.idx = i));
  } else if (s.phase !== 'summary') {
    seat.connected = false; seat.ai = true;
    if (s.phase === 'draft' && currentPicker(s) === idx) autoPick(s, idx, now, t);
  }
  s.version++;
}

export function apply(s: RoomState, idx: number, it: Intent, now: number, t: Timings): Outcome {
  const seat = s.seats[idx];
  if (!seat || seat.ai) return { ok: false, code: 'no_seat' };
  switch (it?.t) {
    case 'ready': {
      if (s.phase !== 'lobby') return { ok: false, code: 'wrong_phase' };
      seat.ready = true; s.version++;
      if (s.seats.length === s.cfg.size && s.seats.every((x) => x.ready)) startWave(s, now, t);
      return { ok: true };
    }
    case 'hit': return hit(s, seat, it.enemy, it.weapon, now, t);
    case 'pick': return pick(s, idx, it.option, now, t);
    case 'signal': {
      if (!(SIGNALS as readonly string[]).includes(it.code)) return { ok: false, code: 'bad_signal' };
      return { ok: true, event: { t: 'signal', seat: idx, code: it.code } };
    }
    default: return { ok: false, code: 'bad_intent' };
  }
}

function startWave(s: RoomState, now: number, t: Timings): void {
  const def = stageOf(s).waves[s.wave];
  const n = s.cfg.size;
  const hpMul = HP_SCALE[n];
  const count = Math.round(def.count * COUNT_SCALE[n]);
  s.enemies = [];
  for (let i = 0; i < count; i++) {
    const kind = def.roster[Math.floor(rand(s) * def.roster.length)];
    const hp = Math.round(CANON.monsters[kind].hp * hpMul);
    s.enemies.push({ id: s.nextEnemyId++, kind, hp, maxHp: hp, boss: false });
  }
  if (def.boss) {
    const hp = Math.round(CANON.monsters[def.boss].hp * hpMul);
    s.enemies.push({ id: s.nextEnemyId++, kind: def.boss, hp, maxHp: hp, boss: true });
  }
  for (const seat of s.seats) seat.lastFire = {};
  s.phase = 'wave'; s.draft = null; s.deadline = now + t.waveMs; s.version++;
}

export function weaponDamage(w: OwnedWeapon, armor: number): number {
  return Math.max(1, Math.round(CANON.weapons[w.id].dmg * TIER_DMG[w.tier - 1]) - armor);
}

function hit(s: RoomState, seat: Seat, enemyId: number, weaponId: string, now: number, _t: Timings): Outcome {
  if (s.phase !== 'wave') return { ok: false, code: 'wrong_phase' };
  const w = seat.weapons.find((x) => x.id === weaponId);
  if (!w) return { ok: false, code: 'weapon_not_owned' };
  const cdMs = CANON.weapons[w.id].cd * 1000 * (1 - CD_JITTER);
  const last = seat.lastFire[w.id];
  if (last !== undefined && now - last < cdMs) return { ok: false, code: 'cooldown' };
  const e = s.enemies.find((x) => x.id === enemyId && x.hp > 0);
  if (!e) return { ok: false, code: 'no_target' };
  seat.lastFire[w.id] = now;
  strike(s, seat, e, w);
  afterStrike(s, now, _t);
  return { ok: true };
}

function strike(s: RoomState, seat: Seat, e: Enemy, w: OwnedWeapon): void {
  const dmg = Math.min(e.hp, weaponDamage(w, CANON.monsters[e.kind].armor));
  e.hp -= dmg; seat.damage += dmg; s.version++;
  if (e.hp > 0) return;
  seat.kills++;
  s.pool += CANON.monsters[e.kind].jade * JADE_MULT;
  // Per-player drop tables: every seated hunter rolls their own — nobody rolls against a friend.
  for (const p of s.seats) {
    if (e.boss) p.fragments += FRAGMENT_BOSS;
    else if (rand(s) < FRAGMENT_CHANCE) p.fragments += 1;
  }
}

function afterStrike(s: RoomState, now: number, t: Timings): void {
  if (s.phase !== 'wave' || s.enemies.some((x) => x.hp > 0)) return;
  endWave(s, now, true, t);
}

function endWave(s: RoomState, now: number, cleared: boolean, t: Timings): void {
  const def = stageOf(s).waves[s.wave];
  const last = s.wave === stageOf(s).waves.length - 1;
  if (def.boss && !cleared) return finish(s, 'fail', s.wave);
  if (last) return finish(s, 'clear', s.wave + 1);
  s.enemies = [];
  startDraft(s, now, t);
}

// ---- alternating draft between waves (VS co-op shape): shared jade pool, personal builds ----
function startDraft(s: RoomState, now: number, t: Timings): void {
  const n = s.seats.length;
  const order = Array.from({ length: n }, (_, i) => (s.wave + i) % n);
  const offers: Record<number, Offer[]> = {};
  for (const idx of order) offers[idx] = makeOffers(s, s.seats[idx]);
  s.draft = { order, turn: 0, offers, picks: {} };
  s.phase = 'draft'; s.deadline = now + t.draftTurnMs; s.version++;
  const first = currentPicker(s)!;
  if (s.seats[first].ai) autoPick(s, first, now, t);
}

function makeOffers(s: RoomState, seat: Seat): Offer[] {
  const out: Offer[] = [];
  const pool = DRAFT_POOL.filter((id) => {
    const own = seat.weapons.find((w) => w.id === id);
    return own ? own.tier < TIER_DMG.length : seat.weapons.length < MAX_WEAPONS;
  });
  while (out.length < DRAFT_OFFERS && pool.length) {
    const id = pool.splice(Math.floor(rand(s) * pool.length), 1)[0];
    const own = seat.weapons.find((w) => w.id === id);
    out.push({ kind: own ? 'tier' : 'new', weapon: id, cost: priceAt(id, s.wave) });
  }
  return out;
}

export function currentPicker(s: RoomState): number | null {
  if (s.phase !== 'draft' || !s.draft) return null;
  return s.draft.order[s.draft.turn] ?? null;
}

function pick(s: RoomState, idx: number, option: number | null, now: number, t: Timings): Outcome {
  if (s.phase !== 'draft' || !s.draft) return { ok: false, code: 'wrong_phase' };
  if (currentPicker(s) !== idx) return { ok: false, code: 'not_your_turn' };
  let chosen: Offer | null = null;
  if (option !== null) {
    if (!Number.isInteger(option)) return { ok: false, code: 'bad_option' };
    chosen = s.draft.offers[idx]?.[option] ?? null;
    if (!chosen) return { ok: false, code: 'bad_option' };
    if (s.pool < chosen.cost) return { ok: false, code: 'not_enough_jade' };
  }
  commitPick(s, idx, chosen, now, t);
  return { ok: true };
}

function commitPick(s: RoomState, idx: number, chosen: Offer | null, now: number, t: Timings): void {
  const d = s.draft!;
  const seat = s.seats[idx];
  if (chosen) {
    s.pool -= chosen.cost;
    const own = seat.weapons.find((w) => w.id === chosen.weapon);
    if (own) own.tier++; else seat.weapons.push({ id: chosen.weapon, tier: 1 });
  }
  d.picks[idx] = chosen;
  d.turn++;
  s.version++;
  if (d.turn >= d.order.length) { s.wave++; startWave(s, now, t); return; }
  s.deadline = now + t.draftTurnMs;
  const next = currentPicker(s)!;
  if (s.seats[next].ai) autoPick(s, next, now, t);
}

/** 助戰 AI / timeout pick: the first affordable offer, else skip. */
function autoPick(s: RoomState, idx: number, now: number, t: Timings): void {
  const offer = (s.draft?.offers[idx] ?? []).find((o) => o.cost <= s.pool) ?? null;
  commitPick(s, idx, offer, now, t);
}

/**
 * Advance time: wave timeout, draft turn timeout and the 助戰 AI firing for disconnected
 * hunters (canon cooldowns, lowest-hp target). Returns the next time tick() must run.
 */
export function tick(s: RoomState, now: number, t: Timings): number | null {
  if (s.phase === 'draft') {
    const who = currentPicker(s);
    if (who !== null && s.seats[who].ai) autoPick(s, who, now, t);
    else if (s.deadline !== null && now >= s.deadline && who !== null) autoPick(s, who, now, t);
  }
  if (s.phase === 'wave') {
    for (const seat of s.seats) {
      if (!seat.ai) continue;
      for (const w of seat.weapons) {
        if (s.phase !== 'wave') break;
        const last = seat.lastFire[w.id];
        if (last !== undefined && now - last < CANON.weapons[w.id].cd * 1000) continue;
        const target = s.enemies.filter((e) => e.hp > 0).sort((a, b) => a.hp - b.hp)[0];
        if (!target) break;
        seat.lastFire[w.id] = now;
        strike(s, seat, target, w);
        afterStrike(s, now, t);
      }
    }
    if (s.phase === 'wave' && s.deadline !== null && now >= s.deadline) endWave(s, now, false, t);
  }
  return nextWake(s, now, t);
}

export function nextWake(s: RoomState, now: number, t: Timings): number | null {
  if (s.phase === 'summary' || s.phase === 'lobby') return null;
  let at = s.deadline ?? Infinity;
  if (s.phase === 'wave' && s.seats.some((x) => x.ai)) at = Math.min(at, now + t.aiTickMs);
  return Number.isFinite(at) ? at : null;
}

function finish(s: RoomState, result: 'clear' | 'fail', wavesCleared: number): void {
  const n = s.cfg.size;
  s.phase = 'summary'; s.deadline = null; s.draft = null; s.enemies = [];
  s.summary = {
    result, stage: s.cfg.stage, wavesCleared, wavesTotal: stageOf(s).waves.length, pool: s.pool,
    hpScale: HP_SCALE[n], countScale: COUNT_SCALE[n],
    seats: s.seats.map((x) => ({ idx: x.idx, name: x.name, ai: x.ai, kills: x.kills, damage: x.damage, fragments: x.fragments, weapons: x.weapons.map((w) => ({ ...w })) })),
  };
  s.version++;
}

/** What every client sees — seat keys and fire timestamps never leave the server. */
export function publicState(s: RoomState) {
  return {
    room: s.cfg.room, size: s.cfg.size, stage: s.cfg.stage, phase: s.phase, wave: s.wave,
    wavesTotal: stageOf(s).waves.length, pool: s.pool, deadline: s.deadline, version: s.version,
    enemies: s.enemies.filter((e) => e.hp > 0).map((e) => ({ id: e.id, kind: e.kind, hp: e.hp, maxHp: e.maxHp, boss: e.boss })),
    seats: s.seats.map((x) => ({ idx: x.idx, name: x.name, connected: x.connected, ai: x.ai, ready: x.ready, weapons: x.weapons, kills: x.kills, damage: x.damage, fragments: x.fragments })),
    draft: s.draft ? { order: s.draft.order, turn: s.draft.turn, picker: currentPicker(s), offers: s.draft.offers, picks: s.draft.picks } : null,
    summary: s.summary,
  };
}
