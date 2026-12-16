// Svelte shell entry. Runs after the hosted prototype engine (module scripts are deferred, the
// engine is a classic script in the prototype's own slot), mounts the shell into #nh-shell and
// publishes window.__nhClient so gates can prove they ran on the Svelte build, not the prototype.
import { mount } from 'svelte'
import App from './shell/App.svelte'
import meta from './host-meta.json'
import type { WorldBoot } from './world/renderer'
import { mountSettlement, type SettlementStatus } from './settlement/mount.svelte'
import { mountCoop, type CoopStatus } from './coop/mount.svelte'
import { mountStatusIcons, type StatusReport } from './status/apply'
import { STATUS } from './status/table'
import { mountFx, type FxStatus } from './fx/mount'
import { mountChrome, type ChromeStatus } from './chrome/mount'
import './status/status.css'

export interface NhClient {
  shell: 'svelte'
  build: string
  protoMd5: string
  engineMd5: string
  engine: string
  engineRenderer: string
  world: Omit<WorldBoot<unknown>, 'renderer'> | null
  /** 結算 settlement: native Svelte grid (strangler slice 2) or the engine's own (seam missing) */
  settlement: SettlementStatus | null
  /** icon status mapping: one glyph per state on every status-bearing control (src/status/table.ts) */
  status: StatusReport | null
  /** 組隊 co-op: ?room=<signed token>&coop=<room server> (slice 2 client seam); inactive = solo */
  coop: CoopStatus | null
  /** pixelfx attack effects: cast / hit / kill / skill / hurt over the engine world (src/fx/) */
  fx: FxStatus | null
  /** Dawn game chrome (design lint T21): shared header + footer tabs on #stage (src/chrome/); null = still loading */
  chrome: ChromeStatus | null
}

const w = window as unknown as { PIXI?: { VERSION?: string }; __nhClient?: NhClient }
const client: NhClient = {
  shell: 'svelte',
  build: meta.buildId,
  protoMd5: meta.protoMd5,
  engineMd5: meta.engineMd5,
  engine: meta.engine,
  engineRenderer: w.PIXI?.VERSION ? 'pixi ' + w.PIXI.VERSION : 'pending',
  world: null,
  settlement: null,
  status: null,
  coop: null,
  fx: null,
  chrome: null,
}
w.__nhClient = client

const debug = new URLSearchParams(location.search).has('nhdebug')
const target = document.getElementById('nh-shell')
if (!target) throw new Error('nh-shell mount point missing — host generator out of sync')
mount(App, { target, props: { client, debug } })
client.settlement = mountSettlement()
client.coop = mountCoop()
client.status = mountStatusIcons(STATUS)
client.fx = mountFx()
mountChrome().then(st => { client.chrome = st })
