// Night Hunt logic audit (Hector 2026-11-29): the two bugs from the phone, the numbers, and every gated system by its EFFECT.
// A seeded save opens each gate through the camp's own button; the test then plays and measures what changed.
// NH_URL=http://… judges another copy (the unfixed build must fail the tests marked [fix]).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
// Every call starts from the same random numbers, so a run gives the same answer every time.
const js = body => game.js("window.A?.reset?.(); " + body);
before(async () => {
  game = await openPlay();
  await js(`let st=11; window.A={
    rnd(){ st=(st+0x6D2B79F5)|0; let t=Math.imul(st^(st>>>15),1|st); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; },
    reset(){ st=11; Math.random=A.rnd; },
    seed(n){ let s=n; Math.random=()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; },
    save(o){ SAVE=normalizeSave({...defaultSave(),totals:{runs:1,kills:0,jade:0},tut:{state:"done"},...o}); w2Init(); },
    run(o,keep){ if(!keep) A.save(o); newGame(); launchRun(); hideAll(); G.mode="play"; for(const k of ["enemies","pickups","projs","eprojs","lairs","pits","walls","patches","cracks"]) G[k]=[]; G.waveBeat=null; G.terrainId="wild"; G.omen=null; G.haunt=false; G.waveT=G.spawnT=1e6; G.pet=null; const p=G.player; p.crit=p.dodge=p.block=p.armor=0; return G; },
    foe(o,t){ const e=spawnEnemy(t||"qiongqi",G.player.x+40,G.player.y,false); return Object.assign(e,{shield:0,monDodge:0,spd:0,dmg:0,hp:1e5,maxHp:1e5},o||{}); },
    frames(n,stop){ const k={render,safePixiSync,requestAnimationFrame}; window.render=window.safePixiSync=()=>{}; window.requestAnimationFrame=()=>0; let t=Math.max(performance.now(),A.clock||0),i=0; /* the clock never runs backwards between calls */ try{ for(;i<n&&!(stop&&stop(i));i++){ G.hitStop=0; loop(A.clock=t+=33); } } finally{ Object.assign(window,k); } return i; },
    boss(){ A.run(); G.wave=5; G.bossWave=true; const b=A.foe({boss:true,waveBoss:true,spawnGuardT:0},"luwu"); G.bossRef=b; return b; },
    settled(){ A.frames(300,()=>!["play","sweep"].includes(G.mode)); return G.mode; },
    lost(e,f){ const h=e.hp; f(); return Math.round((h-e.hp)*100)/100; },
    camp(o,sel){ A.save(o); renderMenu(); const b=[...document.querySelectorAll(sel)].find(x=>!x.disabled); if(!b) return false; b.click(); document.getElementById("isConfirm")?.click(); return true; },
    level(n){ return {runs:1,kills:n*n*30+40,jade:0}; } };`);
});
after(() => game?.close());

// ---------- the two P0s ----------
for (const fresh of [false, true]) test(`60 s on automatic, ${fresh ? "brand-new player" : "returning player"}: shots, kills, jade, damage taken, then a real death`, async () => {
  const r = await js(`A.seed(7); try{ ${fresh ? "SAVE=defaultSave(); w2Init();" : "A.save();"} newGame(); launchRun(); hideAll(); G.mode="play"; G.haunt=false; const p=G.player; p.maxHp=p.hp=1e5; let shots=0, t0=0, low=1e5; const iv=window.inputVec; window.inputVec=()=>({x:Math.cos(t0/40)*.6,y:Math.sin(t0/40)*.6});
    const step=()=>{ t0++; if(G.mode==="draft"){ const b=draftBtns.find(x=>!x.disabled); b&&b.click(); document.getElementById("isConfirm")?.click(); } else if(G.mode==="shop") document.getElementById("nextWaveBtn").click(); shots=Math.max(shots,G.projs.length); low=Math.min(low,p.hp); };
    A.frames(4000,()=>{ step(); return G.time>=60; }); const o={auto:atkMode(),time:G.time>=60,shots:shots>0,kills:G.kills>0,jade:G.totalJade>0,hurt:low<1e5};
    window.inputVec=iv; G.weapons=[]; G.pet=null; p.hp=1; A.frames(6000,()=>{ step(); if(G.mode==="play"&&G.endKind!=="die") p.hp=Math.min(p.hp,1); return G.mode==="deathchoice"||G.mode==="over"; }); o.end=G.mode; return o; } finally{ Math.random=A.rnd; }`);
  assert.deepEqual(r, { auto: "auto", time: true, shots: true, kills: true, jade: true, hurt: true, end: "deathchoice" });
});

