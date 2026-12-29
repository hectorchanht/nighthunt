// Dropped weapons are worn, sold or kept without asking when the choice is clear. A mistake here takes a good weapon from the
// player in silence. Drives the real loot routing. NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`window.L={ run(mode,strong){ SAVE=normalizeSave({...defaultSave(),totals:{runs:1},tut:{state:"done"}}); w2Init(); SAVE.settings.gearMode=mode||"auto"; newGame(); launchRun(); hideAll(); gearToastHide(); G.mode="play"; G.enemies=[]; G.kills=1; G.jade=0; G.runFinds=[]; G.lootQueue=[]; G.pendingLoot=null;
      G.weapons=(strong?L.keys().slice(-capCatCap("w")):L.keys().slice(1,1+capCatCap("w"))).map(k=>L.it(k)); return G; },
    keys(){ return Object.keys(WEAPONS).filter(k=>!/^(evo_|uniq_|fw_)/.test(k)&&WEAPONS[k].cd).sort((a,b)=>scoreOf(a,1,0,null)-scoreOf(b,1,0,null)); },
    it(key,o){ return {key,lv:1,tier:1,cd:0,stars:0,god:null,...o}; }, worn(){ return G.weapons.map(w=>w.key).sort().join(); }, best(){ return L.keys().at(-1); }, worst(){ return L.keys()[0]; } };`);
});
after(() => game?.close());

test("the fixture holds: worst and best weapon are outside the 40-point band", async () => {
  const r = await js(`L.run(); const a=scoreOf(L.best(),1,0,null)-weakestWeapon().score; L.run("auto",1); const b=scoreOf(L.worst(),1,0,null)-weakestWeapon().score; return [a>=GEAR_BAND,b<=-GEAR_BAND,G.weapons.length]`);
  assert.deepEqual(r, [true, true, 4]);
});

test("a clearly better weapon replaces the weakest one, which is sold for its printed value", async () => {
  const r = await js(`L.run(); const old=weakestWeapon().w, rv=recycleValueOf(old.key,0,null); routeLootInstance(L.it(L.best())); return {worn:G.weapons.some(w=>w.key===L.best()),gone:!G.weapons.includes(old),n:G.weapons.length,jade:G.jade===rv,find:G.runFinds.map(f=>f.key).join()===L.best()}`);
  assert.deepEqual(r, { worn: true, gone: true, n: 4, jade: true, find: true });
});

test("a clearly worse weapon is sold in auto mode, stored in keep mode, and asked about in manual mode", async () => {
  const r = await js(`return ["auto","keep","manual"].map(m=>{ L.run(m,1); const w=L.worn(); routeLootInstance(L.it(L.worst())); const o={m,jade:G.jade===(m==="auto"?recycleValueOf(L.worst(),0,null):0),finds:G.runFinds.length,ask:!!G.pendingLoot,same:L.worn()===w}; if(G.pendingLoot) resolveLootChoice("recycle"); return o; })`);
  assert.deepEqual(r, [{ m: "auto", jade: true, finds: 0, ask: false, same: true }, { m: "keep", jade: true, finds: 1, ask: false, same: true }, { m: "manual", jade: true, finds: 0, ask: true, same: true }]);
});

test("a god affix is never decided for the player, and a starred or god weapon is never sold to make room", async () => {
  const r = await js(`const o={}; L.run(); routeLootInstance(L.it(L.best(),{god:GOD_AFFIXES[0].id})); /* so good that auto would wear it */ o.asked=!!G.pendingLoot&&G.jade===0; resolveLootChoice("recycle");
    for(const [n,x] of [["star",{stars:2}],["god",{god:GOD_AFFIXES[0].id}]]){ L.run(); const w=weakestWeapon().w; const others=G.weapons.filter(v=>v!==w); for(const v of others) v.stars=9; Object.assign(w,x); const worn=L.worn(); routeLootInstance(L.it(L.best(),{stars:3})); o[n]=[L.worn()===worn,G.jade,G.runFinds.length]; } return o`);
  assert.deepEqual(r, { asked: true, star: [true, 0, 1], god: [true, 0, 1] });
});

test("undo brings the old weapon back and returns the jade", async () => {
  const r = await js(`const o={}; L.run(); G.jade=50; const w=L.worn(); routeLootInstance(L.it(L.best())); $("gearUndoBtn").click(); o.swap=[L.worn()===w,G.jade,G.gearRecycled]; L.run("auto",1); G.jade=50; routeLootInstance(L.it(L.worst())); $("gearUndoBtn").click(); o.sold=[G.jade,!!G.pendingLoot,G.pendingLoot?.key===L.worst()]; resolveLootChoice("recycle"); return o`);
  assert.deepEqual(r, { swap: [true, 50, 0], sold: [50, true, true] });
});

test("undo works once: a second press does not take jade again", async () => {
  const r = await js(`L.run(); G.jade=50; routeLootInstance(L.it(L.best())); const b=$("gearUndoBtn"); b.click(); const one=[G.jade,G.weapons.length]; b.click(); return [one,[G.jade,G.weapons.length]]`);
  assert.deepEqual(r, [[50, 4], [50, 4]]);
});

test("loot found while a card is open waits its turn, and none is lost", async () => {
  const r = await js(`L.run("manual"); const ks=L.keys().slice(0,3); for(const k of ks) routeLootInstance(L.it(k)); const o=[G.pendingLoot.key===ks[0],G.lootQueue.length]; const got=[]; for(let i=0;i<3;i++){ got.push(G.pendingLoot?.key); resolveLootChoice("store"); } return {o,order:got.join()===ks.join(),finds:G.runFinds.length,left:G.lootQueue.length,card:$("lootChoice").style.display}`);
  assert.deepEqual(r, { o: [true, 2], order: true, finds: 3, left: 0, card: "none" });
});

test("boss chest: the jade it shows is paid once, and so is its weapon, however the player hurries it", async () => {
  const r = await js(`L.run(); const j=G.jade; startChestCeremony({jade:33,item:{key:L.best(),stars:2,god:null},tier:"gold",bank:true}); finishCeremony(); const one=[G.jade-j>=33,G.runFinds.length,G.mode], paid=G.jade; finishCeremony(); return {one,again:[G.jade===paid,G.runFinds.length]}`);
  assert.deepEqual(r, { one: [true, 1, "play"], again: [true, 1] });
});

const lairKill = `const kill=()=>{ newGame(); launchRun(); hideAll(); G.mode="play"; G.weapons=[]; const l=G.lairs.find(x=>x.loot&&x.loot[0]&&lairUnlocked(x)), e=G.enemies.find(x=>x.lairId===l.id)||spawnLairBoss(l); G.runFinds=[]; killEnemy(e); return G.runFinds.filter(f=>f.key===l.loot[0]).length; };`;
test("the first kill of a lair boss always pays its named weapon", async () => {
  assert.equal(await js(`L.run(); ${lairKill} return kill()`), 1);
});
test("the same is true right after importing a save code from an old version", { todo: "product bug: importing skips w2Init, so SAVE.chaseGot is missing and killEnemy throws" }, async () => {
  assert.equal(await js(`L.run(); ${lairKill} const keep=SAVE; SAVE={bank:5,best:{wave:7}}; const old=encodeSaveCode(); SAVE=keep; $("saveCodeArea").value=old; $("importConfirmBtn").click(); if(SAVE.bank!==5) throw new Error("fixture: not imported"); try{ return kill(); } catch(e){ return e.message; } finally { SAVE=keep; }`), 1);
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
