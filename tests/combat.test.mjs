// A weapon fires, a monster loses health, dies once, and pays. The polish* tests check the damage tables and their order;
// here the real numbers come out of the real functions. NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`window.C={ run(save){ SAVE=normalizeSave({...defaultSave(),totals:{runs:1},tut:{state:"done"},...save}); w2Init(); newGame(); launchRun(); hideAll(); G.mode="play"; G.enemies=[]; G.pickups=[]; G.projs=[]; G.lairs=[]; G.pits=[]; G.walls=[]; G.patches=[]; G.cracks=[]; G.waveBeat=null; G.terrainId="wild"; G.omen=null; G.haunt=false; G.waveT=1e6; G.spawnT=1e6; G.player.crit=0; return G; },
    foe(o){ const e=spawnEnemy("qiongqi",G.player.x+60,G.player.y,false); return Object.assign(e,{shield:0,monDodge:0,spd:0},o||{}); },
    hit(e,raw,crit,src){ G.enemies=[e]; const h=e.hp; damageEnemy(e,raw,!!crit,src||null); return Math.round((h-e.hp)*1000)/1000; } };`);
});
after(() => game?.close());

test("a weapon fires by itself, its shot reaches the monster, and the monster dies and is counted once", async () => {
  const r = await js(`C.run(); const e=C.foe(); let n=0; const hp0=e.hp; let first=null; while(!e.dead&&n<600){ update(.02); n++; if(first===null&&e.hp<hp0) first=e.hp; } const at=G.kills; for(let i=0;i<20;i++) update(.02); return {dead:e.dead,sec:n*.02<8,hurtFirst:first!==null,kills:at,later:G.kills,gone:!G.enemies.includes(e),species:SAVE.speciesKills.qiongqi}`);
  assert.deepEqual(r, { dead: true, sec: true, hurtFirst: true, kills: 1, later: 1, gone: true, species: 1 });
});

test("a target out of range is not shot at; manual mode holds fire until the player picks a target", async () => {
  const r = await js(`C.run(); const w=G.weapons[0]; const far=C.foe({x:G.player.x+WEAPONS[w.key].range+80}); const o={far:fireWeapon(w)}; far.x=G.player.x+60; o.near=fireWeapon(w); SAVE.settings.atkMode="manual"; o.manual=fireWeapon(w); setFocus(far); o.focus=fireWeapon(w); return o`);
  assert.deepEqual(r, { far: false, near: true, manual: false, focus: true });
});

test("damage: camp attack, critical ×2 and level bonuses change the health taken by exactly that much", async () => {
  const r = await js(`C.run(); const big=()=>C.foe({hp:1e4,maxHp:1e4}); const o={plain:C.hit(big(),10),crit:C.hit(big(),10,true)}; C.run({meta:{dmg:5}}); o.camp=C.hit(big(),10); return o`);
  assert.deepEqual(r, { plain: 10, crit: 20, camp: 12 });
});

test("damage: the five-element table is what a hit really does", async () => {
  // as a share of the hit on the weapon's own element, so bonuses that apply to every hit cancel out
  const r = await js(`C.run(); const key=G.weapons[0].key, atk=effElement(key), hit=d=>{ G.elemChain=null; const e=C.foe({hp:1e4,maxHp:1e4,elemOverride:d}); return C.hit(e,100,false,key); }, own=hit(atk); return Object.keys(ELEM_MATRIX).map(d=>({d,share:Math.round(hit(d)/own*100)/100,table:ELEM_MATRIX[atk][d]}));`);
  assert.equal(r.length, 5);
  for (const x of r) assert.equal(x.share, x.table, x.d);
  assert.equal(new Set(r.map(x => x.share)).size, 5, "five different answers");
});

test("a shield soaks first, then health; damage over time ignores it", async () => {
  const r = await js(`C.run(); const e=C.foe({hp:100,maxHp:100,shield:15}); const a=C.hit(e,10), s1=e.shield, b=C.hit(e,10), s2=e.shield; const d=C.foe({hp:100,maxHp:100,shield:15}); const dot=C.hit(d,10,false,"dot"); return {a,s1,b,s2,dot,left:d.shield}`);
  assert.deepEqual(r, { a: 0, s1: 5, b: 5, s2: 0, dot: 10, left: 15 });
});

test("a kill leaves jade on the ground, and picking it up gives jade and experience", async () => {
  const r = await js(`C.run(); const e=C.foe({x:G.player.x+200}); damageEnemy(e,1e6,false,null); const drop=G.pickups.filter(p=>p.v>0).reduce((s,p)=>s+p.v,0); G.enemies=[]; const pl=G.player, xp=pl.xp, j=G.jade; G.pickups=G.pickups.filter(p=>p.v>0); for(const p of G.pickups){ p.x=pl.x; p.y=pl.y; } for(let i=0;i<60&&G.pickups.length;i++) update(.02); return {drop:drop>0,left:G.pickups.length,jade:G.jade-j>=drop,xp:pl.xp>xp||pl.level>1}`);
  assert.deepEqual(r, { drop: true, left: 0, jade: true, xp: true });
});

test("experience: a level needs its printed cost, the rest carries over, and one big gain gives several levels", async () => {
  const r = await js(`C.run(); const p=G.player, n1=xpNeedFor(1), n2=xpNeedFor(2); addXP(n1-1); const a=[p.level,G.pendingLevels]; addXP(4); const b=[p.level,p.xp,G.pendingLevels,p.xpNext===n2]; C.run(); addXP(n1+n2+xpNeedFor(3)); return {a,b,c:[G.player.level,G.pendingLevels,G.player.xp]}`);
  assert.deepEqual(r, { a: [1, 0], b: [2, 3, 1, true], c: [4, 3, 0] });
});

test("several shots in the air at one monster still make one kill and one payment", async () => {
  const r = await js(`C.run(); const e=C.foe({hp:1,maxHp:1}); for(let i=0;i<4;i++) fireWeapon(G.weapons[0]); const shots=G.projs.length; G.weapons=[]; const real=window.killEnemy; let calls=0; window.killEnemy=x=>{ if(x===e) calls++; return real(x); }; try{ for(let i=0;i<100;i++) update(.02); } finally { window.killEnemy=real; } return {shots,calls,kills:G.kills}`);
  assert.deepEqual(r, { shots: 4, calls: 1, kills: 1 });
});

test("the field never holds more than 400 loose jade, and no value is lost above it", async () => {
  const r = await js(`C.run(); dropJade(500,500,1000); return {field:jadeFieldCount(),cap:JADE_FIELD_CAP,value:G.pickups.reduce((s,p)=>s+p.v,0)}`);
  assert.deepEqual(r, { field: 400, cap: 400, value: 1000 });
});

test("a monster's touch hurts once per swing, and zero health really ends the run", async () => {
  const r = await js(`C.run({}); G.weapons=[]; const p=G.player; p.dodge=0; p.block=0; p.armor=0; p.hp=p.maxHp=100; const e=C.foe({x:p.x,y:p.y}); let n=0; while(p.hp===100&&n<100){ e.x=p.x; e.y=p.y; update(.02); n++; } const first=100-p.hp; e.x=p.x; e.y=p.y; update(.02); const second=100-p.hp; p.hp=.01; p.mercyT=0; n=0; const dice=Math.random; Math.random=()=>.99; /* near death 35% of hits are dodged */ try{ while(G.endKind!=="die"&&n<300){ e.x=p.x; e.y=p.y; update(.02); n++; } } finally { Math.random=dice; } return {first:first>0,once:first===second,end:G.endKind}`);
  assert.deepEqual(r, { first: true, once: true, end: "die" });
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