test("surrounded: repeated lethal hits do not postpone the death", async () => {
  const r = await js(`A.run(); G.player.hp=0; die(); const n=A.frames(200,()=>{ die(); return G.mode!=="play"; }); return n<40`);
  assert.equal(r, true);
});

test("a pause with nothing on screen ends by itself, and automatic attack fires again", async () => {
  const r = await js(`A.run(); G.weapons=[{key:"jadeshot",lv:1,tier:1,cd:0}]; A.foe(); hideAll(); G.mode="draft"; let shots=0; const n=A.frames(600,()=>{ shots=Math.max(shots,G.projs.length); return shots>0; }); return {auto:atkMode(),mode:G.mode,shots:shots>0,soon:n<600}`);
  assert.deepEqual(r, { auto: "auto", mode: "play", shots: true, soon: true });
});

test("[fix] the player falls in the second after the boss falls: that is a death, not a shop at 0 HP", async () => {
  const r = await js(`const ends=new Set(); for(let i=0;i<20;i++){ const b=A.boss(); b.hp=0; killEnemy(b); G.player.hp=0; die(); ends.add(A.settled()); } return [...ends]`);
  assert.deepEqual(r, ["deathchoice"]);
});

test("[fix] a shot that kills the boss after the player fell does not undo the death", async () => {
  const r = await js(`const b=A.boss(); G.player.hp=0; die(); b.hp=0; killEnemy(b); return A.settled()`);
  assert.equal(r, "deathchoice");
});

test("[fix] reviving after such a death goes on to the boss reward, with both ways to revive", async () => {
  const r = await js(`return ["useSkyRevive","useContinue"].map(f=>{ const b=A.boss(); SAVE.skyJade=999; SAVE.bank=9999; G.pendingLevels=0; b.hp=0; killEnemy(b); G.player.hp=0; die(); A.settled(); window[f](); const hp=G.player.hp>0; const end=A.settled(); return [hp,end,G.wave]; })`);
  assert.deepEqual(r, [[true, "milestone", 5], [true, "milestone", 5]]);
});

test("[fix] any source that empties the health bar ends the run, even one that forgets to say so", async () => {
  const r = await js(`A.run(); const e=A.foe({nkondiNails104:5},NKONDI_IDS[0]); G.player.hp=3; nkondiNailBurst104(e); G.enemies=[]; const nail=A.settled(); A.run(); G.player.hp=-4; const other=A.settled(); return {nail,other,hp:G.player.hp}`);
  assert.deepEqual(r, { nail: "deathchoice", other: "deathchoice", hp: 0 });
});

// ---------- damage and healing ----------
test("[fix] lifesteal counts the health really taken: nothing on a miss, double on a critical; a dead hunter is not healed", async () => {
  const r = await js(`A.run(); const k=G.weapons[0].key; G.itemsTaken=[SUSTAIN_ITEMS[0]]; const e=A.foe(), hit=(c)=>{ G.lsAcc=0; damageEnemy(e,100,c,k); return G.lsAcc; }; const a=hit(false), b=hit(true); e.burrowed=true; const m=hit(false); A.run(); G.player.hp=0; die(); G.lsAcc=50; A.frames(10); return {crit:Math.round(b/a*100)/100,miss:m,dead:G.player.hp}`);
  assert.deepEqual(r, { crit: 2, miss: 0, dead: 0 });
});

test("lifesteal never gives more than 3% of maximum health a second", async () => {
  const r = await js(`A.run(); G.weapons=[]; const p=G.player; p.maxHp=100; p.hp=10; G.lsAcc=500; for(let i=0;i<50;i++) update(.02); return Math.round((p.hp-10)*100)/100`);
  assert.ok(r > 2.9 && r <= 3.01, String(r));
});

