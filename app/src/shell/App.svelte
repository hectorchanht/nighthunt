<script lang="ts">
  // Svelte UI shell — strangler slice 1. The prototype engine still owns every screen; this layer
  // owns the client identity and (behind ?nhdebug) the Pixi v8 world-layer probe + build chip that
  // real-device acceptance reads. Later slices move screens here one by one, each behind the gate.
  import { fade } from 'svelte/transition'
  import { bootWorld, pixiDeps } from '../world/renderer'
  import type { NhClient } from '../main'

  let { client, debug }: { client: NhClient; debug: boolean } = $props()
  let world = $state<NhClient['world']>(null)
  let engineRenderer = $state("pending")

  $effect(() => {
    if (!debug) return
    let cancelled = false
    const run = async () => {
      const deps = await pixiDeps()
      const boot = await bootWorld(['webgl', 'canvas'], deps)
      if (boot.renderer) deps.destroy(boot.renderer)
      if (cancelled) return
      world = { kind: boot.kind, attempts: boot.attempts }
      client.world = world
    }
    const id = setTimeout(run, 1500)
    const poll = setInterval(() => {
      const v = (window as unknown as { PIXI?: { VERSION?: string } }).PIXI?.VERSION
      engineRenderer = v ? 'pixi ' + v : 'canvas2d / loading'
      client.engineRenderer = engineRenderer
    }, 1000)
    return () => { cancelled = true; clearTimeout(id); clearInterval(poll) }
  })
</script>

{#if debug}
  <aside class="chip" transition:fade={{ duration: 160 }} aria-label="build info">
    <span class="dot" class:ok={world?.kind === 'webgl' || world?.kind === 'webgpu'} class:warn={world?.kind === 'canvas'} class:bad={world?.kind === 'none'}></span>
    <b>{client.build}</b>
    <span>eng {client.engineMd5.slice(0, 8)}</span>
    <span>{engineRenderer}</span>
    <span>v8 {world ? world.kind : '…'}</span>
  </aside>
{/if}

<style>
  .chip {
    position: fixed; left: max(8px, env(safe-area-inset-left)); bottom: max(8px, env(safe-area-inset-bottom));
    z-index: 2147483000; pointer-events: none;
    display: flex; gap: 6px; align-items: center; flex-wrap: wrap; max-width: calc(100vw - 16px);
    padding: 4px 8px; border-radius: 6px; border: 1px solid #6e5327;
    background: rgb(23 19 16 / 0.86); color: #e0b56a;
    font: 11px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .dot { width: 8px; height: 8px; border-radius: 50%; border: 1px dashed #b08a4a; }
  .dot.ok { background: #3ec98f; border-style: solid; border-color: #7df0bb; }
  .dot.warn { background: #e0b56a; border-style: solid; }
  .dot.bad { background: #d9534f; border-style: double; }
</style>
