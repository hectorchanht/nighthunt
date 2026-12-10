// Icon status mapping gate (app brief rule, Hector 2026-11-23): every state of every status-bearing control
// owns one glyph, no two states of a control share one (one-to-one), each glyph is a sign not a word
// (3-to-90 test), each state has a second cue in status.css, each live rule still points at the engine
// (selectors + globals exist in ../play/index.html, so a prototype wave that renames one turns this red),
// and each rule's state follows the engine's real state for every one of its states.
// The Chrome half (tools/icon-status-seam.mjs, in `npm run gate:client`) checks the built page.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { STATUS } from '../src/status/table.ts'
import { applyOnce, compile } from '../src/status/apply.ts'

const ENGINE = fs.readFileSync(new URL('../../play/index.html', import.meta.url), 'utf8')
const CSS = fs.readFileSync(new URL('../src/status/status.css', import.meta.url), 'utf8')

export function tableProblems(rules) {
  const errs = [], ctls = new Set()
  for (const r of rules) {
    if (ctls.has(r.ctl)) errs.push(`${r.ctl}: listed twice`)
    ctls.add(r.ctl)
    const entries = Object.entries(r.icons)
    if (entries.length < 2) errs.push(`${r.ctl}: a status control needs ≥ 2 states`)
    const seen = {}
    for (const [st, ic] of entries) {
      if (!ic || !ic.trim()) errs.push(`${r.ctl}.${st}: empty glyph`)
      if ([...ic].length > 2) errs.push(`${r.ctl}.${st}: "${ic}" is a word, not a glyph (3-to-90 test)`)
      if (seen[ic]) errs.push(`${r.ctl}: states ${seen[ic]} and ${st} share the glyph "${ic}"`)
      seen[ic] = st
    }
  }
  return errs
}

test('one-to-one + 3-to-90: no two states of a control share a glyph; every glyph is a sign', () => {
  assert.deepEqual(tableProblems(STATUS), [])
})

test('the gate bites: a planted shared glyph is caught', () => {
  const broken = STATUS.map(r => r.ctl === 'dash' ? { ...r, icons: { ready: '◆', cooling: '◆' } } : r)
  assert.ok(tableProblems(broken).some(e => e.includes('share the glyph')))
})

test('second cue: every state has its own [data-nh-st] rule in status.css', () => {
  const missing = []
  for (const r of STATUS) for (const st of Object.keys(r.icons)) if (!CSS.includes(`[data-nh-st="${st}"]`)) missing.push(`${r.ctl}.${st}`)
  assert.deepEqual(missing, [])
})