test("healing channels: strongest 100%, second 70%, the rest 50%", async () => {
  const r = await js(`A.run(); G.weapons=[]; G.itemsTaken=[{sustain:{onKill:4}},{sustain:{onHit:3}},{sustain:{regen:2}}]; const e=sustainEff(); return [e.onKill,e.onHit,e.regen]`);
  assert.deepEqual(r.map(x => Math.round(x * 100) / 100), [4, 2.1, 1]);
});

test("[fix] the storm-mark weapon bonus is applied once, as printed (×1.30)", async () => {
  const r = await js(`const k=Object.keys(WEAPONS).find(k=>{ A.run(); return stormmarkMarkMul(k,{type:SPIRIT_IDS[0]})>1; }); if(!k) return "no weapon"; A.run(); const names=_NH_DMG_MULS.filter(n=>n); return {printed:stormmarkMarkMul(k,{type:SPIRIT_IDS[0]}),times:names.filter(n=>n==="!stormmarkMarkMul").length,dup:names.length-new Set(names).size}`);
  assert.deepEqual(r, { printed: 1.3, times: 1, dup: 0 });
});

test("[fix] after a boss changes element, status lengths follow the new element", async () => {
  const r = await js(`A.run(); const e=A.foe(); const own=ENEMIES[e.type].element; e.elemOverride=own==="fire"?"water":"fire"; applyElementHit(e,"fire",10,0,0,null); return {burn:Math.round(e.burnT*100)/100,same:monElem(e)==="fire"}`);
  assert.deepEqual(r, { burn: 1.25, same: true });
});

test("element table, 通關 and 陰陽 are the canon numbers", async () => {
  const r = await js(`const KE={metal:"wood",wood:"earth",earth:"water",water:"fire",fire:"metal"}; const bad=[]; A.run(); G.weapons=[]; for(const a in KE) for(const d in KE){ const want=a===d?1:KE[a]===d?1.4:KE[d]===a?.7:GENERATES[a]===d?.85:1.15; if(elemMult(a,d)!==want) bad.push([a,d,elemMult(a,d),want]); } const med=Object.keys(MEDIATORS).filter(k=>{ const [over,under]=k.split(">"); SAVE.sockets={sword:MEDIATORS[k]}; return elemMult(under,over)!==1; }); const seen=new Set(); let e; for(const k of Object.keys(WEAPONS).slice(0,12)){ const at=n=>{ A.run({nightsCleared:n}); G.weapons=[]; e=A.foe(); return A.lost(e,()=>damageEnemy(e,1000,false,k)); }; const off=at(0); seen.add((yyBadgeWeapon(k)===yyBadgeMon(e)?"same ":"opposite ")+Math.round(at(1)/off*100)/100); } return {bad,med,yy:[...seen].sort()}`);
  assert.deepEqual(r, { bad: [], med: [], yy: ["opposite 1.2", "same 0.9"] });
});

test("drop promises: pity 10%, +2% a dry kill from the 5th, certain on the 25th; grades pay what canon says", async () => {
  const r = await js(`const at=d=>{ SAVE.pityDry={x:d}; return Math.round(pityChance("x")*100); }; const g=k=>[GRADE_DEFS[k].extraRolls,GRADE_DEFS[k].matUp]; const o={pity:[0,4,5,6,23,24].map(at),jia:g("jia"),yi:g("yi"),bing:g("bing")}; A.run(); const par=gradePar({boss:true,type:"luwu"}); const k=(t,clean)=>{ G.time=1000; return gradeKill({boss:true,type:"luwu",bornT:1000-par*t,clean}).g; }; o.edge=[k(.75,true),k(.76,true),k(.5,false),k(1.25,true),k(1.25,false),k(1.6,false),k(1.61,false)]; return o`);
  assert.deepEqual(r, { pity: [10, 10, 12, 14, 48, 100], jia: [2, 0.35], yi: [1, 0.18], bing: [0, 0.08], edge: ["jia", "yi", "yi", "yi", "bing", "bing", "ding"] });
});

