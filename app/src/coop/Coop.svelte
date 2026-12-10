<script lang="ts">
  // 夜獵 co-op panel — the room's shared state over the hosted engine. Lobby (seats + ready), a slim
  // wave strip (shared beasts, party jade, timer; tap a beast to focus it), the alternating draft
  // turn, and the shared summary. Every number on it comes from the room server's state; names
  // come from the engine's own tables (WEAPONS / MONSTER_CORE), never a copy.
  import type { CoopRoom } from './room.svelte'
  import type { Names } from './mount.svelte'

  let { room, names }: { room: CoopRoom; names: Names } = $props()

  const SIGNAL_TEXT: Record<string, string> = { go: '上！', help: '救我', boss: '打首領', thanks: '多謝', wait: '等等' }
  const STAGE_TEXT: Record<string, string> = { wave: '崑崙夜獵', lair: '開明獸巢' }
  const ERR_TEXT: Record<string, string> = {
    room_full: '房間已滿，請另開一房。', run_in_progress: '此局已開打；只可用原裝置重返座位。',
    join_refused: '加入被拒：連結或已失效，請向房主索取新連結。', connection_lost: '連線中斷，自動重連失敗。',
    not_enough_jade: '隊伍玉石不足，揀另一件或略過。', not_your_turn: '未輪到你揀。', wrong_phase: '此刻不可此操作。',
    bad_room_link: '房間連結格式不對。', no_coop_server: '連結缺少伺服器位址。', coop_server_not_allowed: '連結指向未認可伺服器，已拒絕連線。',
  }

  let now = $state(Date.now())
  $effect(() => { const id = setInterval(() => (now = Date.now()), 250); return () => clearInterval(id) })

  const s = $derived(room.state)
  const me = $derived(s && room.you >= 0 ? s.seats[room.you] : null)
  const secs = $derived(s?.deadline ? Math.max(0, Math.ceil((s.deadline - now) / 1000)) : null)
  const myOffers = $derived(s?.draft ? (s.draft.offers[String(room.you)] ?? []) : [])
  const myTurn = $derived(!!s?.draft && s.draft.picker === room.you)
  let open = $state(true)
  let copied = $state(false)

  function seatState (x: { connected: boolean; ai: boolean; ready: boolean }) {
    if (x.ai) return { cls: 'ai', text: '助戰 AI' }
    if (!x.connected) return { cls: 'off', text: '離線' }
    if (s?.phase === 'lobby') return x.ready ? { cls: 'ready', text: '就緒' } : { cls: 'wait', text: '未就緒' }
    return { cls: 'in', text: '作戰中' }
  }
  async function copyLink () {
    try { await navigator.clipboard.writeText(location.href); copied = true; setTimeout(() => (copied = false), 1600) } catch { copied = false }
  }
  const tierText = (t: number) => ['', 'I', 'II', 'III', 'IV'][t] ?? String(t)
</script>

