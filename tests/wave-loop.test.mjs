// The wave loop is the game: clock, spawns, cap, sweep, shop, next wave, boss every fifth wave. If one link breaks the night
// stops or never ends. Drives the real update() with our own clock, so a slow machine does not decide the result.
// NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  // No weapons and a huge health bar: only the clock can end a wave. until() also takes away drops and the free
  // card of a broken crate (lava breaks them): both rightly stop the clock in mid-wave.
  await js(`window.NW={ run(wave){ SAVE=normalizeSave({...defaultSave(),totals:{runs:1},tut:{state:"done"}}); w2Init(); newGame(); launchRun(); hideAll(); G.mode="play"; G.enemies=[]; G.pickups=[]; G.weapons=[]; G.player.hp=G.player.maxHp=1e6; if(wave) startWave(wave); return G; },
    until(stop,max){ Object.defineProperty(G,"cratePending",{get:()=>0,set(){},configurable:true}); let n=0; while(!stop()&&n<max*20){ G.pickups=[]; update(.05); n++; } return Math.round(n*.05*10)/10; } };`);
});
after(() => game?.close());

test("a normal wave lasts its printed time, brings monsters, and ends in the night market", async () => {
  const r = await js(`return [1,2,3,4].map(w=>{ NW.run(w); G.waveBeat=null; let most=0; const t=NW.until(()=>{ most=Math.max(most,G.enemies.filter(e=>!e.dead&&!e.lairId&&!ENEMIES[e.type].crate).length); return G.mode!=="play"; },90); if(G.mode==="sweep") for(let i=0;i<60&&G.mode==="sweep";i++) updateSweep(.05); return {w,late:Math.abs(t-WAVE_TIME[w])<=.2,monsters:most>0,mode:G.mode,wave:G.wave}; })`);
  for (const [i, x] of r.entries()) assert.deepEqual(x, { w: i + 1, late: true, monsters: true, mode: "shop", wave: i + 1 });
});

test("the next-wave button starts exactly the next wave, with a fresh clock", async () => {
  const r = await js(`NW.run(3); G.waveT=.01; NW.until(()=>G.mode!=="play",2); if(G.mode==="sweep") for(let i=0;i<60&&G.mode==="sweep";i++) updateSweep(.05); const at=G.mode; $("nextWaveBtn").click(); return {at,wave:G.wave,mode:G.mode,t:G.waveT===waveDuration(4),shop:$("shopOverlay").classList.contains("on")}`);
  assert.deepEqual(r, { at: "shop", wave: 4, mode: "play", t: true, shop: false });
});

test("level-ups earned in the wave are offered before the market, all of them", async () => {
  const r = await js(`NW.run(2); G.pendingLevels=2; G.pickups=[]; endWave(); const o=[G.mode]; for(let i=0;i<2;i++){ const b=draftBtns.find(x=>!x.disabled); b.click(); $("isConfirm")?.click(); o.push(G.mode+":"+G.pendingLevels); } return o`);
  assert.deepEqual(r, ["draft", "draft:1", "shop:0"]);
});

test("the wave-end sweep pays every jade on the field once, and then moves on", async () => {
  const r = await js(`NW.run(2); G.pickups=[]; G.jade=0; G.modeId="standard"; dropJade(G.player.x+300,G.player.y,12); dropJade(G.player.x-900,G.player.y,5); const field=G.pickups.reduce((s,p)=>s+p.v,0); const real=window.gainJade; let paid=0; window.gainJade=v=>{ paid+=v; real(v); };
    try{ endWave(); let n=0; while(G.mode==="sweep"&&n<100){ updateSweep(.05); n++; } return {field,paid,left:G.pickups.length,mode:G.mode,fast:n*.05<=1.6,jade:G.jade>=field}; } finally { window.gainJade=real; }`);
  assert.deepEqual(r, { field: 17, paid: 17, left: 0, mode: "shop", fast: true, jade: true });
});

test("boss waves are 5, 10, 15 … and no others; the kind follows the printed schedule", async () => {
  const r = await js(`return Array.from({length:20},(_,i)=>i+1).filter(w=>{ NW.run(w); return G.bossWave; }).map(w=>{ NW.run(w); return w+":"+G.pendingBossKind+":"+G.waveT; })`);
  assert.deepEqual(r, ["5:luwu:0", "10:kaiming:0", "15:luwu:0", "20:kaiming:0"]);
});