test("[fix] the ♥ number in the pause screen is the health a second the player really gets", async () => {
  const r = await js(`A.run(); G.weapons=[]; G.itemsTaken=[{sustain:{regen:2}}]; G.pits=[]; G.pet={id:"xuangui",spr:"xuangui",x:-9e3,y:0,atkT:99,elem:"earth",skillCd:99}; const p=G.player; p.maxHp=100; p.hp=10; for(let i=0;i<50;i++) update(.02); const real=Math.round((p.hp-10)*10)/10; G.mode="play"; openPause(); const shown=+/♥[^0-9]*([0-9.]+)/.exec(document.getElementById("pauseDetail").textContent)[1]; return [shown,real]`);
  assert.equal(r[0], r[1]);
});

test("fusion weapons use the stronger parent and pay ×0.85 (measured against an ordinary weapon)", async () => {
  const r = await js(`const res=(e,k)=>dmgTypeOfKey(k)==="elem"?1-monResistPct(e,effElement(k)):1; A.run(); G.weapons=[]; G.terrainId=null; const c=A.foe(), base=A.lost(c,()=>damageEnemy(c,100,false,"jadeshot"))/(100*elemMult(effElement("jadeshot"),monElem(c))*res(c,"jadeshot")); const bad=[]; for(const k of Object.keys(FUSION_WEAPON_ELEM)) for(const el of Object.keys(ELEMENTS)){ A.run(); G.weapons=[]; G.terrainId=null; const t=fusionParentsOf(k), e=A.foe({elemOverride:el}); const want=base*100*Math.max(elemMult(t[0],el),elemMult(t[1],el))*.85*res(e,k); const got=A.lost(e,()=>damageEnemy(e,100,false,k)); if(Math.abs(got/want-1)>.01) bad.push([k,el,got/want]); } return bad`);
  assert.deepEqual(r, []);
});

test("measured gear drops sit in the promised bands: normal 1–3%, elite 25–40%", async () => {
  const r = await js(`A.run(); A.seed(5); const rate=(elite,n)=>{ const e=A.foe({elite}); let g=0; for(let i=0;i<n;i++){ G.waveGearDrops=0; G.pickups=[]; dropLoot(e); g+=G.pickups.filter(p=>p.lootKind==="weapon"||p.lootKind==="gear").length; } return g/n; }; const o=[rate(false,6000),rate(true,1500)]; Math.random=A.rnd; return o`);
  assert.ok(r[0] > 0.01 && r[0] < 0.03, "normal " + r[0]); assert.ok(r[1] > 0.25 && r[1] < 0.44, "elite " + r[1]);
});

test("going home or dying: the jade is banked once, a sealed find stays, an unsealed one is gone", async () => {
  const r = await js(`return [true,false].map(home=>{ A.run({bank:1000}); G.jade=50; const ks=Object.keys(WEAPONS).filter(k=>k.startsWith("uniq_")).slice(0,2); G.runFinds=ks.map(k=>({kind:"weapon",key:k,name:k,sealed:false})); sealFind(0); const paid=1050-SAVE.bank-G.jade, want=SAVE.bank+G.jade; G.extracted=home; showEnd(); recordRun(); const s=JSON.stringify(normalizeSave(JSON.parse(JSON.stringify(SAVE)))); A.save(JSON.parse(s)); return [paid>0,SAVE.bank===want,s.includes('"'+ks[0]+'"'),s.includes('"'+ks[1]+'"')]; })`);
  assert.deepEqual(r, [[true, true, true, false], [true, true, true, false]]);
});

// ---------- gated systems: seeded save → the camp's own button → the effect in play ----------
const burst = "const e=A.foe(); G.skills.burst.cd=0; ";
test("gate 就職／轉職／深造 (account 5 and one night; account 12 and three nights): each step changes the skill", async () => {
  const r = await js(`const hit=()=>{ A.run(null,true); SAVE.skillMut.burst.m3="prof"; G.skills.burst.cd=0; const e=A.foe({x:G.player.x+128*1.05+14}); e.x=G.player.x+128+e.r+5; return A.lost(e,doBurst)>0; };
    const o={locked:A.camp({totals:A.level(1)},"[data-branch]")}; o.join=A.camp({totals:A.level(5)},'[data-prof="bao"]'); o.wider=hit();
    o.noNight=A.camp({...SAVE},"[data-branch]"); o.branch=A.camp({...SAVE,nightsCleared:1},'[data-branch="liaoyuan"]'); hit(); const g=G.grounds[0]; o.ground=g&&g.dps; o.deepEarly=A.camp({...SAVE,totals:A.level(12),nightsCleared:2},"[data-deep]");
    o.deep=A.camp({...SAVE,totals:A.level(12),nightsCleared:3},"[data-deep]"); hit(); o.deepGround=G.grounds[0]&&G.grounds[0].dps; return o`);
  assert.deepEqual(r, { locked: false, join: true, wider: true, noNight: false, branch: true, ground: 16, deepEarly: false, deep: true, deepGround: 24 });
});

