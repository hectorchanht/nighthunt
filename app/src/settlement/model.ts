// 結算 settlement — strangler slice 2. Pure model: which engine numbers the settlement shows, how each
// is printed, and the count-up plan. Numbers are READ from the engine at showEnd time (one owner per
// fact: the prototype engine), never copied or recomputed here. Print formats mirror the engine's own
// showEnd() writes (#stWave … #stHordeKO); tools/settlement-seam.mjs fails if the two ever differ.
// Node-testable: no DOM, no engine globals — the engine is passed in as an EngineView.

/** The slice of the hosted engine this screen reads. Built by bridge.ts from the engine's globals. */
export interface EngineView {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  G: any
  fmtTime: (s: number) => string
  tideAvg: () => number | null
  iconSvg: (name: string, size?: number) => string
  NUM_COL: Record<string, string>
}

export interface StatDef {
  key: string
  /** id of the engine's own (now hidden) cell — the seam test compares against its text */
  engineId: string
  /** engine ICON_PATHS name — drawn by the engine's iconSvg, the one icon system */
  icon: string
  /** engine NUM_COL tone — the one colour table */
  tone: string
  /** oneLine label: short, no sentence (資訊表達法: icon → pill → text last) */
  label: string
  read: (e: EngineView) => number | null
  print: (n: number | null, e: EngineView) => string
}

const plain = (n: number | null) => String(n)

export const STATS: readonly StatDef[] = [
  { key: 'wave', engineId: 'stWave', icon: 'wave', tone: 'wave', label: '深入波次', read: e => e.G.wave, print: n => '第 ' + n + ' 波' },
  { key: 'kills', engineId: 'stKills', icon: 'skull', tone: 'dmg', label: '擊殺', read: e => e.G.kills, print: plain },
  { key: 'level', engineId: 'stLevel', icon: 'star', tone: 'level', label: '等級', read: e => e.G.player.level, print: n => 'Lv.' + n },
  { key: 'jade', engineId: 'stJade', icon: 'gem', tone: 'jade', label: '拾玉', read: e => e.G.totalJade, print: plain },
  { key: 'time', engineId: 'stTime', icon: 'tstop', tone: 'time', label: '存活時間', read: e => e.G.time, print: (n, e) => e.fmtTime(n ?? 0) },
  { key: 'combo', engineId: 'stCombo', icon: 'chain', tone: 'flame', label: '最高連斬', read: e => e.G.bestCombo, print: n => '×' + n },
  { key: 'tide', engineId: 'stTide', icon: 'pulse', tone: 'range', label: '潮壓', read: e => e.tideAvg(), print: n => (n === null ? '—' : n + ' 分') },
  { key: 'hordeKO', engineId: 'stHordeKO', icon: 'burst', tone: 'speed', label: '獸潮 KO', read: e => e.G.hordeKills || 0, print: plain },
]

export interface StatSnap {
  key: string
  engineId: string
  label: string
  value: number | null
  /** the final printed text — must equal the engine's own cell text */
  text: string
  iconHtml: string
  colour: string
}

export interface Snapshot {
  won: boolean
  stats: StatSnap[]
}

export function snapshot(e: EngineView): Snapshot {
  return {
    won: !!e.G.won,
    stats: STATS.map(d => {
      const value = d.read(e)
      return {
        key: d.key, engineId: d.engineId, label: d.label, value,
        text: d.print(value, e),
        iconHtml: e.iconSvg(d.icon, 18),
        colour: e.NUM_COL[d.tone] || '#d8c9a3',
      }
    }),
  }
}

// ---- count-up ----------------------------------------------------------------------------------
// Canon: the settlement is fully counted within 1.5 s. One authored moment: every stat counts with an
// exponential ease-out, staggered so the eye reads the grid in order; the last one lands by TOTAL_MS.
export const COUNT_MS = 900
export const STAGGER_MS = 50
export const TOTAL_MS = COUNT_MS + STAGGER_MS * (STATS.length - 1)

export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))

/** Text shown for stat i at elapsed ms. Reaches exactly the final text at the end, never overshoots. */
export function countText(s: StatSnap, i: number, elapsed: number, e: Pick<EngineView, 'fmtTime'>): string {
  const t = (elapsed - i * STAGGER_MS) / COUNT_MS
  if (t >= 1 || s.value === null || !Number.isFinite(s.value)) return s.text
  const def = STATS.find(d => d.key === s.key)
  if (!def) return s.text
  const k = Math.max(0, easeOutExpo(Math.max(0, t)))
  const v = s.key === 'time' ? s.value * k : Math.floor(s.value * k)
  return def.print(v, e as EngineView)
}
