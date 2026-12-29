// Every place that takes or gives jade outside the run result: camp, territory, refund, reroll, sky-jade revive, missions,
// patrol rewards, tester code, region codex. A wrong number here is the player's money. Real buttons where there is one.
// NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`window.M={ save(s){ SAVE=normalizeSave({...defaultSave(),totals:{runs:1},tut:{state:"done"},...s}); w2Init(); newGame(); },
    camp(s){ M.save(s); hideAll(); $("menuOverlay").classList.add("on"); G.mode="menu"; renderMenu(); },
    run(s){ M.save(s); launchRun(); hideAll(); G.mode="play"; G.enemies=[]; return G; },
    again(){ return normalizeSave(JSON.parse(localStorage.getItem(SAVE_KEY))); }, // what a reload gives
    btn(q){ const b=document.querySelector(q); if(!b) throw new Error("no button "+q); return b; } };`);
});
after(() => game?.close());

test("camp: every upgrade takes its printed price for one level, stops at the top, and refuses when jade is short", async () => {
  const r = await js(`return META_DEFS.map(d=>{ const q='[data-meta="'+d.key+'"]'; M.camp({bank:1e5}); let right=true; for(let l=0;l<d.max;l++){ const b=SAVE.bank; M.btn(q).click(); right=right&&b-SAVE.bank===d.cost(l)&&SAVE.meta[d.key]===l+1; } const top=SAVE.bank; M.btn(q).click(); const stop=SAVE.bank===top&&SAVE.meta[d.key]===d.max;
    M.camp({bank:d.cost(0)-1}); M.btn(q).click(); return {k:d.key,right,stop,poor:SAVE.bank===d.cost(0)-1&&!SAVE.meta[d.key]}; })`);
  assert.equal(r.length, 8);
  for (const x of r) assert.deepEqual(x, { k: x.k, right: true, stop: true, poor: true });
});

const keepsUpgrade = keys => js(`return ${JSON.stringify(keys)}.filter(k=>{ M.camp({bank:1e4}); M.btn('[data-meta="'+k+'"]').click(); return M.again().meta[k]!==1; })`);
test("camp: a bought upgrade is still there after a reload", async () => {
  const all = await js("return META_DEFS.map(d=>d.key)");
  assert.deepEqual(await keepsUpgrade(all.filter(k => k !== "capacity")), []);
});
test("camp: the bag upgrade is still there after a reload", { todo: "product bug: normalizeSave drops meta.capacity" }, async () => {
  assert.deepEqual(await keepsUpgrade(["capacity"]), []);
});

test("camp: an upgrade changes the next run by the amount on its card", async () => {
  const r = await js(`const p=m=>{ M.save({meta:m}); const x=G.player; return [x.maxHp,x.dmgMul,x.atkMul,x.spd,x.crit,x.magnet,x.armor,capBudget()]; }; const a=p({}), b=p({hp:1,dmg:1,atk:1,spd:1,crit:1,magnet:1,armor:1}); return a.map((v,i)=>Math.round((i===3?b[i]/v:b[i]-v)*1000)/1000)`);
  assert.deepEqual(r, [8, 0.04, 0.04, 1.03, 0.02, 12, 1, 0]);
});

test("camp unlocks: printed price once, stackable ones up to their limit", async () => {
  const r = await js(`return UNLOCK_DEFS.map(d=>{ M.camp({bank:1e4}); const max=d.max||1; for(let i=0;i<max+2;i++) M.btn('[data-unlock="'+d.key+'"]').click(); return {k:d.key,paid:1e4-SAVE.bank===d.cost*max,n:Number(SAVE.unlocks[d.key])===max,kept:Number(M.again().unlocks[d.key])===max}; })`);
  assert.equal(r.length, 4);
  for (const x of r) assert.deepEqual(x, { k: x.k, paid: true, n: true, kept: true });
});

test("refund gives back exactly what the camp cost, and only once", async () => {
  const r = await js(`M.camp({bank:1e4}); for(const d of META_DEFS) for(let i=0;i<2;i++) M.btn('[data-meta="'+d.key+'"]').click(); for(const d of UNLOCK_DEFS) M.btn('[data-unlock="'+d.key+'"]').click(); const spent=1e4-SAVE.bank; $("metaRefundBtn").click(); const one=SAVE.bank; $("metaRefundBtn").click(); return {spent:spent>0,one,two:SAVE.bank,levels:Object.values(SAVE.meta).every(v=>!v)}`);
  assert.deepEqual(r, { spent: true, one: 10000, two: 10000, levels: true });
});

test("refund leaves alone what the camp did not sell: blood marrow from a gift pack and the Deep Night mark", { todo: "product bug: metaRefundBtn replaces all of SAVE.unlocks" }, async () => {
  const r = await js(`M.camp(); grantPack(GIFT_PACKS.find(p=>p.key==="starter")); SAVE.unlocks.deepNight=true; renderMenu(); $("metaRefundBtn").click(); return {marrow:SAVE.unlocks.marrow,deepNight:!!SAVE.unlocks.deepNight}`);
  assert.deepEqual(r, { marrow: 3, deepNight: true });
});

test("refund pays no jade for things a gift pack gave", { todo: "product bug: metaRefundBtn refunds pack contents at the camp price" }, async () => {
  const r = await js(`M.camp(); for(const p of GIFT_PACKS) grantPack(p); const had=SAVE.bank; renderMenu(); $("metaRefundBtn").click(); return SAVE.bank-had`);
  assert.equal(r, 0);
});

test("territory: a building takes its printed price, is locked before its age, and survives a reload", async () => {
  const r = await js(`return TERRITORY_DEFS.map(d=>{ M.camp({bank:1e5}); const b=document.querySelector('[data-terr="'+d.key+'"]'); if(d.civTier) return {k:d.key,ok:!b}; const cost=d.cost(0); b.click(); return {k:d.key,ok:SAVE.bank===1e5-cost&&territoryLv(d.key)===1&&M.again().territory[d.key]===1&&SAVE.territory.spent===cost}; })`);
  assert.equal(r.length, 7);
  assert.deepEqual(r.filter(x => !x.ok), []);
});

test("market reroll: takes the shown price, costs 4 more each time, and is refused one jade short", async () => {
  const r = await js(`M.run(); G.wave=3; G.jade=500; openShop(); const c0=G.rerollCost, b=$("rerollBtn"); b.click(); const a=[500-G.jade===c0,G.rerollCost-c0]; const had=G.jade, c1=G.rerollCost; b.click(); const second=had-G.jade===c1; G.jade=G.rerollCost-1; const j=G.jade; rollShop(); const off=b.disabled; b.disabled=false; b.click(); return {a,second,off,kept:G.jade===j}`);
  assert.deepEqual(r, { a: [true, 4], second: true, off: true, kept: true });
});

test("sky-jade revive: 30 sky-jade, once per run, on the spot, saved at once; refused at 29", async () => {
  const r = await js(`const o={}; M.run({skyJade:70}); G.wave=6; G.player.hp=0; const near=spawnEnemy("qiongqi",G.player.x+50,G.player.y,false), far=spawnEnemy("qiongqi",G.player.x+600,G.player.y,false); useSkyRevive(); o.ok=[SAVE.skyJade,G.player.hp===G.player.maxHp,G.wave,G.mode,near.dead,!!far.dead,M.again().skyJade]; useSkyRevive(); o.twice=SAVE.skyJade;
    M.run({skyJade:29}); G.player.hp=0; useSkyRevive(); o.poor=[SAVE.skyJade,G.player.hp,!!G.skyReviveUsed]; return o`);
  assert.deepEqual(r, { ok: [40, true, 6, "play", true, false, 40], twice: 40, poor: [29, 0, false] });
});

test("missions: progress counts, the reward is paid once and only when the target is reached", async () => {
  const r = await js(`M.camp({bank:0}); ensureMissions(); SAVE.missions.daily=[{id:"d_kill60",cur:58,claimed:false,reward:25}]; missionEvent("kill",{species:"qiongqi"}); claimMission("daily",0); const early=SAVE.bank; missionEvent("kill",{species:"qiongqi"}); const cur=SAVE.missions.daily[0].cur; claimMission("daily",0); const paid=SAVE.bank; claimMission("daily",0); missionEvent("kill",{species:"qiongqi"}); return {early,cur,paid,again:SAVE.bank,after:SAVE.missions.daily[0].cur,kept:M.again().missions.daily[0].claimed&&M.again().bank===25}`);
  assert.deepEqual(r, { early: 0, cur: 60, paid: 25, again: 25, after: 60, kept: true });
});

test("missions: a new day keeps yesterday's finished reward whole and halves an unfinished one", async () => {
  const r = await js(`M.camp({bank:0}); ensureMissions(); SAVE.missions.day="2000-01-01"; SAVE.missions.rollover=[]; SAVE.missions.daily=[{id:"d_kill60",cur:60,claimed:false,reward:25},{id:"d_wave8",cur:3,claimed:false,reward:30},{id:"d_runs2",cur:2,claimed:true,reward:20}]; const ms=ensureMissions(); const old=ms.rollover.map(e=>[e.id,e.reward]); claimMission("rollover",0); return {old,day:ms.day===todayStr(),fresh:ms.daily.length>0&&ms.daily.every(e=>!e.cur),bank:SAVE.bank}`);
  assert.deepEqual(r, { old: [["d_kill60", 25], ["d_wave8", 15]], day: true, fresh: true, bank: 25 });
});

test("patrol rewards: closed below the level, paid once, and remembered", async () => {
  const r = await js(`const open=(lv,s)=>{ M.camp({bank:0,totals:{runs:1,kills:Math.ceil(lv*lv*30)},...s}); setMenuTab?.("growth"); renderMenu(); renderRecordPanel(); }; open(1); const lv=accountLevel(); const b0=M.btn('[data-patrol="0"]'), b1=M.btn('[data-patrol="1"]'); const o={lv,shut:b1.disabled}; b0.click(); o.paid=SAVE.bank; document.querySelector('[data-patrol="0"]')?.click(); o.again=SAVE.bank; o.kept=M.again().patrolClaimed; return o`);
  assert.deepEqual(r, { lv: 1, shut: true, paid: 40, again: 40, kept: [0] });
});

test("gift packs: nothing without the tester code, a wrong code opens nothing, the right one gives each pack once", async () => {
  const r = await js(`setTesterUnlock(false); M.camp({bank:0}); const q='[data-pack="starter"]', code=v=>{ $("redeemInput").value=v; $("redeemBtn").click(); return testerUnlocked(); }, now=()=>[SAVE.bank,(SAVE.packsOwned||[]).join()]; const o={}; M.btn(q).click(); o.shut=now(); o.wrong=code("DAWN"); M.btn(q).click(); o.still=now(); o.right=code(TESTER_CODE.toLowerCase()); M.btn(q).click(); o.open=now(); o.button=!!document.querySelector(q); setTesterUnlock(false); return o`);
  assert.deepEqual(r, { shut: [0, ""], wrong: false, still: [0, ""], right: true, open: [300, "starter"], button: false });
});

// Region codex: fill every page, get 25 jade and a charm. One old region as the control, then all of them.
const seenAll = `SAVE.speciesKills={}; for(const k of [...Object.keys(ENEMIES),...Object.keys(MONSTER_CORE)]) SAVE.speciesKills[k]=50;`;
test("region codex: killing a region's beasts fills its pages (first regions)", async () => {
  const r = await js(`M.save(); const a=regionKoreaState().done; ${seenAll} const s=regionKoreaState(); return [a,s.total-s.done]`);
  assert.deepEqual(r, [0, 1], "only the gate-keeper god is left");
});
test("region codex: killing every beast fills the pages of every region", { todo: "product bug: SAVE.seen is read by 288 regions and written by nothing" }, async () => {
  const r = await js(`M.save(); ${seenAll} return Object.getOwnPropertyNames(window).filter(n=>/^region\\w*State\\d*$/.test(n)&&typeof window[n]==="function").filter(n=>{ const s=window[n](), got=typeof s.seen==="number"?s.seen:s.done; return got<s.total-2; })`);
  assert.equal(r.length, 0, r.length + " regions stay empty, for example " + r.slice(0, 3));
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
