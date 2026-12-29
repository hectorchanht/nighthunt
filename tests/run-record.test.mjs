// What a run pays and what jade buys. Each of these is money or a record to the player, and each once had a
// double-count or a lost-write bug (B-P1-3, WAVE-16). Drives the real showEnd / useContinue / shop card / grantPack / civ clock.
// NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`window.R={ run(save){ SAVE=normalizeSave({...defaultSave(),totals:{runs:1},tut:{state:"done"},...save}); newGame(); launchRun(); hideAll(); G.mode="play"; G.enemies=[]; return G; },
    stored(){ return JSON.parse(localStorage.getItem(SAVE_KEY)); } };`);
});
after(() => game?.close());

test("a run is recorded once: unspent jade goes to the bank, spent jade does not", async () => {
  const r = await js(`R.run({bank:100}); Object.assign(G,{wave:4,kills:30,jade:25,totalJade:90,time:61.7}); showEnd(); const once={bank:SAVE.bank,runs:SAVE.totals.runs,kills:SAVE.totals.kills,history:SAVE.history.length};
    showEnd(); recordRun(); return {once, twice:{bank:SAVE.bank,runs:SAVE.totals.runs,kills:SAVE.totals.kills,history:SAVE.history.length}, stored:R.stored().bank}`);
  assert.deepEqual(r.once, { bank: 125, runs: 2, kills: 30, history: 1 });
  assert.deepEqual(r.twice, r.once, "a second end screen must not pay again");
  assert.equal(r.stored, 125, "the payout is on disk before the player can close the page");
});

test("bests only rise, and history keeps the latest 20 runs", async () => {
  const r = await js(`R.run({best:{wave:9,level:3,time:500,combo:7,kills:80,jade:10},history:Array.from({length:20},(_,i)=>({wave:100+i}))}); Object.assign(G,{wave:4,kills:95,time:20}); recordRun();
    return {wave:SAVE.best.wave,kills:SAVE.best.kills,time:SAVE.best.time,n:SAVE.history.length,top:SAVE.history[0].wave,last:SAVE.history[19].wave}`);
  assert.deepEqual(r, { wave: 9, kills: 95, time: 500, n: 20, top: 4, last: 118 });
});

test("continue: takes run jade first, then the bank, works once, and refuses when the player cannot pay", async () => {
  const r = await js(`const o={}; R.run({bank:100}); G.wave=3; G.jade=15; const cost=continueCost(); G.player.hp=0; useContinue(); o.paid={cost,jade:G.jade,bank:SAVE.bank,full:G.player.hp===G.player.maxHp,wave:G.wave};
    useContinue(); o.again=SAVE.bank; o.stored=R.stored().bank;
    R.run({bank:10}); G.jade=5; G.player.hp=0; useContinue(); o.poor={jade:G.jade,bank:SAVE.bank,used:!!G.continueUsed}; return o`);
  assert.deepEqual(r, { paid: { cost: 40, jade: 0, bank: 75, full: true, wave: 3 }, again: 75, stored: 75, poor: { jade: 5, bank: 10, used: false } });
});

test("shop: a card takes its printed price once, and nothing when jade is short", async () => {
  const r = await js(`const o={}; R.run(); G.wave=3; G.jade=9999; openShop(); const i=shopItems.findIndex(x=>x.stat==="heal"); const price=shopPrice(shopItems[i]), buy=b=>{ $("itemSheet").innerHTML=""; b.click(); $("isConfirm")?.click(); };
    buy(shopBtns[i]); const spent=9999-G.jade; buy(shopBtns[i]); o.buy={charged:spent===price&&price>0,twice:9999-G.jade===price};
    G.jade=9999; rollShop(); const j=shopItems.findIndex(x=>x.stat==="heal"); G.jade=shopPrice(shopItems[j])-1; const had=G.jade; buy(shopBtns[j]); o.short=G.jade===had; return o`);
  assert.deepEqual(r, { buy: { charged: true, twice: true }, short: true });
});

test("shop: a locked item keeps its price and its place in the next night market", async () => {
  const r = await js(`R.run(); G.wave=3; G.jade=9999; openShop(); const i=shopItems.findIndex(x=>x.price>=10), it=shopItems[i], price=shopPrice(it); document.querySelectorAll("#shopCards .lock-btn")[i].click(); G.wave=8; openShop();
    return {same:shopItems[0]===it, price:shopPrice(it)===price, dearer:Math.round(it.price*(1+SHOP_RULES.priceInflation*7))>price}`);
  assert.deepEqual(r, { same: true, price: true, dearer: true });
});

test("gift packs: every pack is granted once, and a reload keeps what it gave", async () => {
  const r = await js(`return GIFT_PACKS.map(pk=>{ R.run(); const first=grantPack(pk), bank=SAVE.bank, second=grantPack(pk); const s=normalizeSave(JSON.parse(JSON.stringify(SAVE)));
    return {key:pk.key,first:first!==false,jade:bank===pk.jade,second,same:SAVE.bank===bank,owned:s.packsOwned.includes(pk.key),
      kept:["bank","packSkillPts","packStorage","title"].every(k=>s[k]===SAVE[k])&&JSON.stringify([s.cosmetics,s.unlocks.marrow,s.unlocks.healPack,s.unlocks.thirdSkill,s.unlocks.startWeapon])===JSON.stringify([SAVE.cosmetics||[],SAVE.unlocks.marrow,SAVE.unlocks.healPack,SAVE.unlocks.thirdSkill,SAVE.unlocks.startWeapon])}; })`);
  assert.equal(r.length, 4);
  for (const p of r) assert.deepEqual(p, { key: p.key, first: true, jade: true, second: false, same: true, owned: true, kept: true });
});

test("offline income: stops at the cap and at 24 h, ignores a clock set back, and is paid once", async () => {
  const r = await js(`const o={}, h=3600000, now=1.8e12; const at=(hrs,extra)=>{ R.run({bank:0}); Object.assign(civOf(),{pendingJade:0,pendingMats:0,lastTick:now-hrs*h,...extra}); SAVE.fires=FIRE_PITS.map(f=>f.id); return civAccrue(now); };
    const day=at(24), week=at(24*7); o.day=day.jade>0&&day.jade===week.jade&&week.hrs===24;
    o.back=at(-5).jade; at(24,{pendingJade:civStorageCap()-1}); o.cap=civOf().pendingJade<=civStorageCap();
    at(24); const due=Math.floor(civOf().pendingJade), got=claimCivWarehouse().jade, bank=SAVE.bank, again=claimCivWarehouse().jade; o.claim=got===due&&bank===due&&due>0; o.again=again; return o`);
  assert.deepEqual(r, { day: true, back: 0, cap: true, claim: true, again: 0 });
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
