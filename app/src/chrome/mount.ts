// Dawn game chrome (design lint T21, conv-482, Dawn-Design §7): header along the top + footer tabs along the bottom
// of the game stage. The chrome is the SHARED fleet lib, loaded by URL (no vendored copy, no nighthunt-only nav):
// https://dawnstudio.app/lib/dawn-game-chrome/v1/dawn-game-chrome.js (hectorchanht/dawn-studio d3430e8).
//
// Engine untouched (strangler seam). One owner per fact:
//   • header  = the engine's own #hud, MOVED into the chrome header (ids + listeners survive; the engine's
//               syncChrome() still shows it only inside a run). Outside a run the header carries the game mark.
//   • tabs    = the engine's own lobby tabs (#menuTabBar: 營地 / 出獵 / 獵手 / 圖鑑 / 更多). Labels are read from the
//               engine's buttons (its i18n owns the words); a tap clicks the engine's own button, so setMenuTab + sfx
//               run exactly as before. The engine bar stays in the DOM (harness rows, programmatic clicks), visually
//               hidden; its new-content dots are mirrored onto the chrome tabs.
//   • state   = read from the engine DOM (#menuOverlay.on, #menuTabBar button.on) on every class change.
// GAME FOCUS LOCK: tabs only switch while the lobby is open. In a run (and on title / story / prep / pause / end
// plaques) 出獵 is current and the other tabs are aria-disabled: a tap never leaves the pinned stage.
// Lib fails to load → the engine keeps its own tab bar and a red bar says the main menu failed (no silent breakage).

export const CHROME_LIB = 'https://dawnstudio.app/lib/dawn-game-chrome/v1/dawn-game-chrome.js'
const MARK = '夜獵'

export interface ChromeStatus {
  mounted: boolean
  lib: string
  reason?: string
  tabs: string[]
}

interface ChromeApi {
  header: HTMLElement
  nav: HTMLElement
  setActive(key: string): boolean
  active(): string | null
  relabel(): void
  measure(): void
}
interface ChromeLib { mount(host: HTMLElement, cfg: Record<string, unknown>): ChromeApi }

const CSS = `
#stage.nh-chrome{ padding-top:var(--dgc-top,0px); padding-bottom:var(--dgc-bottom,0px); }
#stage.nh-chrome{ --dgc-bg:linear-gradient(#2b2119,#1d1712); --dgc-line:var(--bronze-lo,#6e5327); --dgc-on:var(--gold,#e8c46a); --dgc-ink:#f3ead7; --dgc-dim:#b9a98c; }
#stage.nh-chrome .dgc-header{ border-bottom-width:3px; }
#stage.nh-chrome .dgc-tabs{ border-top-width:3px; }
#stage.nh-chrome .dgc-mark{ font-family:"DotGothic16","Noto Sans TC",sans-serif; color:var(--jade-hi,#7df0bb); font-size:1.05rem; letter-spacing:.3em; padding-left:.8rem; }
#stage.nh-chrome .dgc-header:has(#hud:not([style*="none"])) .dgc-mark{ display:none; }
#stage.nh-chrome .dgc-slot > #hud{ border-bottom:0; background:transparent; }
#stage.nh-chrome .dgc-tab{ position:relative; }
#stage.nh-chrome .dgc-tab[aria-disabled="true"]{ color:rgba(185,169,140,.38); cursor:default; }
#stage.nh-chrome .dgc-tab[data-dot]::after{ content:""; position:absolute; top:9px; right:calc(50% - 2.1em); width:8px; height:8px; border-radius:50%; background:var(--danger,#e0683a); box-shadow:0 0 0 2px #1d1712; }
#menuTabBar.nh-chrome-owned{ position:absolute !important; width:1px !important; height:1px !important; overflow:hidden !important; clip-path:inset(50%) !important; margin:0 !important; padding:0 !important; border:0 !important; }
.nh-chrome-fail{ position:absolute; left:0; right:0; bottom:0; z-index:61; min-height:44px; border:0; background:#7a1f12; color:#ffe3d8; font:700 14px/1.3 system-ui,"Noto Sans TC",sans-serif; padding:6px 12px calc(6px + env(safe-area-inset-bottom,0px)); cursor:pointer; }
`

