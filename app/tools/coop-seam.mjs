// Co-op client seam (Chrome half): a real page of the built client joins a real room server, next to
// two scripted hunters, and plays a full room through the engine's own weapon fire.
//   node tools/coop-seam.mjs --root dist [shot-prefix]            local room server (wrangler dev, workerd)
//   node tools/coop-seam.mjs --url https://…/next/ --coop https://nighthunt-coop-preview.….workers.dev
// Fails (exit 1) unless:
//   • ?room= mounts the co-op panel and the fireWeapon seam hooked (__nhClient.coop.hooked)
//   • the lobby shows the room's 3 seats; the page's 就緒 (a real DOM click) readies its seat
//   • the engine's OWN fire (its loop calling fireWeapon) sent hit intents, and the server credited the
//     page's seat with damage it computed
//   • the draft turn renders on the page and the page's pick (DOM click) is taken by the server
//   • the shared summary renders on the page = the summary every other hunter received
//   • EVERY frame the page sent is a pure intent (auditFrame: no dmg / hp / jade / cost, no extra field)
//   • solo play (no ?room) mounts nothing
import path from 'node:path'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { openPage, serveDir } from './cdp.mjs'
import { auditFrame } from '../src/coop/protocol.ts'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] }
const shot = process.argv.slice(2).find(a => a.endsWith('.png'))
const sleep = ms => new Promise(r => setTimeout(r, ms))
const fail = []
const check = (name, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); if (!cond) fail.push(name) }

const PORT = 8798
let coopProc = null
let COOP = arg('--coop')
async function startCoop () {
  const secret = randomBytes(24).toString('hex')
  coopProc = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(PORT), '--ip', '127.0.0.1',
    '--var', `ROOM_SECRET:${secret}`, '--var', 'WAVE_MS:40000', '--var', 'DRAFT_TURN_MS:20000', '--var', 'AI_TICK_MS:250'],
  { cwd: path.resolve(APP, '../coop'), stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } })
  let log = ''
  coopProc.stdout.on('data', d => (log += d)); coopProc.stderr.on('data', d => (log += d))
  COOP = `http://127.0.0.1:${PORT}`
  for (let i = 0; i < 120; i++) { await sleep(500); try { if ((await fetch(COOP + '/api/coop/health')).ok) return } catch { /* starting */ } }
  throw new Error('wrangler dev did not start:\n' + log.slice(-2000))
}

/** A scripted hunter (same brain as coop/test/e2e): fire every owned weapon on its canon cd, draft first affordable. */
function bot (token, name, rules) {
  const ws = new WebSocket(`${COOP.replace(/^http/, 'ws')}/api/coop/ws?room=${encodeURIComponent(token)}&name=${encodeURIComponent(name)}`)
  const c = { ws, seat: -1, state: null, summary: null, lastFire: {} }
  const cd = Object.fromEntries(rules.draftPool.map(w => [w.id, w.cd * 1000]))
  const send = m => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m))
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data)
    if (m.t === 'welcome') { c.seat = m.seat; c.state = m.state } else if (m.t === 'state') { c.state = m.state; c.seat = m.you; if (m.state.summary) c.summary = m.state.summary }
  })
  c.timer = setInterval(() => {
    const s = c.state; if (!s) return
    if (s.phase === 'wave') {
      const now = Date.now()
      for (const w of s.seats[c.seat]?.weapons || []) {
        if (now - (c.lastFire[w.id] ?? 0) < cd[w.id] + 40) continue
        const t = s.enemies.slice().sort((a, b) => a.hp - b.hp)[0]; if (!t) break
        c.lastFire[w.id] = now; send({ t: 'hit', enemy: t.id, weapon: w.id })
      }
    } else if (s.phase === 'draft' && s.draft?.picker === c.seat && !c.picked?.[s.version]) {
      const offers = s.draft.offers[c.seat] || []
      const i = offers.findIndex(o => o.cost <= s.pool)
      c.picked = { [s.version]: true }; send({ t: 'pick', option: i < 0 ? null : i })
    }
  }, 60)
  c.send = send
  c.close = () => { clearInterval(c.timer); ws.close() }
  return c
}

