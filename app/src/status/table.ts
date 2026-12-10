// Icon status mapping for 夜獵 (app brief `## Icon status mapping`, agent-board docs/nighthunt-death-legacy-brief.md).
// Every state of every status-bearing control owns one glyph; no two states of a control share one; the
// colour/fill/motion in status.css is the second cue. The state is read from the engine's own variables
// (G, SAVE, soundOn …) or from the class/text the engine itself writes from them — never from the last tap.
// Gate: app/test/icon-status.test.mjs (Node) + tools/icon-status-seam.mjs (built page, headless Chrome).
//
// The engine stays byte-identical (strangler rule), so this is a runtime layer: `state` is a JS expression
// evaluated in global scope with `el` bound to the control; it must return one of the keys of `icons`.
// `planned` rows are controls the brief commits to but the live engine does not have yet: the gate checks
// their glyphs now and will demand their selector once the owner todo ships them.

export type Look = 'badge' | 'prefix'
export interface StatusRule {
  ctl: string
  sel: string
  all?: boolean
  look: Look
  icons: Record<string, string>
  state: string
  planned?: string
  /** the control lives in this Svelte file (not the engine): the gate checks its selector there */
  svelte?: string
}

// one glyph language across controls: ● picked/on ○ open/off · ◆ ready ◇ charging ⊘ unavailable ◉ running
const TOGGLE = { on: '●', off: '○' }
const SKILL = { ready: '◆', cooling: '◇' }

