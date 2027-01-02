// NH-ICONLAW-20261225 (conv-1771, Hector: 「只要有可能用icon就不可能顯示文字」, "Too many many text, no one feel like
// playing games bro"). The 2026-12-24 gate read source strings, stayed green, and the real shop still showed text pills;
// this one opens the real game in Chrome at 320x640 and reads what is painted. NH_URL=https://… judges a deployed copy.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openPage, serveDir } from './lib/cdp.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
let srv, page
const T = { timeout: 60000 } // a stuck page must fail here by name, not run CI into its 10-minute cancel
const js = body => page.evaluate(`(()=>{${body}})()`)

// letters left once numbers and their units are gone, for every text node a player can see under `sel`
const HELPERS = `
  window.__letters = t => String(t).replace(/(?:\\bLv\\.?|\\bT|[×xX+\\-−–~≈])?\\s*\\d[\\d.,:/]*\\s*(?:%|km\\/h|m\\/s|ms|[sSmMkKbBhx×](?![A-Za-z]))?/g,' ').replace(/[^\\p{L}]/gu,'').replace(/^T$/,'') // same units as design-lint T33
  window.__words = (sel, skip) => { const out=[], w=document.createTreeWalker(document.querySelector(sel),NodeFilter.SHOW_TEXT); let n; while(n=w.nextNode()){ const e=n.parentElement; if(!__letters(n.textContent)||(skip&&e.closest(skip))) continue; const g=document.createRange(); g.selectNodeContents(n); const r=g.getBoundingClientRect(); if(r.width<2||r.height<2||e.closest('.vh')||getComputedStyle(e).visibility==='hidden') continue; out.push((e.id||e.className||e.tagName)+': '+n.textContent.trim().slice(0,20)); } return out }`

before(async () => {
  srv = process.env.NH_URL ? { url: process.env.NH_URL, close () {} } : await serveDir(root)
  page = await openPage(srv.url + 'play/', { width: 320, height: 640 })
  await page.waitFor('window.__nhReady && !!window.DawnGlyph')
  await js(HELPERS)
})
after(async () => { await page?.close(); srv?.close() })

test('camp: one title, the goal is drawn, the words open behind ⓘ', T, async () => {
  const r = await js(`newGame(); showPrep(); const face=__words('#prepOverlay','h2'); document.getElementById('prepInfoBtn').click(); const open=__words('#prepOverlay','h2').length; return {face,open,start:document.getElementById('prepStartBtn').getAttribute('aria-label')}`)
  assert.deepEqual(r.face, [])
  assert.ok(r.open > 0, 'the briefing is still readable')
  assert.equal(r.start, '開始夜獵')
})

test('battlefield: no phrase reaches the canvas as letters, a rule gives its icon', T, async () => {
  const r = await js(`launchRun(); G.pendingLevels=0; hideAll(); G.mode='play';
    const P=CanvasRenderingContext2D.prototype, real=P.fillText, got=[];
    P.fillText=function(t){ got.push(String(t)); return real.apply(this,arguments) };
    try{ ctx.font='900 12px serif'; }finally{ P.fillText=real }
    const icons=['第一獵','毒','棘','燃','凍','驚醒中 5 秒 — 離圈可取消','護盾 −12','負重滿 — 回收【弓】+12 玉騰位','營火 — 先教後考','獸潮將至'].map(t=>signOf(t).icon+'|'+signOf(t).num);
    const bad=Object.values(SIGN_RULES).map(x=>x[1]).filter(n=>!DawnGlyph.has(SIGN_ID[n]||n));
    const w=ctx.measureText('離圈可取消').width;
    return {icons,bad,w}`)
  assert.deepEqual(r.bad, [], 'every rule points at a real icon')
  assert.deepEqual(r.icons, ['target|', 'skull|', 'thorn|', 'flame|', 'slow|', 'skull|5s', 'aegis|−12', 'weight|+12', 'campfire|', 'warn|'])
  assert.equal(r.w, 0, 'a phrase with no sign takes no room')
})

test('battlefield: ten seconds of a busy fight paint no letters', T, async () => {
  await js(`window.__drawn=[]; const P=CanvasRenderingContext2D.prototype; window.__real={fillText:P.fillText,strokeText:P.strokeText}
    for(const k of ['fillText','strokeText']) P[k]=function(t){ if(this.canvas.id==='game'&&__letters(t)) __drawn.push(String(t)); return __real[k].apply(this,arguments) }`)
  // the hook must see a write that goes around the seam, or the test proves nothing
  assert.deepEqual(await js(`CanvasRenderingContext2D.prototype.fillText.call(ctx,'漏字',5,5); return __drawn.splice(0)`), ['漏字'])
  await js(`G.player.maxHp=G.player.hp=1e6; const ks=Object.keys(ENEMIES).filter(k=>!ENEMIES[k].boss); for(let i=0;i<24;i++) spawnEnemy(ks[i*7%ks.length],G.player.x+Math.cos(i)*110,G.player.y+Math.sin(i)*110,false);
    for(const e of G.enemies){ e.poisonT=e.burnT=e.stunT=8; e.shred=1 } for(const ev in IMPACT_BY_EVENT) spawnImpact(ev,G.player.x,G.player.y)
    announceReset(); announceEvent('營火 — 先教後考','x'); dmgNum(G.player.x,G.player.y,'守巢者驚醒中 — 離圈可取消','#fff',true)`)
  const hud = []
  for (let i = 0; i < 10; i++) { await new Promise(r => setTimeout(r, 1000)); await js(`if(G.mode!=='play'){ G.pendingLevels=0; G.draftOffered=null; hideAll(); G.mode='play' }`); hud.push(...await js(`return __words('#eventToast').concat(__words('#sfxBig'))`)) }
  const drawn = await js(`Object.assign(CanvasRenderingContext2D.prototype,__real); return [...new Set(__drawn)]`)
  assert.deepEqual(drawn, [])
  assert.deepEqual(hud, [])
  assert.ok(await js(`return NH_LOG.some(x=>x.includes('守巢者驚醒中'))`), 'the words are kept for the pause detail view')
})

