// Mounts the native settlement into the engine's #endOverlay plaque and hooks the engine's showEnd.
// Reports its state on window.__nhClient.settlement so gates and live-verify can prove which grid the
// player saw. Any failure leaves (or puts back) the engine's own grid: no silent breakage.
import { mount } from 'svelte'
import Settlement from './Settlement.svelte'
import { hookShowEnd, engineView } from './bridge'
import { snapshot, type Snapshot } from './model'

export interface SettlementStatus {
  native: boolean
  reason: string | null
  shows: number
  countUpMs: number | null
  last: Snapshot | null
}

export function mountSettlement(): SettlementStatus {
  const status: SettlementStatus = { native: false, reason: null, shows: 0, countUpMs: null, last: null }
  const fail = (why: string) => { status.native = false; status.reason = why; overlay?.classList.remove('nh-native-settle'); console.error('[nh settlement] ' + why + ' — engine grid kept') }

  const overlay = document.getElementById('endOverlay')
  const grid = overlay?.querySelector(':scope > .plaque > .stat-grid')
  if (!overlay || !grid) { fail('engine #endOverlay > .plaque > .stat-grid not found'); return status }

  const props = $state({
    snap: null as Snapshot | null,
    seq: 0,
    fmtTime: (s: number) => String(s),
    onSettled: (ms: number) => { status.countUpMs = Math.round(ms) },
  })
  const host = document.createElement('div')
  host.className = 'nh-settle-host'
  grid.before(host)
  mount(Settlement, { target: host, props })

  const why = hookShowEnd(() => {
    const e = engineView()
    const snap = snapshot(e)
    status.last = snap; status.shows++; status.countUpMs = null
    props.fmtTime = e.fmtTime
    props.snap = snap
    props.seq++
  }, err => fail('render failed: ' + String((err as Error)?.message || err)))
  if (why) { fail(why); return status }

  overlay.classList.add('nh-native-settle')
  status.native = true
  return status
}
