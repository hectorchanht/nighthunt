// Runtime half of the icon status mapping (table.ts). Every tick it reads each control's real state from
// the engine (global scope: G, SAVE, soundOn …) and writes data-nh-st / data-nh-si / data-nh-look; the
// glyph is drawn by status.css. The engine's own DOM and logic are untouched (strangler rule).
// A rule whose expression throws or returns a state the table does not know is reported in
// __nhClient.status.errors and on the console once — never swallowed (no silent breakage).
import type { StatusRule } from './table'

export interface StatusReport { rules: number; live: number; planned: number; marked: number; errors: string[] }

export type Classify = (el: Element) => unknown
export const compile = (r: StatusRule): Classify => new Function('el', 'return (' + r.state + ')') as Classify

export function applyOnce(rules: StatusRule[], fns: Classify[], root: ParentNode, report: StatusReport): void {
  let marked = 0
  rules.forEach((r, i) => {
    const els = r.all ? Array.from(root.querySelectorAll(r.sel)) : ([root.querySelector(r.sel)].filter(Boolean) as Element[])
    for (const el of els) {
      let st: unknown
      try { st = fns[i](el) } catch (e) { st = undefined; note(report, `${r.ctl}: ${(e as Error).message}`) }
      if (typeof st !== 'string' || !(st in r.icons)) { if (st !== undefined) note(report, `${r.ctl}: unknown state ${String(st)}`); continue }
      const h = el as HTMLElement, si = r.icons[st]
      if (h.dataset.nhSt !== st || h.dataset.nhSi !== si) { h.dataset.nhSt = st; h.dataset.nhSi = si; h.dataset.nhLook = r.look }
      marked++
    }
  })
  report.marked = marked
}

function note(report: StatusReport, msg: string): void {
  if (report.errors.includes(msg)) return
  report.errors.push(msg)
  console.error('[nh status icons]', msg)
}

export function mountStatusIcons(rules: StatusRule[], doc: Document = document, everyMs = 200): StatusReport {
  const fns = rules.map(compile)
  const report: StatusReport = { rules: rules.length, live: rules.filter(r => !r.planned).length, planned: rules.filter(r => r.planned).length, marked: 0, errors: [] }
  const tick = () => applyOnce(rules, fns, doc, report)
  tick()
  setInterval(tick, everyMs)
  // a tap changes state at once — repaint right after the engine's own click handler ran
  doc.addEventListener('click', () => setTimeout(tick, 0))
  return report
}