if (arg('--url') && !COOP) {
  // a deployed (public https) page may not open sockets to a localhost room (Chrome Private Network Access)
  console.error('coop seam: --url needs --coop <deployed room server>; a public page cannot reach a local workerd room')
  process.exit(2)
}
const srv = arg('--url') ? null : await serveDir(path.resolve(APP, arg('--root') || 'dist'))
const base = arg('--url') || srv.url
if (!COOP) await startCoop()
const rules = await (await fetch(COOP + '/api/coop/rules')).json()
const room = await (await fetch(COOP + '/api/coop/rooms', { method: 'POST', body: JSON.stringify({ size: 3, stage: 'lair' }) })).json()
check('room server made a signed room', room.ok && !!room.token)
const coopParam = new URL(room.link).searchParams.get('coop')
check('room link names its room server', coopParam === new URL(COOP).origin, coopParam)

let page, solo
const bots = []
try {
  // ---- solo: no ?room, nothing mounts ----
  solo = await openPage(base)
  await solo.waitFor('document.readyState === "complete" && window.__nhClient && window.__nhClient.coop', 180000)
  const so = await solo.evaluate('JSON.stringify({ active: window.__nhClient.coop.active, panel: !!document.querySelector(".coop") })').then(JSON.parse)
  check('solo play (no ?room) mounts no co-op panel', !so.active && !so.panel)
  await solo.close(); solo = null

  // ---- co-op page ----
  const url = new URL(base); url.searchParams.set('room', room.token); url.searchParams.set('coop', coopParam); url.searchParams.set('name', '頁面獵手')
  page = await openPage(url.toString())
  await page.waitFor('document.readyState === "complete" && typeof newGame === "function" && window.__nhClient && window.__nhClient.coop', 180000)
  const st0 = await page.evaluate('JSON.stringify({ active: __nhClient.coop.active, hooked: __nhClient.coop.hooked, reason: __nhClient.coop.reason })').then(JSON.parse)
  check('?room= mounts co-op and hooks the engine fireWeapon seam', st0.active && st0.hooked, JSON.stringify(st0))
  await page.waitFor('document.querySelector(".coop")?.dataset.phase === "lobby"', 30000)

  bots.push(bot(room.token, '乙獵手', rules), bot(room.token, '丙獵手', rules))
  await page.waitFor('document.querySelectorAll(".coop .seats li .pill.wait, .coop .seats li .pill.ready").length === 3', 20000)
  const lobby = await page.evaluate('JSON.stringify([...document.querySelectorAll(".coop .seats li")].map(li => li.querySelector(".who").textContent))').then(JSON.parse)
  check('lobby shows the room\'s 3 seats with names', lobby.length === 3 && lobby[0].includes('頁面獵手') && lobby.includes('乙獵手') && lobby.includes('丙獵手'), lobby.join(' | '))
  if (shot) await page.screenshot(shot.replace(/\.png$/, '-lobby.png'))

  // bots ready first; the page's DOM click on 就緒 starts the run
  for (const b of bots) b.send({ t: 'ready' })
  await sleep(300)
  const notStarted = await page.evaluate('document.querySelector(".coop").dataset.phase')
  await page.evaluate('document.querySelector(".coop [data-act=ready]").click()')
  // start the engine's own run the way its 出發 button does (prepGo → launchRun): its loop then fires its
  // weapons by itself — the test never calls fireWeapon. Headless runs the engine slowly, so its own
  // level-up / loot screens (which freeze the world) are waved through to keep the world in play.
  await page.evaluate(`newGame(); hideAll(); launchRun();
    window.__coopKeepPlaying = setInterval(() => { if (G && !G.over && G.mode !== 'play') { G.pendingLoot = null; G.draftOffered = null; G.mode = 'play'; hideAll() } }, 250); true`)
  await page.waitFor('document.querySelector(".coop")?.dataset.phase === "wave"', 15000)
  check('page 就緒 click starts the run once all 3 are ready', notStarted === 'lobby')
  if (shot) { await sleep(2500); await page.screenshot(shot.replace(/\.png$/, '-wave.png')) }

  // ---- play to the summary; take the page's draft turn by DOM click ----
  let draftSeen = false, picked = false, offersShown = 0
  const t0 = Date.now()
  while (Date.now() - t0 < 300000) {
    const v = await page.evaluate(`JSON.stringify((() => { const r = __nhClient.coop.room; const s = r.state; return { phase: s && s.phase, you: r.you, picker: s && s.draft && s.draft.picker, offers: document.querySelectorAll('.coop [data-offer]').length, enabled: [...document.querySelectorAll('.coop [data-offer]')].filter(b => !b.disabled && b.dataset.offer !== 'skip').map(b => b.dataset.offer), order: document.querySelectorAll('.coop .order li').length } })())`).then(JSON.parse)
    if (v.phase === 'summary') break
    if (v.phase === 'draft') draftSeen = draftSeen || v.order === 3
    if (v.phase === 'draft' && v.picker === v.you && v.offers && !picked) {
      offersShown = v.offers
      if (shot) await page.screenshot(shot.replace(/\.png$/, '-draft.png'))
      const which = v.enabled[0] ?? 'skip'
      await page.evaluate(`document.querySelector('.coop [data-offer="${which}"]').click()`)
      picked = which
    }
    await sleep(200)
  }
  const fin = await page.evaluate(`JSON.stringify((() => { const r = __nhClient.coop.room; return {
    phase: r.state && r.state.phase, you: r.you, summary: r.state && r.state.summary, sent: r.sent, fires: r.fires, hits: r.hits, rejected: r.rejected,
    rows: [...document.querySelectorAll('.coop .sum tbody tr')].map(tr => [...tr.cells].map(td => td.textContent.trim())),
    picks: r.sent.filter(f => JSON.parse(f).t === 'pick').length } })())`).then(JSON.parse)
  if (shot) await page.screenshot(shot.replace(/\.png$/, '-summary.png'))

  check('engine\'s own weapon fire reached the seam', fin.fires > 0, `fires ${fin.fires}`)
  check('engine fire sent hit intents for the shared beasts', fin.hits > 0, `hits ${fin.hits}, rejected ${JSON.stringify(fin.rejected)}`)
  const mine = fin.summary?.seats.find(x => x.idx === fin.you)
  check('server credited the page\'s seat with damage it computed', mine && mine.damage > 0, mine ? `damage ${mine.damage}, kills ${mine.kills}` : 'no summary seat')
  check('draft turn rendered for all 3 hunters', draftSeen)
  check('page took its draft turn by DOM click and the server moved on', !!picked && fin.picks >= 1, `offers ${offersShown}, picked ${picked}`)
  check('run reached the shared summary', fin.phase === 'summary' && !!fin.summary, fin.summary ? `${fin.summary.result} ${fin.summary.wavesCleared}/${fin.summary.wavesTotal}` : '')
  await sleep(500)
  const same = bots.every(b => JSON.stringify(b.summary) === JSON.stringify(fin.summary))
  check('page summary = what every other hunter received', same)
  const shown = fin.rows.map(r => r.slice(1).join('/')).join(' ')
  const truth = (fin.summary?.seats || []).map(x => `${x.kills}/${x.damage}/${x.fragments}`).join(' ')
  check('summary table on the page prints the server numbers', shown === truth, `${shown} vs ${truth}`)

  const bad = fin.sent.map(f => [f, auditFrame(f)]).filter(([, p]) => p.length)
  check(`every frame the page sent is a pure intent (${fin.sent.length} frames)`, fin.sent.length > 0 && bad.length === 0, bad.slice(0, 3).map(([f, p]) => f + ' → ' + p.join(',')).join(' ; '))
  const kinds = [...new Set(fin.sent.map(f => JSON.parse(f).t))].sort()
  console.log('  frames by kind:', JSON.stringify(Object.fromEntries(kinds.map(k => [k, fin.sent.filter(f => JSON.parse(f).t === k).length]))))
  const coopErrors = page.errors.filter(e => /coop/i.test(e))
  check('no co-op page error', coopErrors.length === 0, coopErrors.slice(0, 2).join(' | '))
} catch (e) {
  fail.push('exception: ' + (e?.message || e)); console.log('FAIL exception — ' + (e?.stack || e))
} finally {
  for (const b of bots) b.close()
  await page?.close(); await solo?.close()
  srv?.close()
  if (coopProc) { coopProc.kill(); await sleep(300); try { coopProc.kill('SIGKILL') } catch { /* gone */ } }
}
console.log(fail.length ? `coop seam: ${fail.length} FAILED` : 'coop seam: all green')
process.exit(fail.length ? 1 : 0)