test('item faces: every item, weapon, operator and upgrade is icon + number', T, async () => {
  const r = await js(`const d=document.createElement('div'); d.id='probe'; document.body.appendChild(d); const seen={}, bad=[]
    // text node by text node, after styleNumsIn: it once split "3s" and left a lone "s" on a live card
    const leaves=e=>{ const o=[],w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT); while(w.nextNode()) if(!w.currentNode.parentElement.closest('.vh')) o.push(w.currentNode.nodeValue); return o }
    const all=draftPool().concat(ITEMS); for(const it of all){ seen[it.kind]=1; d.innerHTML=faceLineHtml(it)+deltaPillsHtml(it); styleNumsIn(d); if(leaves(d).some(__letters)) bad.push(it.kind+' '+it.name+': '+d.textContent) }
    for(const evo of Object.keys(WEAPONS).filter(k=>k.startsWith('evo_')).slice(0,5)){ d.innerHTML=faceLineHtml({kind:'evo',key:'bow',evo}); if(__letters(d.textContent.replace(d.querySelector('.vh')?.textContent||'',''))) bad.push('evo '+evo) }
    d.remove(); return {bad:bad.slice(0,8),n:all.length,kinds:Object.keys(seen)}`)
  assert.deepEqual(r.bad, [])
  assert.ok(r.n > 100 && r.kinds.length >= 3, `judged ${r.n} items of ${r.kinds}`)
})

test('upgrade: names and the title only, badges on the icon corners', T, async () => {
  const r = await js(`G.draftOffered=null; openDraft(); return {words:__words('#draftOverlay','h2,.nm'),label:document.querySelector('#draftCards .card').getAttribute('aria-label')}`)
  assert.deepEqual(r.words, [])
  assert.match(r.label, /\p{L}/u)
})

test('shop: icon + number rows, jade is a shard, the price closes the row, words are labels', T, async () => {
  const r = await js(`G.jade=120; G.wave=3; G.forkPicked=false; openShop(); document.getAnimations().forEach(a=>{ try{a.finish()}catch{} })
    const rows=[...document.querySelectorAll('#shopCards .card')].map(c=>{ const a=c.getBoundingClientRect(), p=c.querySelector('.price'), b=p.getBoundingClientRect(); return {gap:Math.round(a.right-b.right),n:/^\\d+$/.test(p.textContent.trim()),jade:p.querySelector('svg').innerHTML===document.querySelector('#shopOverlay .hud-chip.jade svg').innerHTML,label:!!c.getAttribute('aria-label')} })
    return {words:__words('#shopOverlay','h2,.nm'),rows,gem:iconSvg("gem"),named:[...document.querySelectorAll('#shopOverlay button')].filter(b=>b.getClientRects().length&&!b.getAttribute('aria-label')).map(b=>b.id||b.className)}`)
  assert.deepEqual(r.words, [])
  assert.equal(r.rows.length, 4)
  for (const x of r.rows) assert.ok(x.gap <= 20 && x.n && x.jade && x.label, JSON.stringify(x))
  assert.ok(!r.gem.includes('M7 4h10l3.2 5L12 20 3.8 9z'), 'jade is not the cut diamond')
  assert.deepEqual(r.named, [], 'every icon button says its name to a screen reader')
})

test('pause: chips and numbers, the full page of words is behind ⓘ', T, async () => {
  const r = await js(`G.mode='play'; hideAll(); openPause(); const face=__words('#pauseOverlay','h2'); document.getElementById('pauseInfoBtn').click(); const d=document.getElementById('pauseDetail').textContent; return {face,d}`)
  assert.deepEqual(r.face, [])
  for (const w of ['攻擊傷害', '巢穴', '今局收集', '戰報']) assert.ok(r.d.includes(w), w)
})

test('an icon that ends the run asks first', T, async () => {
  const r = await js(`const run=G; document.getElementById('restartBtn2').click(); const asked=document.getElementById('itemSheet').classList.contains('on')&&G===run; document.getElementById('isBack').click(); openShop(); document.getElementById('extractBtn').click(); const asked2=document.getElementById('itemSheet').classList.contains('on')&&!G.extracted; document.getElementById('isConfirm').click(); return {asked,asked2,done:G.extracted===true}`)
  assert.deepEqual(r, { asked: true, asked2: true, done: true })
  assert.deepEqual(page.errors, [])
})
