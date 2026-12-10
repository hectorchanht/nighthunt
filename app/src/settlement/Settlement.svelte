<script lang="ts">
  // 結算 settlement stat grid — first native Svelte screen (strangler slice 2). Lives inside the
  // engine's own #endOverlay plaque, so it shows and hides with the engine's overlay; the engine's
  // .stat-grid stays in the DOM (hidden) and keeps being written, so harness rows that read it hold.
  // 資訊表達法: icon + colour first, number pill second, oneLine label last. Count-up ≤ TOTAL_MS (1.5 s).
  import { countText, TOTAL_MS, type Snapshot } from './model'

  let { snap, seq, fmtTime, onSettled }: {
    snap: Snapshot | null
    seq: number
    fmtTime: (s: number) => string
    onSettled: (ms: number) => void
  } = $props()

  let elapsed = $state(Infinity)
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  $effect(() => {
    void seq
    if (!snap) return
    if (reduce) { elapsed = Infinity; onSettled(0); return }
    // frames draw the count; a timer guarantees the landing (a janky frame never stretches it past canon)
    const t0 = performance.now()
    elapsed = 0
    let raf = 0
    const tick = (now: number) => { elapsed = now - t0; raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    const done = setTimeout(() => { cancelAnimationFrame(raf); elapsed = Infinity; onSettled(performance.now() - t0) }, TOTAL_MS)
    return () => { cancelAnimationFrame(raf); clearTimeout(done) }
  })

  const settled = $derived(elapsed === Infinity)
</script>

{#if snap}
  <dl class="nh-settle" data-settled={settled ? '1' : '0'} aria-busy={!settled}>
    {#each snap.stats as s, i (s.key)}
      <div class="cell" data-stat={s.key} data-final={s.text} data-value={s.value ?? ''} style:--tone={s.colour}>
        <dt>{s.label}</dt>
        <dd>
          <span class="ico" aria-hidden="true">{@html s.iconHtml}</span>
          <b class="num nv">{settled ? s.text : countText(s, i, elapsed, { fmtTime })}</b>
        </dd>
      </div>
    {/each}
  </dl>
{/if}

<style>
  /* palette = the prototype's own tokens (--jade-hi, --jade-lo, --bronze-lo, --ink-dim) */
  .nh-settle {
    display: grid; grid-template-columns: 1fr 1fr; gap: .45rem; margin: .7rem 0;
  }
  .cell {
    display: flex; flex-direction: column; gap: .3rem; min-width: 0;
    background: #1a140d; border: 2px solid var(--bronze-lo, #6e5327); padding: .5rem;
  }
  dt {
    order: 2; margin: 0; font-size: .72rem; color: var(--ink-dim, #b8a888); letter-spacing: .1em;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  dd { order: 1; margin: 0; display: flex; align-items: center; justify-content: center; gap: .4rem; min-width: 0; }
  .ico { flex: 0 0 auto; display: inline-flex; color: var(--tone); }
  /* .nv = the engine's own "already-styled number" marker: its styleNumsIn() pass skips it, so the
     engine never rewrites these text nodes under Svelte */
  .num {
    min-width: 0; font-size: 1.3rem; font-weight: 900; color: var(--tone);
    background: #0d2b1e; border: 2px solid var(--jade-lo, #1e7d57); border-radius: 999px;
    padding: .05rem .8rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    font-variant-numeric: tabular-nums; text-decoration: none;
  }
  :global(#endOverlay.nh-native-settle > .plaque > .stat-grid) { display: none; }
</style>