export const STATUS: StatusRule[] = [
  // settings toggles (pause → 設 tab); the engine prints 開/關 from these same variables
  { ctl: 'sound', sel: '#setSoundBtn', look: 'prefix', icons: TOGGLE, state: 'soundOn ? "on" : "off"' },
  { ctl: 'reduceMotion', sel: '#setMotionBtn', look: 'prefix', icons: TOGGLE, state: 'REDUCED ? "on" : "off"' },
  { ctl: 'haptics', sel: '#hapticsBtn', look: 'prefix', icons: TOGGLE, state: '(SAVE.settings && SAVE.settings.haptics === false) ? "off" : "on"' },
  { ctl: 'qualityAuto', sel: '#qualityAutoBtn', look: 'prefix', icons: TOGGLE, state: 'qualityAuto ? "on" : "off"' },
  { ctl: 'impactFlash', sel: '#flashBtn', look: 'prefix', icons: TOGGLE, state: 'flashOn() ? "on" : "off"' },
  { ctl: 'analytics', sel: '#setAnalyticsBtn', look: 'prefix', icons: TOGGLE, state: '(function(){ try { return localStorage.getItem("dawn-analytics-off") === "1" ? "off" : "on" } catch (e) { return "on" } })()' },
  { ctl: 'camDrift', sel: '#camDriftBtn', look: 'prefix', icons: TOGGLE, state: 'camDriftOn() ? "on" : "off"' },
  // one-of-many choice chips (attack / control / view / gear mode, language) and the menu + pause tabs: the engine sets .on from the live setting
  { ctl: 'choiceChip', sel: '#atkAutoBtn, #atkManualBtn, #ctlGestureBtn, #ctlButtonsBtn, #viewNearBtn, #viewStdBtn, #viewFarBtn, #gearAutoBtn, #gearKeepBtn, #gearManualBtn, .hdr-lang button', all: true, look: 'prefix', icons: { picked: '●', open: '○' }, state: 'el.classList.contains("on") ? "picked" : "open"' },
  { ctl: 'tab', sel: '#menuTabBar button, #pauseTabBar button', all: true, look: 'badge', icons: { current: '●', other: '○' }, state: 'el.classList.contains("on") ? "current" : "other"' },
  // skill / action buttons
  { ctl: 'dash', sel: '#dashBtn', look: 'badge', icons: SKILL, state: 'G && G.skills && G.skills.dash.cd > 0 ? "cooling" : "ready"' },
  { ctl: 'burst', sel: '#burstBtn', look: 'badge', icons: SKILL, state: 'G && G.skills && G.skills.burst.cd > 0 ? "cooling" : "ready"' },
  { ctl: 'aegis', sel: '#aegisBtn', look: 'badge', icons: { ...SKILL, locked: '⊘' }, state: '!(SAVE.unlocks && SAVE.unlocks.thirdSkill) ? "locked" : (G && G.skills && G.skills.aegis.cd > 0 ? "cooling" : "ready")' },
  { ctl: 'heal', sel: '#healBtn', look: 'badge', icons: { ready: '◆', empty: '⊘' }, state: 'G && (G.healPacks || 0) > 0 ? "ready" : "empty"' },
  { ctl: 'zone', sel: '#zoneBtn', look: 'badge', icons: { charging: '◇', ready: '◆', running: '◉' }, state: '!G ? "charging" : ((G.zoneT || 0) > 0 || (G.form2 && G.form2.t > 0)) ? "running" : (G.zone || 0) >= 100 ? "ready" : "charging"' },
  { ctl: 'timeStop', sel: '#tstopBtn', look: 'badge', icons: { charging: '◇', ready: '◆', running: '◉' }, state: '!G ? "charging" : (G.freezeT || 0) > 0 ? "running" : el.classList.contains("locked") ? "charging" : "ready"' },
  { ctl: 'geass', sel: '#geassBtn', look: 'badge', icons: { unlearned: '⊘', spent: '◇', ready: '◆' }, state: '!((fw().geassBooks || 0) > 0) ? "unlearned" : (G && (G.geassLeft || 0) > 0) ? "ready" : "spent"' },
  { ctl: 'slow', sel: '#slowBtn', look: 'badge', icons: { idle: '○', running: '◉' }, state: 'G && G.slowOn ? "running" : "idle"' },
  { ctl: 'stance', sel: '#stanceBtn', look: 'badge', icons: { spread: '⋔', pierce: '↣' }, state: '/貫/.test((document.getElementById("stanceName") || {}).textContent || "") ? "pierce" : "spread"' },
  { ctl: 'campfire', sel: '#fireBtn', look: 'badge', icons: { charged: '◆', empty: '◇' }, state: 'G && G.nearPit && G.nearPit.charged ? "charged" : "empty"' },
  { ctl: 'consumable', sel: '.consum-btn', all: true, look: 'badge', icons: { ready: '◆', empty: '⊘' }, state: 'el.disabled ? "empty" : "ready"' },
  // HP and boss break
  { ctl: 'feetHp', sel: '#feetHp', look: 'badge', icons: { ok: '♥', mid: '!', low: '‼' }, state: 'el.classList.contains("low") || (document.getElementById("feetHpSegs") || el).classList.contains("low") ? "low" : (document.getElementById("feetHpSegs") || el).classList.contains("mid") ? "mid" : "ok"' },
  { ctl: 'bossPoise', sel: '#bossPoiseWrap', look: 'prefix', icons: { holding: '▮', broken: '✕' }, state: 'el.classList.contains("broken") ? "broken" : "holding"' },
  // camp shop: permanent upgrades (META_DEFS) and unlocks — buy / too poor / done
  { ctl: 'metaUpgrade', sel: '#metaRows button', all: true, look: 'prefix', icons: { buy: '＋', poor: '⊘', maxed: '✓' }, state: '/滿級/.test(el.textContent) ? "maxed" : el.disabled ? "poor" : "buy"' },
  { ctl: 'unlock', sel: '#unlockRows button', all: true, look: 'prefix', icons: { buy: '＋', poor: '⊘', done: '✓' }, state: '/已解鎖/.test(el.textContent) ? "done" : el.disabled ? "poor" : "buy"' },
  // draft / shop cards: already owned, kept (locked in), on offer
  { ctl: 'draftCard', sel: '#shopCards .card, #draftCards .card', all: true, look: 'badge', icons: { offer: '＋', owned: '✓', kept: '⚑' }, state: 'el.classList.contains("locked-card") ? "kept" : el.classList.contains("owned") ? "owned" : "offer"' },
  // codex: the engine's codexStateOf() prints the tier into the .st pill
  { ctl: 'codexEntry', sel: '#codexList .st', all: true, look: 'prefix', icons: { unseen: '？', seen: '◔', tamed: '◑', mastered: '●' }, state: '({ "未見聞": "unseen", "見聞": "seen", "收服": "tamed", "通曉": "mastered" })[el.textContent.replace(/^[？◔◑●]\\s*/, "").trim()] || "unseen"' },
  // 組隊 co-op room (Svelte-owned, src/coop/Coop.svelte): seat pills already differ by hue + border style; this adds the glyph
  { ctl: 'coopSeat', sel: '.coop .pill', all: true, look: 'prefix', svelte: 'src/coop/Coop.svelte', icons: { ai: '⚙', off: '✕', ready: '✓', wait: '…', in: '▶', open: '○' }, state: '["ai", "off", "ready", "wait", "in", "open"].find(c => el.classList.contains(c))' },
  { ctl: 'coopReady', sel: '.coop [data-act="ready"]', look: 'prefix', svelte: 'src/coop/Coop.svelte', icons: { todo: '○', done: '✓' }, state: '/已就緒/.test(el.textContent) ? "done" : "todo"' },
  // death legacy batch 1 (owner: nighthunt-death-legacy-build-2026-12-03.md) — glyphs fixed now, selectors arrive with the build
  { ctl: 'intelCard', sel: '[data-intel-tier]', all: true, look: 'badge', icons: { unknown: '？', identity: '◔', skills: '◑', full: '●' }, state: 'el.dataset.intelTier', planned: 'nighthunt-death-legacy-build-2026-12-03.md' },
  { ctl: 'shardCell', sel: '[data-shard-cell]', all: true, look: 'badge', icons: { dark: '○', lit: '◆' }, state: 'el.dataset.shardCell', planned: 'nighthunt-death-legacy-build-2026-12-03.md' },
]