test("boss wave: one boss after a 3 s warning, untouchable on entry, and the wave waits for its death", async () => {
  const r = await js(`NW.run(5); const warn=G.bossRef===null; const t=NW.until(()=>G.bossRef,10), b=G.bossRef; const hp=b.hp; damageEnemy(b,50,false,null); const guard=b.hp===hp&&bossGateReason(b)==="spawning";
    NW.until(()=>false,60); return {warn,t:Math.abs(t-3)<=.2,guard,bosses:G.enemies.filter(e=>e.waveBoss).length,mode:G.mode,wave:G.wave,cap:G.enemies.filter(e=>!e.lairId).length<=bossAddsCap()+10}`);
  assert.deepEqual(r, { warn: true, t: true, guard: true, bosses: 1, mode: "play", wave: 5, cap: true });
});

test("boss death leads to the milestone, then the market; from wave 15 the player chooses to go home or deeper", async () => {
  const r = await js(`const end=w=>{ NW.run(w); NW.until(()=>G.bossRef,10); G.bossRef.spawnGuardT=0; G.bossRef.hp=0; killEnemy(G.bossRef); G.pendingLevels=0; G.pickups=[]; G.bossLoot=null; bossDownFlow(); return G.mode; };
    const five=end(5); $("milestoneBtn").click(); const market=G.mode; const deep=end(15); $("delveBtn").click(); return {five,market,deep,after:G.mode,endless:G.endless}`);
  assert.deepEqual(r, { five: "milestone", market: "shop", deep: "nightchoice", after: "shop", endless: true });
});

test("the killed boss really triggers that flow from the running game", async () => {
  // the real loop(), fed our own time and with drawing off: on a machine without a GPU real frames are too slow to wait for
  const r = await js(`NW.run(5); NW.until(()=>G.bossRef,10); const b=G.bossRef; b.spawnGuardT=0; b.engageT=G.time; b.x=G.player.x+60; b.y=G.player.y; G.enemies=[b]; damageEnemy(b,1e9,false,null); const o={dead:b.dead,kind:G.endKind,at:G.mode};
    const keep={render:window.render,safePixiSync:window.safePixiSync,requestAnimationFrame:window.requestAnimationFrame}; window.render=window.safePixiSync=()=>{}; window.requestAnimationFrame=()=>0; let n=0, t=performance.now();
    try{ while(G.mode!=="milestone"&&G.mode!=="draft"&&n<400){ loop(t+=33); n++; } } finally { Object.assign(window,keep); } o.end=G.mode==="milestone"||G.mode==="draft"||G.mode; return o`);
  assert.deepEqual(r, { dead: true, kind: "boss", at: "play", end: true });
});

test("the monster cap holds: a full field gets no ordinary spawn, and room lets them in again", async () => {
  // lair guardians return by their own rule, so only the others are counted
  const r = await js(`NW.run(4); G.haunt=false; G.waveBeat=null; G.waveT=30; G.enemies=[]; while(G.enemies.length<enemyCapNow()){ spawnEnemy("qiongqi",G.player.x+700,G.player.y); G.enemies.at(-1).hp=1e9; }
    const wild=()=>G.enemies.filter(e=>!e.lairId).length, tick=()=>{ for(let i=0;i<60;i++){ G.spawnT=0; update(.016); } }; const full=wild(); tick(); const after=wild(); G.enemies=G.enemies.slice(0,10); tick(); return {full:full===enemyCapNow(),after:after===full,open:wild()>10}`);
  assert.deepEqual(r, { full: true, after: true, open: true });
});

test("the cap follows the clock but never passes the phone limit", async () => {
  const r = await js(`NW.run(1); return [0,59,60,300,3600].map(t=>{ G.time=t; return enemyCapNow(); })`);
  assert.deepEqual(r, [90, 90, 100, 100, 100]);
});

test("monsters gain health with the wave, not contact damage", async () => {
  const r = await js(`const at=w=>{ NW.run(1); G.wave=w; const e=spawnEnemy("qiongqi",500,500,false); return [e.maxHp,e.dmg]; }; const a=at(1), b=at(8); return {hp:Math.abs(b[0]/a[0]-Math.pow(1.17,7))<1e-6,dmg:a[1]===b[1],base:a[0]===ENEMIES.qiongqi.hp}`);
  assert.deepEqual(r, { hp: true, dmg: true, base: true });
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
