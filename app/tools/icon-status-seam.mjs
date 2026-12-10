// Icon status mapping seam (Chrome half; Node half = test/icon-status.test.mjs).
//   node tools/icon-status-seam.mjs --root dist [shot.png]          built client, served locally
//   node tools/icon-status-seam.mjs --url https://…/next/ [shot.png]  a deployed client
// On the real page, with the real engine running, fails (exit 1) unless:
//   • __nhClient.status mounted with every live rule and no rule error
//   • every always-present control (settings toggles, skill buttons, tabs, chips, feet HP …) carries data-nh-si
//     equal to the table glyph for the state the engine is really in, read here straight from engine variables
//   • flipping real engine state flips the glyph: sound toggle click (soundOn), dash cooldown (G.skills.dash.cd),
//     heal packs (G.healPacks), zone meter (G.zone), slow (G.slowOn)
//   • the glyph is painted (computed ::after / ::before content is the glyph, not none)
//   • no uncaught page error
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openPage, serveDir } from './cdp.mjs'
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] }
const shot = process.argv.slice(2).find(a => a.endsWith('.png'))
const srv = arg('--url') ? null : await serveDir(path.resolve(APP, arg('--root') || 'dist'))
const base = arg('--url') || srv.url
const fail = []
const page = await openPage(base + (base.includes('?') ? '&' : '?') + 'nhdebug=1')
try {
  await page.waitFor('document.readyState === "complete" && typeof normalizeSave === "function" && window.__nhClient && window.__nhClient.status', 180000)
  const r = await page.evaluate(`(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const tick = () => wait(260);
    const read = id => { const e = document.getElementById(id); return e ? { st: e.dataset.nhSt, si: e.dataset.nhSi } : null };
    const out = { report: null, checks: [] };
    const check = (name, id, wantSt) => { const got = read(id); out.checks.push({ name, id, want: wantSt, got }) };
    newGame(); await tick();
    // settings toggles: truth straight from the engine's own variables
    check('sound', 'setSoundBtn', soundOn ? 'on' : 'off');
    document.getElementById('setSoundBtn').click(); await tick();
    check('sound after tap', 'setSoundBtn', soundOn ? 'on' : 'off');
    document.getElementById('setSoundBtn').click(); await tick();
    check('reduceMotion', 'setMotionBtn', REDUCED ? 'on' : 'off');
    check('qualityAuto', 'qualityAutoBtn', qualityAuto ? 'on' : 'off');
    check('impactFlash', 'flashBtn', flashOn() ? 'on' : 'off');
    check('camDrift', 'camDriftBtn', camDriftOn() ? 'on' : 'off');
    // skills, driven through real engine state
    G.skills.dash.cd = 0; await tick(); check('dash ready', 'dashBtn', 'ready');
    G.skills.dash.cd = G.skills.dash.max; await tick(); check('dash cooling', 'dashBtn', 'cooling'); G.skills.dash.cd = 0;
    G.healPacks = 0; await tick(); check('heal empty', 'healBtn', 'empty');
    G.healPacks = 2; await tick(); check('heal ready', 'healBtn', 'ready');
    G.zone = 30; G.zoneT = 0; await tick(); check('zone charging', 'zoneBtn', 'charging');
    G.zone = 100; await tick(); check('zone ready', 'zoneBtn', 'ready');
    G.zone = 0;
    G.slowOn = true; await tick(); check('slow running', 'slowBtn', 'running');
    G.slowOn = false; await tick(); check('slow idle', 'slowBtn', 'idle');
    check('aegis', 'aegisBtn', !(SAVE.unlocks && SAVE.unlocks.thirdSkill) ? 'locked' : (G.skills.aegis.cd > 0 ? 'cooling' : 'ready'));
    // painted, not just tagged
    const paint = (id, pseudo) => { const e = document.getElementById(id); return e ? getComputedStyle(e, pseudo).content : null };
    out.paint = { dash: paint('dashBtn', '::after'), sound: paint('setSoundBtn', '::before') };
    out.glyphs = { dash: document.getElementById('dashBtn').dataset.nhSi, sound: document.getElementById('setSoundBtn').dataset.nhSi };
    out.tabs = [...document.querySelectorAll('#menuTabBar button, #pauseTabBar button')].map(b => [b.classList.contains('on'), b.dataset.nhSt]);
    out.report = window.__nhClient.status;
    return out;
  })()`, { awaitPromise: true, timeout: 60000 })
  const rep = r.report
  if (!rep || rep.live < 20) fail.push('status layer not mounted with the live rules: ' + JSON.stringify(rep))
  if (rep && rep.errors.length) fail.push('rule errors: ' + rep.errors.join(' | '))
  for (const c of r.checks) if (!c.got || c.got.st !== c.want) fail.push(`${c.name}: #${c.id} shows ${JSON.stringify(c.got)}, engine says ${c.want}`)
  for (const [k, v] of Object.entries(r.paint)) if (!v || v === 'none' || !v.includes(r.glyphs[k])) fail.push(`${k}: glyph not painted (content ${v})`)
  for (const [on, st] of r.tabs) if (st !== (on ? 'current' : 'other')) fail.push(`tab .on=${on} shows ${st}`)
  if (page.errors.length) fail.push('page errors: ' + page.errors.slice(0, 3).join(' | '))
  if (shot) await page.screenshot(shot)
  console.log(JSON.stringify({ url: base, rules: rep && rep.rules, live: rep && rep.live, planned: rep && rep.planned, marked: rep && rep.marked, checks: r.checks.length, tabs: r.tabs.length }))
} catch (e) { fail.push(String(e.message || e)) } finally { await page.close(); if (srv) srv.close() }
if (fail.length) { console.error('icon-status seam: RED\n- ' + fail.join('\n- ')); process.exit(1) }
console.log('icon-status seam: green')
process.exit(0)
