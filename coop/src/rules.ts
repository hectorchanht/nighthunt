// Co-op slice 1 rules. Every number here is a PRINTED MULTIPLIER or count on the
// prototype's canon values (canon.gen.json, extracted from play/index.html + the play/nh-*.js bundles it loads) —
// the shared-numbers doctrine: a game's tuning is a declared multiplier, never a
// private copy of the table. GET /api/coop/rules prints all of it.
import canon from './canon.gen.json';

export const CANON = canon as {
  source: string[]; md5: string; files: Record<string, string>;
  shop: { priceInflation: number };
  weapons: Record<string, { name: string; en: string; glyph: string; dmg: number; cd: number; price: number }>;
  monsters: Record<string, { name: string; en: string; element: string; hp: number; dmg: number; armor: number; jade: number; score: number; boss: boolean; behaviour: string | null }>;
};

export interface WaveDef { roster: string[]; count: number; boss?: string }
export interface StageDef { id: 'wave' | 'lair'; name: string; waves: WaveDef[] }

// One wave-mode stage + one lair-boss stage (amendment 2026-11-29: first co-op slice).
export const STAGES: Record<'wave' | 'lair', StageDef> = {
  wave: {
    id: 'wave', name: '崑崙夜獵',
    waves: [
      { roster: ['qiongqi', 'bifang', 'dijiang'], count: 6 },
      { roster: ['qiongqi', 'jiuwei', 'xuangui'], count: 7 },
      { roster: ['yingzhao', 'fenghuang', 'xingtian'], count: 6 },
      { roster: ['qiongqi', 'bifang'], count: 4, boss: 'luwu' },
    ],
  },
  lair: {
    id: 'lair', name: '開明獸巢',
    waves: [
      { roster: ['xingtian', 'jiuwei', 'fenghuang'], count: 6 },
      { roster: ['yingzhao', 'xuangui'], count: 4, boss: 'kaiming' },
    ],
  },
};

// Party scaling for 2/3/5 (solo-possible-but-hard; complementarity is what scaling rewards).
export const HP_SCALE: Record<number, number> = { 1: 1, 2: 1.6, 3: 2.2, 5: 3.4 };
export const COUNT_SCALE: Record<number, number> = { 1: 1, 2: 1.5, 3: 2, 5: 3 };

// Draft: weapon pool offered between waves (the prototype's ten launch weapons).
export const DRAFT_POOL = ['sword', 'bow', 'talisman', 'ice', 'thunder', 'spear', 'fan', 'hammer', 'bell', 'dart'];
export const START_WEAPON = 'sword';
export const MAX_WEAPONS = 6;            // Brotato skeleton: up to 6 weapons
export const TIER_DMG = [1, 1.5, 2.1, 3]; // tier I..IV damage multiplier on canon dmg
export const DRAFT_OFFERS = 3;

// Anti-cheat: a hit is accepted only if the weapon's canon cooldown has elapsed (minus jitter).
export const CD_JITTER = 0.15;

// Shared jade pool: a co-op wave has far fewer (but tougher) beasts than a solo wave,
// so each kill pays canon jade × this printed multiplier into the party pool.
export const JADE_MULT = 5;

// Per-player drops (no loot rolling against friends — every player rolls their own table).
export const FRAGMENT_CHANCE = 0.25;     // 碎片 per kill, rolled per player
export const FRAGMENT_BOSS = 3;          // every player on a boss kill

// Preset signals only in-run (no open chat in rooms).
export const SIGNALS = ['go', 'help', 'boss', 'thanks', 'wait'] as const;

export interface Timings { waveMs: number; draftTurnMs: number; aiTickMs: number; lobbyIdleMs: number }
export const DEFAULT_TIMINGS: Timings = { waveMs: 60_000, draftTurnMs: 15_000, aiTickMs: 500, lobbyIdleMs: 30 * 60_000 };

export function priceAt(weapon: string, wave: number): number {
  const w = CANON.weapons[weapon];
  return Math.round(w.price * (1 + CANON.shop.priceInflation * (wave + 1)));
}

export function printedRules() {
  return {
    canon: { source: CANON.source, md5: CANON.md5 },
    stages: STAGES, hpScale: HP_SCALE, countScale: COUNT_SCALE,
    draftPool: DRAFT_POOL.map((id) => ({ id, ...CANON.weapons[id] })), startWeapon: START_WEAPON,
    maxWeapons: MAX_WEAPONS, tierDmg: TIER_DMG, draftOffers: DRAFT_OFFERS,
    cdJitter: CD_JITTER, jadeMult: JADE_MULT, fragmentChance: FRAGMENT_CHANCE, fragmentBoss: FRAGMENT_BOSS,
    priceInflation: CANON.shop.priceInflation, signals: SIGNALS,
  };
}

// Every id the rules name must exist in canon — checked by tests and at worker start.
export function rulesAudit(): string[] {
  const bad: string[] = [];
  for (const st of Object.values(STAGES)) for (const w of st.waves) {
    for (const id of w.roster) if (!CANON.monsters[id]) bad.push(`stage ${st.id}: monster ${id} not in canon`);
    if (w.boss && !CANON.monsters[w.boss]?.boss) bad.push(`stage ${st.id}: boss ${w.boss} not a canon boss`);
  }
  for (const id of [...DRAFT_POOL, START_WEAPON]) if (!CANON.weapons[id]) bad.push(`weapon ${id} not in canon`);
  return bad;
}