test('every live rule still points at the engine (selectors and globals exist in play/index.html)', () => {
  const errs = []
  for (const r of STATUS) {
    const ids = [...r.sel.matchAll(/#([\w-]+)/g)].map(m => m[1])
    const classes = [...r.sel.matchAll(/\.([\w-]+)/g)].map(m => m[1])
    const attrs = [...r.sel.matchAll(/\[(data-[\w-]+)\]/g)].map(m => m[1])
    if (r.planned) { // a planned row must be promoted the day the engine ships it
      if (attrs.some(a => ENGINE.includes(a))) errs.push(`${r.ctl}: the engine now has ${attrs} — drop planned and add its fixtures`)
      continue
    }
    if (r.svelte) { // Svelte-owned control: its classes / attributes / states must still be in that component
      const src = fs.readFileSync(new URL('../' + r.svelte, import.meta.url), 'utf8')
      for (const c of classes) if (!src.includes(c)) errs.push(`${r.ctl}: .${c} not in ${r.svelte}`)
      for (const a of r.sel.matchAll(/\[([\w-]+)="([^"]+)"\]/g)) if (!src.includes(`${a[1]}="${a[2]}"`)) errs.push(`${r.ctl}: ${a[0]} not in ${r.svelte}`)
      if (r.ctl === 'coopSeat') for (const st of Object.keys(r.icons)) if (!src.includes(`cls: '${st}'`) && !src.includes(`pill ${st}`)) errs.push(`${r.ctl}: state ${st} no longer rendered by ${r.svelte}`)
      continue
    }
    for (const id of ids) if (!ENGINE.includes(`id="${id}"`) && !ENGINE.includes(`id=\\"${id}\\"`)) errs.push(`${r.ctl}: #${id} not in the engine`)
    for (const c of classes) if (!new RegExp(`class=\\\\?["'][^"']*\\b${c}\\b`).test(ENGINE)) errs.push(`${r.ctl}: .${c} not in the engine`)
    for (const g of ['soundOn', 'REDUCED', 'qualityAuto', 'flashOn', 'camDriftOn', 'fw', 'SAVE', 'G']) {
      if (new RegExp(`\\b${g}\\b`).test(r.state) && !new RegExp(`(let|const|var|function)\\s+(?:[\\w$]+\\s*=[^;]*,\\s*)?${g}\\b|,\\s*${g}\\s*=`).test(ENGINE)) errs.push(`${r.ctl}: engine global ${g} not declared`)
    }
  }
  assert.deepEqual(errs, [])
})

// --- follows the real state: every state of every live rule, from engine-shaped state ---
function el({ cls = [], text = '', disabled = false, data = {} } = {}) {
  const set = new Set(cls)
  return { classList: { contains: c => set.has(c) }, textContent: text, disabled, dataset: { ...data } }
}
const skills = (dash = 0, burst = 0, aegis = 0) => ({ dash: { cd: dash, max: 4 }, burst: { cd: burst, max: 9 }, aegis: { cd: aegis, max: 12 } })
const G0 = { skills: skills(), healPacks: 1, zone: 0, zoneT: 0, freezeT: 0, geassLeft: 0, slowOn: false, nearPit: null }
const base = (over = {}) => ({ G: { ...G0, ...(over.G || {}) }, SAVE: { settings: {}, unlocks: {}, ...(over.SAVE || {}) }, soundOn: true, REDUCED: false, qualityAuto: true, flashOn: () => true, camDriftOn: () => true, fw: () => ({ geassBooks: 0 }), localStorage: { getItem: () => null }, document: { getElementById: () => null }, ...over.g })
const segs = c => ({ getElementById: id => id === 'feetHpSegs' ? el({ cls: c }) : null })
const stance = t => ({ getElementById: id => id === 'stanceName' ? el({ text: t }) : null })

const CASES = { // ctl -> [state, engine globals, element]
  sound: [['on', base(), el()], ['off', base({ g: { soundOn: false } }), el()]],
  reduceMotion: [['off', base(), el()], ['on', base({ g: { REDUCED: true } }), el()]],
  haptics: [['on', base(), el()], ['off', base({ SAVE: { settings: { haptics: false } } }), el()]],
  qualityAuto: [['on', base(), el()], ['off', base({ g: { qualityAuto: false } }), el()]],
  impactFlash: [['on', base(), el()], ['off', base({ g: { flashOn: () => false } }), el()]],
  analytics: [['on', base(), el()], ['off', base({ g: { localStorage: { getItem: k => k === 'dawn-analytics-off' ? '1' : null } } }), el()]],
  camDrift: [['on', base(), el()], ['off', base({ g: { camDriftOn: () => false } }), el()]],
  choiceChip: [['picked', base(), el({ cls: ['on'] })], ['open', base(), el()]],
  tab: [['current', base(), el({ cls: ['on'] })], ['other', base(), el()]],
  dash: [['ready', base(), el()], ['cooling', base({ G: { skills: skills(1.5) } }), el()]],
  burst: [['ready', base(), el()], ['cooling', base({ G: { skills: skills(0, 3) } }), el()]],
  aegis: [['locked', base(), el()], ['ready', base({ SAVE: { unlocks: { thirdSkill: true } } }), el()], ['cooling', base({ SAVE: { unlocks: { thirdSkill: true } }, G: { skills: skills(0, 0, 5) } }), el()]],
  heal: [['ready', base(), el()], ['empty', base({ G: { healPacks: 0 } }), el()]],
  zone: [['charging', base({ G: { zone: 40 } }), el()], ['ready', base({ G: { zone: 100 } }), el()], ['running', base({ G: { zone: 0, zoneT: 6 } }), el()]],
  timeStop: [['charging', base(), el({ cls: ['locked'] })], ['ready', base({ G: { zone: 100 } }), el()], ['running', base({ G: { freezeT: 2 } }), el({ cls: ['locked'] })]],
  geass: [['unlearned', base(), el()], ['ready', base({ G: { geassLeft: 2 }, g: { fw: () => ({ geassBooks: 1 }) } }), el()], ['spent', base({ g: { fw: () => ({ geassBooks: 1 }) } }), el()]],
  slow: [['idle', base(), el()], ['running', base({ G: { slowOn: true } }), el()]],
  stance: [['spread', base({ g: { document: stance('架式・散') } }), el()], ['pierce', base({ g: { document: stance('架式・貫') } }), el()]],
  campfire: [['empty', base(), el()], ['charged', base({ G: { nearPit: { charged: true } } }), el()], ['empty', base({ G: { nearPit: { charged: false } } }), el()]],
  consumable: [['ready', base(), el()], ['empty', base(), el({ disabled: true })]],
  feetHp: [['ok', base({ g: { document: segs([]) } }), el()], ['mid', base({ g: { document: segs(['mid']) } }), el()], ['low', base({ g: { document: segs(['low']) } }), el({ cls: ['low'] })]],
  bossPoise: [['holding', base(), el({ cls: ['on'] })], ['broken', base(), el({ cls: ['on', 'broken'] })]],
  metaUpgrade: [['buy', base(), el({ text: '買 40 玉' })], ['poor', base(), el({ text: '買 40 玉', disabled: true })], ['maxed', base(), el({ text: '滿級', disabled: true })]],
  unlock: [['buy', base(), el({ text: '解鎖 80 玉' })], ['poor', base(), el({ text: '解鎖 80 玉', disabled: true })], ['done', base(), el({ text: '已解鎖', disabled: true })]],
  draftCard: [['offer', base(), el()], ['owned', base(), el({ cls: ['owned'] })], ['kept', base(), el({ cls: ['locked-card'] })]],
  coopSeat: ['ai', 'off', 'ready', 'wait', 'in', 'open'].map(c => [c, base(), el({ cls: ['pill', c] })]),
  coopReady: [['todo', base(), el({ text: '就緒' })], ['done', base(), el({ text: '已就緒' })]],
  codexEntry: [['unseen', base(), el({ text: '未見聞' })], ['seen', base(), el({ text: '見聞' })], ['tamed', base(), el({ text: '收服' })], ['mastered', base(), el({ text: '通曉' })]],
}

test('follows the real state: each live rule maps every engine state to its own state (and glyph)', () => {
  const errs = []
  for (const r of STATUS.filter(r => !r.planned)) {
    const cases = CASES[r.ctl]
    if (!cases) { errs.push(`${r.ctl}: no state fixtures — add them`); continue }
    const covered = new Set(cases.map(c => c[0]))
    for (const st of Object.keys(r.icons)) if (!covered.has(st)) errs.push(`${r.ctl}.${st}: no fixture drives this state`)
    for (const [want, globals, e] of cases) {
      const fn = vm.runInNewContext(`(function (el) { return (${r.state}) })`, globals)
      let got; try { got = fn(e) } catch (x) { got = 'threw ' + x.message }
      if (got !== want) errs.push(`${r.ctl}: want ${want}, got ${got}`)
    }
  }
  assert.deepEqual(errs, [])
})

test('runtime writes state + glyph, reports (never swallows) a broken rule', () => {
  const mk = () => ({ dataset: {}, classList: { contains: () => false } })
  const a = mk(), b = mk()
  const root = { querySelector: s => s === '#a' ? a : s === '#b' ? b : null, querySelectorAll: () => [] }
  const rules = [
    { ctl: 'a', sel: '#a', look: 'badge', icons: { x: '◆', y: '◇' }, state: '"y"' },
    { ctl: 'b', sel: '#b', look: 'badge', icons: { x: '◆', y: '◇' }, state: 'notAnEngineGlobal.x' },
    { ctl: 'c', sel: '#a', look: 'badge', icons: { x: '◆', y: '◇' }, state: '"zzz"' },
  ]
  const report = { rules: 3, live: 3, planned: 0, marked: 0, errors: [] }
  applyOnce(rules, rules.map(compile), root, report)
  assert.equal(a.dataset.nhSt, 'y'); assert.equal(a.dataset.nhSi, '◇'); assert.equal(a.dataset.nhLook, 'badge')
  assert.equal(b.dataset.nhSt, undefined)
  assert.equal(report.marked, 1)
  assert.equal(report.errors.length, 2)
  assert.ok(report.errors[0].startsWith('b:') && report.errors[1] === 'c: unknown state zzz')
})
