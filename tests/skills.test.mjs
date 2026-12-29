// The three skills and the 玉降 zone, from a real key press to the effect and the cooldown.
// NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`window.K={ run(third){ SAVE=normalizeSave({...defaultSave(),totals:{runs:1},tut:{state:"done"}}); w2Init(); SAVE.unlocks.thirdSkill=!!third; skillsRec().unlocked=skillChainIds().slice(); /* the lessons that open them are jit-teaching.test */ for(const id of skillChainIds()) skillsRec().taught[id]=1; newGame(); launchRun(); hideAll(); G.mode="play"; G.enemies=[]; G.lairs=[]; G.haunt=false; G.weapons=[]; G.waveBeat=null; G.waveT=1e6; G.spawnT=1e6; G.jit.active=null; G.jit.queue=[]; G.player.crit=0; return G; },
    key(code){ const o={code,key:code,bubbles:true,cancelable:true}; window.dispatchEvent(new KeyboardEvent("keydown",o)); window.dispatchEvent(new KeyboardEvent("keyup",o)); },
    foe(dx){ return Object.assign(spawnEnemy("qiongqi",G.player.x+dx,G.player.y,false),{hp:1e4,maxHp:1e4,shield:0,monDodge:0,spd:0}); }, go(s){ for(let i=0;i<Math.round(s*50);i++) update(.02); } };`);
});
after(() => game?.close());

test("dash: moves the player, cannot be hurt while it lasts, and waits for its cooldown", async () => {
  const r = await js(`K.run(); const p=G.player, x=p.x; const open=canDamagePlayer(); K.key("Space"); const on=G.dashT>0, safe=!canDamagePlayer(), cd=G.skills.dash.cd; K.go(.3); const moved=Math.hypot(p.x-x)>40, over=canDamagePlayer(); K.key("Space"); const early=G.dashT>0, kept=G.inputBuf?.a==="dash"; G.inputBuf=null; /* the early press is kept and fired later: take it out */ K.go(cd+.1); K.key("Space"); return {open,on,safe,cd:cd===G.skills.dash.max,moved,over,early,kept,again:G.dashT>0}`);
  assert.deepEqual(r, { open: true, on: true, safe: true, cd: true, moved: true, over: true, early: false, kept: true, again: true });
});

test("nova: hurts and pushes everything inside its ring, nothing outside, and waits for its cooldown", async () => {
  const r = await js(`K.run(); const a=K.foe(60), b=K.foe(-90), far=K.foe(320), ax=a.x; K.key("KeyK"); const hit=e=>e.hp<e.maxHp, h=a.hp; const o={near:hit(a)&&hit(b),far:hit(far),push:a.x>ax,cd:G.skills.burst.cd===G.skills.burst.max}; K.key("KeyK"); o.twice=a.hp<h; G.inputBuf=null; K.go(G.skills.burst.max+.2); a.x=G.player.x+60; a.y=G.player.y; const h2=a.hp; K.key("KeyK"); o.again=a.hp<h2; return o`);
  assert.deepEqual(r, { near: true, far: false, push: true, cd: true, twice: false, again: true });
});

test("aegis: closed until bought; then 3 s of no damage, and the cooldown runs", async () => {
  const r = await js(`K.run(false); K.key("KeyU"); const shut=G.player.shieldT>0; K.run(true); K.key("KeyU"); const on=G.player.shieldT, safe=!canDamagePlayer(); K.go(2.8); const late=!canDamagePlayer(); K.go(.4); return {shut,on,safe,late,over:canDamagePlayer(),cd:G.skills.aegis.cd>0}`);
  assert.deepEqual(r, { shut: false, on: 3, safe: true, late: true, over: true, cd: true });
});

test("zone: needs a full bar, spends it, gives +25% damage for 8 s, then stops", async () => {
  const r = await js(`K.run(); const hit=()=>{ G.enemies=[]; /* a nearby aura beast would soften it */ const e=K.foe(200); damageEnemy(e,100,false,null); e.dead=true; return Math.round(e.maxHp-e.hp); }; G.zone=99; doZone(); const o={early:G.zoneT>0}; o.plain=hit(); G.zone=100; doZone(); o.bar=G.zone; o.t=G.zoneT; o.boost=hit(); K.go(8.1); o.end=G.zoneT<=0; o.after=hit(); return o`);
  assert.deepEqual(r, { early: false, plain: 100, bar: 0, t: 8, boost: 125, end: true, after: 100 });
});

test("healing pack: 35% of full health, one pack each, and none wasted at full health", async () => {
  const r = await js(`K.run(); const p=G.player; p.maxHp=100; p.hp=100; G.healPacks=2; K.key("KeyH"); const full=G.healPacks; p.hp=20; K.key("KeyH"); const one=[Math.round(p.hp),G.healPacks]; p.hp=90; K.key("KeyH"); const top=[p.hp,G.healPacks]; p.hp=20; K.key("KeyH"); return {full,one,top,none:p.hp}`);
  assert.deepEqual(r, { full: 2, one: [55, 1], top: [100, 0], none: 20 });
});

test("a skill the lessons have not opened yet does nothing on its key", async () => {
  const r = await js(`K.run(true); SAVE.skills.unlocked=["dash"]; const e=K.foe(60); K.key("KeyK"); K.key("KeyU"); return [e.hp===e.maxHp,G.skills.burst.cd,G.player.shieldT>0]`);
  assert.deepEqual(r, [true, 0, false]);
});

test("no skill works while the game is paused", async () => {
  const r = await js(`K.run(true); G.zone=100; G.mode="pause"; doDash(); doBurst(); doAegis(); doZone(); const o=[G.dashT>0,G.skills.burst.cd,G.player.shieldT>0,G.zone]; G.mode="play"; return o`);
  assert.deepEqual(r, [false, 0, false, 100]);
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
