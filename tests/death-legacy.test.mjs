// What a death leaves for the next run (Hector 2026-12-03, layers 3 + 2): an intel card of the lair boss that killed you, marks on
// its body next time, an early tell after three deaths, a host who remembers, and a story picture that fills in.
// Deaths here are real: the boss walks into the player and the game's own die() runs. NH_URL=https://… judges the deployed game.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { openPlay } from './lib/play-page.mjs'

let game, page, js
// The 6,494-row species list is not under test here, and building it on a busy machine takes longer than every death together.
const HELP = `window._nhCodexEntriesCached=()=>[]; window.DL={
  fresh(src){ SAVE=normalizeSave({...defaultSave(),tut:{state:"done"},...(src||{})}); w2Init(); persistSave(); },
  run(){ newGame(); launchRun(); hideAll(); G.mode="play"; G.enemies=[]; G.pickups=[]; G.weapons=[]; G.pet=null; },
  boss(type,dx){ const e=spawnEnemy(type,G.player.x+(dx||0),G.player.y)||G.enemies[G.enemies.length-1]; const l=LAIRS.find(l=>l.boss===type); if(l) e.lairId=l.id; e.woken=true; return e; },
  die(type,asleep){ DL.run(); if(asleep){ const z=DL.boss(asleep,60); z.woken=false; z.spd=0; } const e=DL.boss(type,4); for(let i=0;i<400&&G.endKind!=="die";i++){ G.player.hp=Math.min(G.player.hp,1); G.player.mercyT=0; G.player.shieldT=0; e.x=G.player.x+4; e.y=G.player.y; G.pickups=[]; update(.05); } const how=G.endKind; G.endTimer=-1; showDeathChoice(); return how; },
  // what one frame paints near the boss: icons by name, and whether the gauge's dark track is there
  paint(type,prep){ DL.run(); const e=DL.boss(type,70); e.poise=50; e.hp=e.maxHp; e.dashT=e.shootT=e.slamT=9; (prep||(()=>{}))(e); const icons=[], bars=[], di=window.drawIcon, fr=ctx.fillRect; window.drawIcon=(c,n,x,y,...r)=>{ if(Math.hypot(x-e.x,y-e.y)<e.r+90) icons.push(n); di(c,n,x,y,...r); }; ctx.fillRect=function(x,y,w,h){ if(h===4&&w===Math.max(26,e.r*1.7)&&Math.abs(x-(e.x-w/2))<.01) bars.push(w); return fr.apply(ctx,arguments); };
    try{ G.cam.x=e.x-viewW()/2; G.cam.y=e.y-viewH()/2; render(); } finally { window.drawIcon=di; delete ctx.fillRect; } updateHUD(); return {icons,gauge:bars.length>0,header:$("bossPoiseWrap").classList.contains("on")}; } };`
before(async () => { game = await openPlay(); ({ page, js } = game); await js(HELP) }, { timeout: 90000 })
after(() => game?.close())
const shot = async n => { if (process.env.NH_SHOTS) { await new Promise(r => setTimeout(r, 1700)); await page.screenshot(`${process.env.NH_SHOTS}/${n}.png`) } }
const size = (width, height) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true })
const reload = async () => { await js('window.__nhReady=false; location.reload()').catch(() => {}); await page.waitFor('document.readyState==="complete" && window.__nhReady && !window.DL'); await js(HELP) }
const card = type => js(`renderCodex(); const c=document.querySelector('#intelRows [data-intel="${type}"]'); return c&&{tier:c.dataset.intelTier, open:c.querySelectorAll(".intel-mark:not(.off):not(.tell)").length, weak:!!c.querySelector(".intel-weak:not(.off)"), tell:!!c.querySelector(".tell:not(.off)"), n:c.querySelector(".intel-n").textContent}`)

test('intel: each death to the same boss opens more, and a reload keeps it', async () => {
  await js('DL.fresh()')
  assert.equal(await card('leishen'), null, 'never killed by it: no card')
  const want = [{ tier: '1', open: 1, weak: false, tell: false, n: '1' }, { tier: '2', open: 2, weak: true, tell: false, n: '2' }, { tier: '3', open: 2, weak: true, tell: true, n: '3' }]
  for (const w of want) {
    assert.equal(await js('return DL.die("leishen")'), 'die')
    assert.deepEqual(await card('leishen'), w)
    await reload() // the record comes back from localStorage, nothing is set by hand
    assert.deepEqual(await card('leishen'), w, 'after a reload')
  }
})

test('the boss that landed the hit is the killer, not one asleep nearby', async () => {
  await js('DL.fresh()')
  const r = await js('DL.die("luwu","xingtian"); return {title:$("deathTitle").textContent, by:SAVE.intel.by}')
  assert.match(r.title, /陸吾/)
  assert.deepEqual(r.by, { luwu: 1 })
})

test('going home is not a death, a swarm death names no boss', async () => {
  const r = await js(`DL.fresh(); DL.run(); G.extracted=true; showEnd(); const home={...SAVE.intel}; DL.run(); G.lastHurtType="swarm"; die(); G.endTimer=-1; showDeathChoice(); return {home, swarm:SAVE.intel}`)
  assert.deepEqual(r, { home: { deaths: 0, by: {} }, swarm: { deaths: 1, by: {} } })
})