<section class="coop" class:wave={s?.phase === 'wave'} aria-label="組隊房間" data-phase={s?.phase ?? room.link} data-link={room.link}>
  {#if !s}
    <div class="plaque compact" aria-busy="true">
      <div class="skel title"></div>
      {#each [0, 1, 2] as i (i)}<div class="skel row"></div>{/each}
      {#if room.link === 'failed'}
        <p class="err" role="alert">{ERR_TEXT[room.error ?? ''] ?? '無法加入房間（' + room.error + '）'}</p>
        <button class="btn" onclick={() => room.retry()}>重新連線</button>
      {/if}
    </div>
  {:else if s.phase === 'wave'}
    <div class="strip">
      <header>
        <b>第 {s.wave + 1}/{s.wavesTotal} 波</b>
        <span class="jade" title="隊伍玉石">{@html names.icon('gem', 14)}<span class="n">{s.pool}</span></span>
        {#if secs !== null}<span class="timer" class:low={secs <= 10}><span class="n">{secs}</span>s</span>{/if}
        <button class="ghost" onclick={() => (open = !open)} aria-expanded={open} aria-label={open ? '收起獸群' : '展開獸群'}>{open ? '收' : '展'}</button>
      </header>
      {#if open}
        <ul class="beasts">
          {#each s.enemies as e (e.id)}
            <li>
              <button class="beast" class:boss={e.boss} class:focus={room.focus === e.id} data-enemy={e.id}
                onclick={() => (room.focus = room.focus === e.id ? null : e.id)} aria-pressed={room.focus === e.id}>
                <span class="nm">{names.monster(e.kind)}</span>
                <span class="bar"><i style:width="{(100 * e.hp) / e.maxHp}%"></i></span>
              </button>
            </li>
          {/each}
        </ul>
        <div class="signals" role="group" aria-label="預設訊號">
          {#each Object.entries(SIGNAL_TEXT) as [code, text] (code)}<button class="sig" onclick={() => room.signal(code)}>{text}</button>{/each}
        </div>
      {/if}
      {#if room.signals.length}
        {@const last = room.signals[room.signals.length - 1]}
        {#key last.at}<p class="said">{s.seats[last.seat]?.name ?? '?'}：{SIGNAL_TEXT[last.code] ?? last.code}</p>{/key}
      {/if}
    </div>
  {:else}
    <div class="plaque">
      {#if s.phase === 'lobby'}
        <h2>{STAGE_TEXT[s.stage] ?? s.stage} · {s.size} 人房</h2>
        <ol class="seats">
          {#each Array.from({ length: s.size }, (_, i) => s.seats[i]) as x, i (i)}
            <li class:me={i === room.you} data-seat={i}>
              {#if x}
                {@const st = seatState(x)}
                <span class="who">{x.name}{#if i === room.you}<small>（你）</small>{/if}</span>
                <span class="pill {st.cls}">{st.text}</span>
              {:else}
                <span class="who empty">等候獵手加入…</span>
                <span class="pill open">空位</span>
              {/if}
            </li>
          {/each}
        </ol>
        <div class="actions">
          <button class="btn primary" data-act="ready" onclick={() => room.ready()} disabled={!!me?.ready || room.pending === 'ready' || room.link !== 'open'} aria-busy={room.pending === 'ready'}>
            {#if room.pending === 'ready'}<span class="spin" aria-hidden="true"></span>{/if}
            {me?.ready ? '已就緒' : '就緒'}
            {#if room.pending === 'ready'}<span class="indet" aria-hidden="true"></span>{/if}
          </button>
          <button class="btn" onclick={copyLink}>{copied ? '已複製連結' : '複製房間連結'}</button>
        </div>
        <p class="hint">全員就緒即開打。伺服器判定傷害與掉寶；斷線由助戰 AI 代打，重開同一連結即接回。</p>
      {:else if s.phase === 'draft' && s.draft}
        <h2>輪流選武 · 隊伍玉石 {@html names.icon('gem', 14)}<span class="n">{s.pool}</span></h2>
        <ol class="order">
          {#each s.draft.order as idx, k (idx)}
            <li class:now={k === s.draft.turn} class:done={k < s.draft.turn}>{s.seats[idx]?.name}{#if idx === room.you}（你）{/if}</li>
          {/each}
        </ol>
        {#if myTurn}
          <ul class="offers">
            {#each myOffers as o, i (i)}
              <li>
                <button class="btn offer" data-offer={i} disabled={o.cost > s.pool || room.pending === 'pick'} onclick={() => room.pick(i)} aria-busy={room.pending === 'pick'}>
                  <span class="wn">{names.weapon(o.weapon)}</span>
                  <span class="kind">{o.kind === 'new' ? '新武器' : '升階'}</span>
                  <span class="cost">{@html names.icon('gem', 12)}<span class="n">{o.cost}</span></span>
                </button>
              </li>
            {/each}
          </ul>
          <button class="btn" data-offer="skip" disabled={room.pending === 'pick'} onclick={() => room.pick(null)}>
            {#if room.pending === 'pick'}<span class="spin" aria-hidden="true"></span>{/if}略過，留玉給隊友
          </button>
        {:else}
          <p class="hint">等 {s.seats[s.draft.picker ?? -1]?.name ?? '隊友'} 揀{#if secs !== null}（<span class="n">{secs}</span>s）{/if}…</p>
        {/if}
        {#if me}<p class="build">你的配裝：{me.weapons.map(w => names.weapon(w.id) + ' ' + tierText(w.tier)).join('、')}</p>{/if}
      {:else if s.phase === 'summary' && s.summary}
        {@const sm = s.summary}
        <h2 class:win={sm.result === 'clear'}>{sm.result === 'clear' ? '夜獵功成' : '夜獵失手'} · {sm.wavesCleared}/{sm.wavesTotal} 波</h2>
        <table class="sum">
          <thead><tr><th>獵手</th><th>擊殺</th><th>傷害</th><th>碎片</th></tr></thead>
          <tbody>
            {#each sm.seats as x (x.idx)}
              <tr class:me={x.idx === room.you} data-sum-seat={x.idx}>
                <td>{x.name}{#if x.ai}<small> 助戰</small>{/if}</td>
                <td>{x.kills}</td><td>{x.damage}</td><td>{x.fragments}</td>
              </tr>
            {/each}
          </tbody>
        </table>
        <p class="hint">隊伍餘玉 <span class="n">{sm.pool}</span>。碎片各自擲，無人同隊友搶。</p>
      {/if}
      {#if room.error && room.link === 'open'}<p class="err" role="alert">{ERR_TEXT[room.error] ?? room.error}</p>{/if}
      {#if room.link === 'reconnecting'}<p class="hint"><span class="spin" aria-hidden="true"></span> 重新連線中…</p>{/if}
    </div>
  {/if}
</section>

<style>
  /* palette = the prototype's own tokens (--bronze-lo, --ink-dim, --jade-hi, --jade-lo) */
  .coop {
    position: fixed; z-index: 2147482000; left: 50%; transform: translateX(-50%);
    top: max(8px, env(safe-area-inset-top)); width: min(420px, calc(100vw - 16px));
    color: #f0e2c0; font-size: 14px; line-height: 1.4; pointer-events: none;
  }
  .coop > * { pointer-events: auto; }
  .plaque {
    background: rgb(23 19 16 / 0.94); border: 2px solid var(--bronze-lo, #6e5327);
    box-shadow: 0 6px 18px rgb(0 0 0 / 0.45); padding: .8rem .9rem; display: grid; gap: .6rem;
  }
  .plaque.compact { gap: .45rem; }
  h2 { margin: 0; font-size: 1rem; color: #e0b56a; letter-spacing: .06em; display: flex; align-items: center; gap: .35rem; flex-wrap: wrap; text-wrap: balance; }
  h2.win { color: var(--jade-hi, #46e0a0); }
  .hint, .build { margin: 0; font-size: .78rem; color: var(--ink-dim, #b8a888); }
  .err { margin: 0; font-size: .8rem; color: #ffb4a8; }
  ol, ul { list-style: none; margin: 0; padding: 0; }
  .n { font-variant-numeric: tabular-nums; text-decoration: none; }

  .seats { display: grid; gap: .35rem; }
  .seats li { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .4rem .55rem; background: #1a140d; border: 1px solid #3a2d1a; }
  .seats li.me { border-color: #e0b56a; }
  .who { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who small { color: #e0b56a; }
  .who.empty { color: #8f8068; }
  .pill { flex: 0 0 auto; font-size: .72rem; padding: .1rem .55rem; border-radius: 999px; border: 1px solid; }
  .pill.ready { background: #0d2b1e; color: #7df0bb; border-color: #3ec98f; }
  .pill.wait { color: #e0b56a; border: 1px dashed #b08a4a; }
  .pill.ai { background: #241a3a; color: #c9b8f0; border: 1px dotted #9d86e0; }
  .pill.off { background: #3a1512; color: #ffb4a8; border: 1px double #d9534f; border-width: 3px; padding: 0 .5rem; }
  .pill.in { background: #2b230d; color: #ffe9a0; border-color: #e0b56a; }
  .pill.open { color: #8f8068; border: 1px dashed #4a3d28; animation: breathe 1.8s ease-in-out infinite; }

  .actions { display: flex; gap: .5rem; flex-wrap: wrap; }
  .btn {
    position: relative; overflow: hidden; display: inline-flex; align-items: center; justify-content: center; gap: .4rem;
    min-height: 44px; padding: .45rem .9rem; font: inherit; font-weight: 700; color: #f0e2c0; cursor: pointer;
    background: #2a2015; border: 2px solid var(--bronze-lo, #6e5327);
  }
  .btn.primary { flex: 1 1 8rem; background: #1e7d57; border-color: #46e0a0; color: #f4fff9; }
  .btn:disabled { cursor: default; opacity: .62; }
  .btn[aria-busy='true'] { opacity: 1; }
  .btn:focus-visible, .beast:focus-visible, .sig:focus-visible, .ghost:focus-visible { outline: 2px solid #ffe9a0; outline-offset: 2px; }
  .indet { position: absolute; left: 0; bottom: 0; height: 3px; width: 40%; background: #ffe9a0; animation: indet 1s ease-in-out infinite; }
  .spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; animation: spin .7s linear infinite; display: inline-block; vertical-align: -2px; }

  .order { display: flex; gap: .35rem; flex-wrap: wrap; font-size: .8rem; }
  .order li { padding: .1rem .5rem; border: 1px solid #3a2d1a; color: #8f8068; }
  .order li.now { color: #ffe9a0; border-color: #e0b56a; background: #2b230d; }
  .order li.done { text-decoration: line-through; }
  .offers { display: grid; gap: .4rem; }
  .offer { width: 100%; justify-content: space-between; }
  .wn { flex: 1 1 auto; text-align: left; }
  .kind { font-size: .72rem; color: #9adbe8; }
  .cost, .jade { display: inline-flex; align-items: center; gap: .2rem; color: var(--jade-hi, #46e0a0); font-variant-numeric: tabular-nums; }

  .sum { width: 100%; border-collapse: collapse; font-size: .85rem; font-variant-numeric: tabular-nums; }
  .sum th { text-align: right; color: var(--ink-dim, #b8a888); font-weight: 400; font-size: .72rem; padding: .2rem .3rem; }
  .sum th:first-child, .sum td:first-child { text-align: left; }
  .sum td { text-align: right; padding: .3rem; border-top: 1px solid #3a2d1a; }
  .sum tr.me td { color: #ffe9a0; }

  .strip { background: rgb(23 19 16 / 0.86); border: 1px solid #6e5327; padding: .35rem .5rem; display: grid; gap: .35rem; font-size: .8rem; }
  .strip header { display: flex; align-items: center; gap: .6rem; }
  .timer { margin-left: auto; font-variant-numeric: tabular-nums; color: #e0b56a; }
  .timer.low { color: #ffb4a8; }
  .ghost { min-width: 32px; min-height: 32px; background: none; border: 1px solid #4a3d28; color: #e0b56a; font: inherit; cursor: pointer; }
  .beasts { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.9rem, 1fr)); gap: .2rem; max-height: 22vh; overflow: auto; }
  .beast { width: 100%; min-height: 32px; display: grid; gap: .1rem; padding: .15rem .3rem; background: #1a140d; border: 1px solid #3a2d1a; color: inherit; font: inherit; font-size: .72rem; cursor: pointer; text-align: left; }
  .beast.boss { border-color: #e0684a; }
  .beast.focus { border-color: #ffe9a0; background: #2b230d; }
  .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar { height: 4px; background: #3a1512; }
  .bar i { display: block; height: 100%; background: #e0684a; transition: width .2s cubic-bezier(.16, 1, .3, 1); }
  .beast.boss .bar i { background: #ff9a5c; }
  .signals { display: flex; gap: .25rem; flex-wrap: wrap; }
  .sig { min-height: 32px; padding: 0 .55rem; background: #2a2015; border: 1px solid #6e5327; color: #f0e2c0; font: inherit; font-size: .72rem; cursor: pointer; }
  .said { margin: 0; color: #ffe9a0; animation: said 2.4s cubic-bezier(.16, 1, .3, 1) forwards; }

  .skel { background: linear-gradient(90deg, #241c13 0%, #33281b 50%, #241c13 100%); background-size: 200% 100%; animation: shimmer 1.2s linear infinite; }
  .skel.title { height: 1.1rem; width: 55%; }
  .skel.row { height: 2.2rem; }

  @keyframes spin { to { transform: rotate(360deg) } }
  @keyframes indet { from { transform: translateX(-100%) } to { transform: translateX(260%) } }
  @keyframes shimmer { to { background-position: -200% 0 } }
  @keyframes breathe { 50% { opacity: .55 } }
  @keyframes said { 0% { opacity: 1 } 80% { opacity: 1 } 100% { opacity: 0 } }
  @media (prefers-reduced-motion: reduce) {
    .skel, .pill.open, .said { animation: none; }
    .spin { animation: none; border-right-color: currentColor; opacity: .7; }
    .indet { animation: none; width: 100%; opacity: .5; }
    .bar i { transition: none; }
  }
</style>
