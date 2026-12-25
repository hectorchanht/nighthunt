// Hector's phone, 2026-11-30: a fresh start opened with a gear notice over the HUD, and red lair rings /
// 「出雲深淵 重生 0:00」 with no monster. This plays the real page in Chrome (390x844, touch).
//   npm test                                      this checkout
//   NH_ROOT=<dir> node --test start-flow.test.mjs another checkout (used to prove it fails before the fix)
//   NH_URL=https://nighthunt.dawnstudio.app/ node --test start-flow.test.mjs   the deployed game
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { openPage, serveDir } from "./lib/cdp.mjs";

const root = process.env.NH_ROOT || fileURLToPath(new URL("..", import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let srv, page;
const js = expr => page.evaluate(`JSON.stringify((()=>{${expr}})())`).then(x => x === undefined ? x : JSON.parse(x));
const tap = async id => { await sleep(450); await page.evaluate(`document.getElementById("${id}").click()`); await sleep(150); };
const shot = name => process.env.NH_SHOTS && page.screenshot(`${process.env.NH_SHOTS}/${name}.png`);
// every surface that can cover the battlefield, if it is on screen right now
const covers = () => js(`return [...document.querySelectorAll(".overlay.on,#gearToast,#eventToast,#radarToast,#bossCard,#lootCard,#lootChoice,#hint")]
  .filter(e=>{const c=getComputedStyle(e),r=e.getBoundingClientRect();return c.display!=="none"&&c.visibility!=="hidden"&&+c.opacity>.05&&r.width>0}).map(e=>e.id+": "+e.textContent.trim().slice(0,60))`);

before(async () => {
  srv = process.env.NH_URL ? null : await serveDir(root);
  page = await openPage((process.env.NH_URL || srv.url) + "play/", { width: 390, height: 844 });
  await page.waitFor('document.readyState==="complete" && window.__nhReady', 60000);
});
after(async () => { await page?.close(); srv?.close(); });

test("fresh player: title, story slice (sky-rift, guardian, campfire), prep, then a battlefield with zero popups", async () => {
  assert.equal(await js("return (SAVE.totals.runs||0)"), 0, "must start from no save");
  await tap("titleEnterBtn");
  const told = [];
  for (let i = 0; i < 3; i++) {
    told.push(await js('return $("storyTitle").textContent+" "+$("storyText").textContent'));
    await shot("story" + i);
    await tap("storyNextBtn");
  }
  for (const w of ["玉由天跌落", "守巢者", "營火"]) assert.ok(told.join("|").includes(w), `story never tells ${w}: ${told.join(" | ")}`);
  await tap("prepStartBtn");
  await page.waitFor('G.mode==="play" && G.started', 5000);
  for (let i = 0; i < 18; i++) { assert.deepEqual(await covers(), [], "popup at start"); await sleep(250); }
  // a notice raised while the teaching bar is up waits in the queue and pops right after it
  const queued = await js('return {fired:window.__worldWatch.fired, q:announceQueue.map(a=>JSON.stringify(a)).join().slice(0,200)}');
  assert.equal(queued.fired, 0, `reading the first hint for 4 s must not count as a crash: ${JSON.stringify(queued)}`);
  const bar = await js('const a=$("tutBar").getBoundingClientRect(), b=document.getElementById("hud").getBoundingClientRect(); return {on:a.height>0, top:a.top, hud:b.bottom}');
  assert.ok(!bar.on || bar.top >= bar.hud - 1, `teaching bar covers the HUD: ${JSON.stringify(bar)}`);
  await shot("start");
});

test("stepping into a red ring: the alarm has a guardian on screen, awake within 5 s of play, no HP lost meanwhile", async () => {
  // the new player has done the first lesson; the lair lesson (which stops the world) is still to come
  await page.evaluate('jitDone("move"); G.enemies=G.enemies.filter(e=>e.lairId); G.spawnT=999; G.hordeT=999; 0');
  const start = await js('const l=lairById("kunlun"); G.player.x=l.x-105; G.player.y=l.y; G.player.hp=G.player.maxHp; window.__clk=0; const at=announceTick; announceTick=r=>{ window.__clk+=r; at(r); }; tickLairTriggers(); return {warn:!!l.warnAt, there:G.enemies.some(e=>!e.dead&&e.lairId==="kunlun"), hp:G.player.hp}');
  assert.deepEqual([start.warn, start.there], [true, true], "alarm and guardian must come in the same tick");
  // seconds as the loop counts them for a player: a headless frame can be slow, and the loop caps each frame's step
  const t0 = Date.now(); let s, alarmShot = false;
  do {
    await sleep(100);
    s = await js('const l=lairById("kunlun"), e=G.enemies.find(e=>e.lairId==="kunlun"); return {clk:window.__clk, woken:!!(e&&e.woken&&l.woken), hp:G.player.hp, warn:!!l.warnAt, sx:e?(e.x-G.cam.x)/viewW():-1, sy:e?(e.y-G.cam.y)/viewH():-1}');
    if (s?.clk > 0.5 && !alarmShot) { alarmShot = true; await shot("alarm"); }
    if (!s.woken) assert.equal(s.hp, start.hp, "HP dropped during the lesson");
  } while (!s.woken && s.clk < 5 && Date.now() - t0 < 45000);
  assert.ok(s.woken, `alarm rang, guardian still asleep after 5 s of play: ${JSON.stringify(s)}`);
  assert.ok(s.sx > 0 && s.sx < 1 && s.sy > 0 && s.sy < 1, `guardian is off screen: ${JSON.stringify(s)}`);
  await sleep(300); await shot("awake");
});

test("a HUD row appearing (resize) never flashes an empty battlefield", async () => {
  // resize() clears the canvas; the stale map layer behind it shows until the next draw
  const painted = await js('resize(); const d=ctx.getImageData(0,0,canvas.width,canvas.height).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]) n++; return n/(d.length/4)');
  assert.ok(painted > 0.95, `only ${Math.round(painted * 100)}% of the battlefield is painted right after a resize`);
});

test("the alarm line stays inside a phone screen, wherever the player stands", async () => {
  const r = await js(`const real=ctx.fillText, out=[], keep=G.cam.x; const Z=viewW();
    ctx.fillText=function(t,x,y,mw){ if(/守巢者驚醒中/.test(t)){ const h=Math.min(mw||1e9,this.measureText(t).width)/2; out.push([x-h-G.cam.x, x+h-G.cam.x-viewW()]); } return real.apply(this,arguments); };
    try{ for(const dx of [20, Z/2, Z-20]){ for(const m of G.nums) m.on=false; dmgNum(G.cam.x+dx, G.player.y, "相柳毒澤 — 守巢者驚醒中…（3 秒・離圈可取消）", "#e0684a", true); render(); } }
    finally{ delete ctx.fillText; for(const m of G.nums) m.on=false; } return out;`);
  assert.ok(r.length >= 3, "the alarm line was never drawn");
  for (const [left, right] of r) assert.ok(left >= 0 && right <= 3, `alarm line is cut: ${left.toFixed()} left, ${right.toFixed()} past the right edge`);
});

test("alarm and wake play their pixelfx effects", async () => {
  const fx = await js("return window.NHFX && NHFX.stats");
  assert.ok(fx && fx.alarm >= 1 && fx.wake >= 1 && fx.drawn > 0 && fx.errors === 0, JSON.stringify(fx));
});

test("respawn countdown at 0 puts the guardian back in the same tick", async () => {
  const r = await js('jitSkipAll(); const l=lairById("kunlun"); G.player.x=WORLD.w/2; G.player.y=WORLD.h/2; G.player.hp=G.player.maxHp=1e6; G.enemies=G.enemies.filter(e=>e.lairId!=="kunlun"); l.alive=false; l.woken=false; l.respawnT=0.04; G.mode="play"; update(0.05); return {alive:l.alive, n:G.enemies.filter(e=>!e.dead&&e.lairId==="kunlun").length}');
  assert.deepEqual(r, { alive: true, n: 1 });
});

test("a lair whose gate is shut never claims a respawn or a boss, and every other open lair can spawn its guardian", async () => {
  const r = await js(`const w=G.wave; G.wave=999; update(0.05); showPause0=null;
    const shut=G.lairs.filter(l=>{ const g=_NH_LAIR_GATES[l.id]; return g&&!g(); });
    const lies=shut.filter(l=>/重生|首領在/.test(typeof lairStateTxt==="function"?lairStateTxt(l):(l.alive?"首領在":"重生 0:00"))).map(l=>l.id);
    const keep=G.enemies; let empty=[];
    for(const l of G.lairs.filter(l=>!shut.includes(l))){ G.enemies=[]; let b=null; try{ b=spawnLairBoss(l); }catch(e){} if(!b) empty.push(l.id); }
    G.enemies=keep; G.wave=w; return {shut:shut.length, izumo:shut.some(l=>l.id==="izumo"), lies:lies.length, sample:lies.slice(0,3), empty}`);
  assert.ok(r.shut > 0 && r.izumo, "fixture: 出雲深淵 must be gated for a new player");
  assert.deepEqual([r.lies, r.empty], [0, []], JSON.stringify(r));
});

test("shut or sealed lairs are never drawn with the red alarm ring", async () => {
  const r = await js(`const real=ctx.arc, stroke=ctx.stroke; let cur=null; const red={};
    const seen=l=>{ G.cam.x=clampCamAxis(l.x-viewW()/2,viewW(),WORLD.w); G.cam.y=clampCamAxis(l.y-viewH()/2,viewH(),WORLD.h); let hit=false;
      ctx.arc=function(x,y,rad){ cur=[x,y,rad]; return real.apply(this,arguments); };
      ctx.stroke=function(){ if(cur&&cur[0]===l.x&&cur[1]===l.y&&cur[2]===LAIR_WAKE_R&&/^rgba\\(255, 84, 64/.test(ctx.strokeStyle)) hit=true; return stroke.apply(this,arguments); };
      render(); return hit; };
    const w=G.wave, lairs=G.lairs; G.wave=999;
    try{ const one=id=>{ const l=lairs.find(l=>l.id===id); G.lairs=[l]; return seen(l); };
      const late=lairs.find(l=>l.alive&&_NH_LAIR_GATES[l.id]&&!_NH_LAIR_GATES[l.id]());
      return {open:one("kunlun"), izumo:one("izumo"), late:late?[late.id,one(late.id)]:null}; }
    finally{ delete ctx.arc; delete ctx.stroke; G.wave=w; G.lairs=lairs; }`);
  assert.equal(r.open, true, "an open lair keeps its red ring (proves the probe sees rings)");
  assert.equal(r.izumo, false, "出雲深淵 is shut but shows a red ring");
  assert.ok(!r.late || r.late[1] === false, `red ring with no guardian behind it: ${r.late}`);
});

test("returning player: a kept starred weapon is stored without any notice over the HUD, now or on the next start", async () => {
  const r = await js(`G.kills=1; G.pendingLoot=null; const n=capCatCap("w"); G.weapons=[]; for(let i=0;i<n;i++) G.weapons.push({key:"jadeshot",lv:1,tier:1,cd:0,stars:2});
    const before=G.runFinds.length; applyAutoGear({key:"jadeshot",stars:0,god:null},"equip");
    return {stored:G.runFinds.length-before, weapons:G.weapons.length===n}`);
  assert.deepEqual(r, { stored: 1, weapons: true });
  assert.deepEqual((await covers()).filter(x => x.startsWith("gearToast")), []);
  await page.evaluate("SAVE.totals.runs=5; SAVE.tut.state='done'; persistSave(); newGame(); launchRun(); 0");
  for (let i = 0; i < 6; i++) { assert.deepEqual((await covers()).filter(x => /gearToast|舊裝/.test(x)), []); await sleep(200); }
});

test("no uncaught page error in the whole run", () => assert.deepEqual(page.errors, []));