test('on its body: gauge and weakness only for a boss that has killed you; never in the header', async () => {
  await js('DL.fresh({intel:{deaths:3,by:{luwu:3}}})')
  const r = await js('return {known:DL.paint("luwu"), unknown:DL.paint("xingtian"), weak:ELEM_ICON[ENEMIES.luwu.weakness]}')
  assert.equal(r.known.gauge, true); assert.ok(r.known.icons.includes(r.weak), 'the weakness mark is painted')
  assert.equal(r.unknown.gauge, false)
  assert.ok(!r.unknown.icons.includes(await js('return ELEM_ICON[ENEMIES.xingtian.weakness]')))
  assert.deepEqual([r.known.header, r.unknown.header], [false, false])
  const old = await js('const t=Object.keys(ENEMIES).find(k=>ENEMIES[k].boss&&!LAIRS.some(l=>l.boss===k)); return t?DL.paint(t).gauge:true')
  assert.equal(old, true, 'a boss with no lair keeps its gauge')
})

test('third death: the next move is shown before it starts, and nothing about the move changes', async () => {
  const tell = n => js(`DL.fresh({intel:{deaths:${n},by:{luwu:${n},xingtian:${n}}}}); const at=(type,k,v)=>{ let t; DL.paint(type,e=>{ e[k]=v; t=intelTell(e); }); return t&&t.icon; };
    return [at("luwu","dashT",1.2), at("luwu","dashT",2.4), at("xingtian","slamT",1.2), DL.paint("luwu",e=>{e.dashT=1.2}).icons.includes("dash")]`)
  assert.deepEqual(await tell(3), ['dash', null, 'ground', true])
  assert.deepEqual(await tell(2), [null, null, null, false])
  const wind = n => js(`DL.fresh({intel:{deaths:${n},by:{luwu:${n}}}}); DL.run(); const e=DL.boss("luwu",200); e.dashState=0; e.dashT=.1; let steps=0; G.player.hp=G.player.maxHp=1e6; while(e.dashState!==2&&steps<200){ update(.02); steps++; } return steps`)
  assert.equal(await wind(3), await wind(0), 'the wind-up lasts as long as before')
})

test('every lair boss can fill a card: known moves, different icons, a weakness, a picture', async () => {
  const bad = await js(`return LAIRS.map(l=>l.boss).filter(b=>{ const m=intelMoves(b); return !m.length||m.some(x=>!DawnGlyph.has(SIGN_ID[x.icon]||x.icon)||x.icon==="warn")||new Set(m.map(x=>x.icon)).size!==m.length||!ELEM_ICON[ENEMIES[b].weakness]||!SPR[ENEMIES[b].spr]||!isLairBossType(b); })`)
  assert.deepEqual(bad, [])
})

test('the host remembers: the same host says another line on the third death to 陸吾, and names it', async () => {
  const r = await js(`const o={}; for(const h of DEATH_HOSTS){ const i=DEATH_HOSTS.indexOf(h); o[h]=[1,2,3].map(n=>{ DL.fresh({deathHostN:i,intel:{deaths:n-1,by:n>1?{luwu:n-1}:{}}}); DL.die("luwu"); return $("deathBark").textContent; }); } return o`)
  for (const [h, [one, two, three]] of Object.entries(r)) {
    assert.equal(new Set([one, two, three]).size, 3, h)
    assert.ok(!one.includes('陸吾'), `${h}: first time is comfort`)
    assert.match(three, /又係陸吾，第 3 次|又係陸吾，第 3 筆/)
  }
})

test('host lines: three stages per cause, two per first-wave lair boss, one sentence each', async () => {
  const r = await js(`const t1=LAIRS.filter(l=>LAIR_WAVE[l.id]===1).map(l=>l.boss); return {t1,lines:DEATH_LINES}`)
  assert.equal(r.t1.length, 4)
  for (const [h, H] of Object.entries(r.lines)) {
    for (const c of ['boss', 'elite', 'hazard', 'swarm']) assert.equal(new Set(H[c]).size, 3, `${h} ${c}`)
    for (const b of r.t1) { assert.equal(H[b]?.length, 2, `${h} ${b}`); assert.match(H[b][1], /\{name\}.*\{n\}/) }
    for (const l of Object.values(H).flat()) assert.equal((l.match(/[。！？]/g) || []).length, 1, l)
  }
})

