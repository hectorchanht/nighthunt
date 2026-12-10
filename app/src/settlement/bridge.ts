// Engine seam for the 結算 settlement screen. The hosted prototype engine stays byte-identical (the
// gates assert its md5), so the seam is runtime, not a source edit: showEnd is a top-level function
// declaration in the engine's classic script, i.e. a writable property of window, and every engine
// call site (finish / bank-night / Enter key / end timer) looks it up by name at call time. The
// wrapper runs the engine's own showEnd first — it keeps all logic (recordRun, share code, records,
// its own DOM writes) — then hands the shell a snapshot read from the engine's state.
// If the seam is missing the shell does NOT take the screen over: the engine's own grid stays
// visible and the failure is reported (no silent breakage).
import type { EngineView } from './model'

// Global lexical bindings of the classic engine script (let G, const NUM_COL …) are not window
// properties; a Function body runs in global scope and can see them.
const peek = new Function(`return {
  G: typeof G !== "undefined" ? G : undefined,
  fmtTime: typeof fmtTime === "function" ? fmtTime : undefined,
  tideAvg: typeof tideAvg === "function" ? tideAvg : undefined,
  iconSvg: typeof iconSvg === "function" ? iconSvg : undefined,
  NUM_COL: typeof NUM_COL !== "undefined" ? NUM_COL : undefined,
}`) as () => Partial<EngineView>

export function engineView(): EngineView {
  const v = peek()
  const missing = (['G', 'fmtTime', 'tideAvg', 'iconSvg', 'NUM_COL'] as const).filter(k => v[k] === undefined || (k !== 'G' && v[k] === null)) // G is null until the first run
  if (missing.length) throw new Error('settlement seam: engine globals missing — ' + missing.join(', '))
  return v as EngineView
}

type ShowEnd = ((...a: unknown[]) => unknown) & { __nhSettlement?: true }

/** Wrap the engine's showEnd. Returns null on success, or the reason the seam is unavailable. */
export function hookShowEnd(onEnd: () => void, onFail: (e: unknown) => void, w: { showEnd?: ShowEnd } = window as never): string | null {
  const orig = w.showEnd
  if (typeof orig !== 'function') return 'engine showEnd not found'
  if (orig.__nhSettlement) return null
  try { engineView() } catch (e) { return (e as Error).message }
  const wrapped: ShowEnd = function (this: unknown, ...args: unknown[]) {
    // finally: the engine's showEnd can throw part-way (2026-12-10: WAVE-122 left a malformed WAVE_TABLE
    // pool entry, renderMenu throws inside recordRun, so the engine never writes its grid). The run's
    // numbers in G are still right — render them, and let the engine's error propagate unchanged.
    try { return orig.apply(this, args) } finally {
      try { onEnd() } catch (e) { onFail(e) } // a shell failure never breaks the engine's own end flow
    }
  }
  wrapped.__nhSettlement = true
  w.showEnd = wrapped
  return null
}