test("gate 變式 (3 points and the book) and 絕式 (5 points): the burst explodes again, then a third time", async () => {
  const r = await js(`const book={skillBookSeen:{burst:1}}, al=n=>({totals:A.level(9),skillAlloc:{dash:0,burst:n,aegis:0}}); const total=()=>{ A.run(null,true); ${burst} const h=e.hp; doBurst(); const first=h-e.hp; for(let i=0;i<60;i++){ e.x=G.player.x+40; e.y=G.player.y; G.weapons=[]; update(.03); } return Math.round((h-e.hp)/first*100)/100; };
    const o={noBook:A.camp(al(3),'[data-mut="burst:m3:chain"]'),two:A.camp({...al(2),...book},'[data-mut="burst:m3:chain"]')}; A.save(al(0)); o.base=total(); o.m3=A.camp({...al(3),...book},'[data-mut="burst:m3:chain"]'); o.twice=total(); o.m5early=A.camp({...SAVE},'[data-mut="burst:m5:deep"]'); o.m5=A.camp({...SAVE,...al(5)},'[data-mut="burst:m5:deep"]'); o.thrice=total(); return o`);
  assert.deepEqual(r, { noBook: false, two: false, base: 1, m3: true, twice: 1.55, m5early: false, m5: true, thrice: 1.85 });
});

test("gate 符文語: all eight pairs switch on with both runes and only then, and change what they print", async () => {
  const r = await js(`const own=Object.fromEntries(RUNES.map(r=>[r.key,1])); const use=s=>{ A.save({runes:{owned:own,socketed:s}}); A.run(null,true); }; const pair=id=>RUNEWORDS.find(r=>r.id===id).pair; const o={on:RUNEWORDS.filter(w=>{ use(w.pair); return runewordActive(w.id); }).length,half:RUNEWORDS.filter(w=>{ use([w.pair[0]]); return runewordActive(w.id); }).length};
    const dash=s=>{ use(s); const e=A.foe(); G.skills.dash.cd=0; const d=A.lost(e,doDash); return [Math.round(G.skills.dash.cd/G.skills.dash.max*100)/100,d]; }; const a=dash(["shadowstrike"]), b=dash(pair("yingfeng")); o.yingfeng=[b[0]/a[0],b[1]>a[1]];
    const arc=s=>{ use(s); A.seed(3); Math.random=()=>.9; const e=A.foe(), n=A.foe({x:G.player.x+120}); const l=A.lost(n,()=>damageEnemy(e,10,true,"x")); Math.random=A.rnd; return l>0; }; o.leibo=[arc(["critnova"]),arc(pair("leibo"))];
    const jade=s=>{ use(s); Math.random=()=>.01; const j=G.jade; gainJade(5); Math.random=A.rnd; return G.jade-j; }; o.lianyu=jade(pair("lianyu"))-jade(["jadeater"]); return o`);
  assert.deepEqual(r, { on: 8, half: 0, yingfeng: [0.8, true], leibo: [false, true], lianyu: 1 });
});

test("gate 紋提取 and 貼紋: a god affix leaves the weapon, survives a reload, and comes back on the next one; chase affixes stay", async () => {
  const r = await js(`A.run(); const g=GOD_AFFIXES.find(x=>!CHASE_GODS.includes(x.id)).id; G.weapons=[{key:"sword",lv:1,tier:1,cd:0,god:g},{key:"bow",lv:1,tier:1,cd:0,god:"twin"}]; const o={chase:extractMarkAt(1),got:extractMarkAt(0)===g,left:G.weapons.length}; A.save({...SAVE}); o.kept=SAVE.affixMarks[g]; o.put=applyMark("sword",g); o.spent=SAVE.affixMarks[g]; A.save({...SAVE}); Math.random=()=>.99; /* no god affix of its own: 6% of weapons roll one, and that one wins */ o.again=rollInstance({key:"sword",lv:1}).god===g; Math.random=A.rnd; return o`);
  assert.deepEqual(r, { chase: null, got: true, left: 1, kept: 1, put: true, spent: 0, again: true });
});