test('story picture: cells = shards, lit = collected, and the new piece lights up at the settlement', async () => {
  const cells = q => `[...document.querySelectorAll("${q} [data-shard-cell]")].map(c=>c.dataset.shardCell)`
  const r = await js(`const o=[]; for(const ids of [[],["kunlun","jiushou"],LORE_SHARDS.map(s=>s.lair)]){ DL.fresh({totals:{runs:3},lore:{shards:ids}}); menuTab="vault"; renderMenu(); o.push({want:ids.length, total:LORE_SHARDS.length, c:${cells('#loreRows')}}); } return o`)
  for (const x of r) { assert.equal(x.c.length, x.total); assert.equal(x.c.filter(v => v === 'lit').length, x.want) }
  const d = await js(`DL.fresh(); DL.die("luwu"); const q=[...document.querySelectorAll("#deathDelivery [data-shard-cell]")]; return {lit:q.filter(c=>c.dataset.shardCell==="lit").map(c=>c.dataset.lore), fresh:q.filter(c=>c.classList.contains("just-lit")).map(c=>c.dataset.lore), anim:getComputedStyle(q[0]).animationName, words:$("deathDelivery").querySelector(".lore-puzzle").textContent}`)
  assert.deepEqual(d, { lit: ['kunlun'], fresh: ['kunlun'], anim: 'loreLit', words: '' })
})

test('death screen: every choice is on the first screen, and the card opens its words', async () => {
  for (const [w, h] of [[390, 844], [320, 640]]) {
    await size(w, h)
    for (const boss of ['luwu', 'leishen']) {
      await js(`DL.fresh({deathHostN:2,intel:{deaths:2,by:{${boss}:2}}}); DL.die("${boss}")`); await new Promise(r => setTimeout(r, 500))
      const b = await js('return ["continueBtn","skyReviveBtn","finishBtn"].map(i=>Math.round($(i).getBoundingClientRect().bottom))')
      await shot(`death-${w}-${boss}`)
      assert.ok(b.every(y => y <= h), `${w}x${h} ${boss}: ${b}`)
      const long = await js('return [...document.querySelectorAll("#deathOverlay .plaque *")].filter(x=>x.checkVisibility()&&!x.closest("button")&&[...x.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&x.textContent.trim().length>45).map(x=>x.textContent.slice(0,30))')
      assert.deepEqual(long, [], `${w}x${h} ${boss}: no paragraph before 詳情 is opened`)
    }
  }
  await js('DL.fresh(); DL.die("leishen")'); await new Promise(r => setTimeout(r, 500))
  const at = await js('const r=document.querySelector("#deathDelivery .intel-card").getBoundingClientRect(); return {x:r.left+20,y:r.top+r.height/2}')
  const touch = type => page.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [at] })
  await touch('touchStart'); await new Promise(r => setTimeout(r, 600)); await touch('touchEnd')
  const d = await js('return {on:$("detailOverlay").classList.contains("on"), body:$("detailBody").textContent}')
  assert.equal(d.on, true, 'long press opens the detail layer'); assert.match(d.body, /擂鼓震雷/); assert.ok(!d.body.includes('雷撲'), 'the second move is still closed')
  await shot('detail-320'); await js('closeDetail()')
  const press = async id => { const c = await js(`const e=$("${id}")||document.querySelector("${id}"); e.scrollIntoView({block:"nearest"}); const r=e.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}`); for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, ...c, button: 'left', clickCount: 1 }) }
  await press('#deathMore summary')
  const more = await js('return {open:$("deathMore").open, recap:$("deathRecap").checkVisibility(), text:$("deathMore").textContent}')
  assert.deepEqual([more.open, more.recap], [true, true], 'a real press opens the details'); assert.match(more.text, /死因：雷神/); assert.match(more.text, /兩條續命路並存/)
  const click = await js('$("finishBtn").scrollIntoView({block:"nearest"}); const r=$("finishBtn").getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}')
  for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, ...click, button: 'left', clickCount: 1 })
  assert.equal(await js('return $("endOverlay").classList.contains("on")'), true, 'a real press on 收尾 settles the run')
  await shot('end-320')
})

test('codex and collection: on a 320 px phone nothing is wider than the screen', async () => {
  await size(320, 640)
  for (const [tab, sel] of [['codex', '#intelRows'], ['vault', '#loreRows']]) {
    const r = await js(`DL.fresh({totals:{runs:9},intel:{deaths:7,by:{luwu:4,leishen:2,xingtian:1}},lore:{shards:["kunlun","tianmen","duanshou","qionglin","hundunyuan","jiushou"]}}); hideAll(); G.mode="menu"; $("menuOverlay").classList.add("on"); setMenuTab("${tab}"); renderMenu(); const el=document.querySelector("${sel}"); el.scrollIntoView({block:"center"}); const p=el.getBoundingClientRect(); return {w:p.width, over:[...el.querySelectorAll("*")].filter(x=>!x.closest("svg")&&x.getBoundingClientRect().right>p.right+1).length}`)
    await shot(`menu-${tab}`)
    assert.ok(r.w > 200, tab); assert.equal(r.over, 0, tab)
  }
})

test('old and damaged saves load with a safe record', async () => {
  const r = await js(`return [{totals:{runs:4},deathHostN:4,bank:77},{intel:null},{intel:{deaths:"x",by:{luwu:-2,nope:5,xingtian:2.9}}},{intel:{deaths:1e9,by:[]}}].map(s=>{ const n=normalizeSave(s); return [n.intel,n.bank]; })`)
  assert.deepEqual(r, [[{ deaths: 4, by: {} }, 77], [{ deaths: 0, by: {} }, 0], [{ deaths: 0, by: { xingtian: 2 } }, 0], [{ deaths: 9999, by: {} }, 0]])
})