function loadLib(src: string, doc: Document): Promise<ChromeLib> {
  const w = doc.defaultView as unknown as { DawnGameChrome?: ChromeLib }
  if (w.DawnGameChrome) return Promise.resolve(w.DawnGameChrome)
  return new Promise((res, rej) => {
    const s = doc.createElement('script')
    s.src = src
    s.async = true
    s.onload = () => (w.DawnGameChrome ? res(w.DawnGameChrome) : rej(new Error('lib loaded but DawnGameChrome missing')))
    s.onerror = () => rej(new Error('lib failed to load: ' + src))
    doc.head.appendChild(s)
  })
}

function failBar(stage: HTMLElement, doc: Document, reason: string) {
  const b = doc.createElement('button')
  b.type = 'button'
  b.className = 'nh-chrome-fail'
  b.id = 'nhChromeFail'
  b.textContent = '主選單載入失敗 — 點此重新載入'
  b.addEventListener('click', () => location.reload())
  stage.appendChild(b)
  console.error('[nh-chrome] Dawn game chrome not mounted:', reason)
}

/** Mount the shared chrome on #stage. Resolves to a status object that gates read via window.__nhClient.chrome. */
export async function mountChrome(doc: Document = document, src: string = CHROME_LIB): Promise<ChromeStatus> {
  const status: ChromeStatus = { mounted: false, lib: src, tabs: [] }
  const stage = doc.getElementById('stage')
  const hud = doc.getElementById('hud')
  const bar = doc.getElementById('menuTabBar')
  const menu = doc.getElementById('menuOverlay')
  if (!stage || !hud || !bar || !menu) {
    status.reason = 'engine markup missing (#stage/#hud/#menuTabBar/#menuOverlay)'
    console.error('[nh-chrome]', status.reason)
    return status
  }
  const style = doc.createElement('style')
  style.id = 'nhChromeStyle'
  style.textContent = CSS
  doc.head.appendChild(style)

  const engineBtns = [...bar.querySelectorAll<HTMLButtonElement>('button[data-mtab]')]
  const keys = engineBtns.map(b => b.dataset.mtab as string)
  const labelOf = (b: HTMLButtonElement) => () => ((b.querySelector('[data-i18n]') || b).textContent || '').trim()

  let lib: ChromeLib
  try {
    lib = await loadLib(src, doc)
  } catch (e) {
    status.reason = String((e as Error).message || e)
    failBar(stage, doc, status.reason)
    return status
  }

  const lobbyOpen = () => menu.classList.contains('on')
  const engineTab = () => bar.querySelector<HTMLButtonElement>('button.on')?.dataset.mtab || 'hunt'
  let api: ChromeApi
  try {
    api = lib.mount(stage, {
      tabs: engineBtns.map(b => ({ key: b.dataset.mtab, label: labelOf(b) })),
      active: engineTab(),
      adopt: '#hud',
      mark: MARK,
      lang: () => doc.documentElement.getAttribute('lang') || 'zh',
      onTab: (key: string) => {
        if (!lobbyOpen()) return false // focus lock: only the lobby switches tabs
        const b = engineBtns.find(x => x.dataset.mtab === key)
        if (!b) return false
        b.click() // engine's own handler: setMenuTab + sfx
        return engineTab() === key
      },
    })
  } catch (e) {
    status.reason = 'mount threw: ' + String((e as Error).message || e)
    failBar(stage, doc, status.reason)
    return status
  }
  stage.classList.add('nh-chrome')
  bar.classList.add('nh-chrome-owned')
  bar.setAttribute('aria-hidden', 'true')
  engineBtns.forEach(b => b.setAttribute('tabindex', '-1'))

  const chromeBtn = (k: string) => api.nav.querySelector<HTMLButtonElement>(`[data-tab="${k}"]`)
  const sync = () => {
    const open = lobbyOpen()
    const cur = open ? engineTab() : 'hunt'
    if (api.active() !== cur) api.setActive(cur)
    for (const b of engineBtns) {
      const k = b.dataset.mtab as string
      const c = chromeBtn(k)
      if (!c) continue
      if (!open && k !== cur) c.setAttribute('aria-disabled', 'true')
      else c.removeAttribute('aria-disabled')
      const dot = b.querySelector<HTMLElement>('.tab-dot')
      if (dot && dot.style.display !== 'none') c.setAttribute('data-dot', '')
      else c.removeAttribute('data-dot')
    }
    api.relabel()
  }
  const mo = new MutationObserver(sync)
  mo.observe(menu, { attributes: true, attributeFilter: ['class'] })
  mo.observe(bar, { attributes: true, subtree: true, attributeFilter: ['class', 'style'], characterData: true, childList: true })
  mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['lang'] })
  sync()
  api.measure()

  status.mounted = true
  status.tabs = keys
  return status
}