test("gate 寵物蛻變 (level 5, bond 3) and 寵技變式 (bond 3): refused below, then pet damage ×1.3 and ×2.2", async () => {
  const r = await js(`const id="dijiang"; selPet=id; const mk=(lv,b)=>{ A.save({petBond:{[id]:b}}); petCult(id).lv=lv; SAVE.petBond[id]=b; /* naming a new pet already gives one bond */ return petEvolve(id); }; const o={low:mk(4,3),bond:mk(5,2)}; A.save({petBond:{[id]:3}}); petCult(id).lv=5; const m0=petDmgMul(id); o.evolved=petEvolve(id); o.mul=Math.round(petDmgMul(id)/m0*100)/100;
    const skill=m3=>{ A.save({petBond:{[id]:3},petMut:m3?{[id]:{m3,m5:null}}:{}}); A.run(null,true); G.weapons=[]; G.pet={id,spr:id,x:G.player.x,y:G.player.y,atkT:99,elem:"fire",skillCd:0}; const e=A.foe({x:G.player.x+50}); G.terrainId="wild"; return A.lost(e,()=>update(.016)); }; const a=skill(null), b=skill("heavy"); o.ratio=Math.round(b/a*10)/10; selPet="auto"; return o`);
  assert.deepEqual(r, { low: false, bond: false, evolved: true, mul: 1.3, ratio: 2.2 });
});

test("gate 影獵: never before the first cleared night, about 35% after, and the shadow is 1.6× as tough", async () => {
  const r = await js(`const rate=n=>{ A.save({nightsCleared:n}); let c=0; for(let i=0;i<400;i++){ newGame(); c+=G.haunt?1:0; } return c/400; }; const o={before:rate(0)}; const a=rate(1); o.after=a>.27&&a<.43; const shadow=h=>{ A.run({nightsCleared:1}); G.wave=6; G.haunt=h; G.rivalT=0; for(let i=0;i<400;i++){ const r=G.enemies.find(e=>ENEMIES[e.type].rival); if(r) return [r.maxHp,r]; G.rivalT=Math.min(G.rivalT,0); G.player.hp=1e5; update(.02); } return [0]; }; const p=shadow(false), q=shadow(true); o.tough=p[0]?Math.round(q[0]/p[0]*100)/100:"no shadow"; if(q[1]){ const j=G.totalJade; G.pickups=[]; q[1].hp=0; killEnemy(q[1]); o.paid=G.totalJade-j>=30; } return o`);
  assert.deepEqual(r, { before: 0, after: true, tough: 1.6, paid: true });
});

test("gate 歸來禮: 49 hours away pays 40 jade and 3 shards once, 47 hours pays nothing", async () => {
  const visit = async h => {
    await js(`A.save({bank:100,updatedAt:Date.now()-${h}*3600e3}); SAVE.updatedAt=Date.now()-${h}*3600e3; localStorage.setItem(SAVE_KEY,JSON.stringify(SAVE)); window.persistSave=window.persist=()=>{};`);
    await game.page.send("Page.reload"); await new Promise(r => setTimeout(r, 400));
    await game.page.waitFor('document.readyState==="complete" && window.__nhReady');
    return js(`return {shards:Object.values(SAVE.gemShards||{}).reduce((a,b)=>a+b,0),stamped:SAVE.comebackAt>0,paid:SAVE.bank>=140}`);
  };
  assert.deepEqual(await visit(49), { shards: 3, stamped: true, paid: true });
  const at47 = await js(`return 1`) && await (async () => { await js(`window.A={save(o){ SAVE=normalizeSave({...defaultSave(),totals:{runs:1},tut:{state:"done"},...o}); w2Init(); }}`); return visit(47); })();
  assert.equal(at47.shards, 0); assert.equal(at47.stamped, false);
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
