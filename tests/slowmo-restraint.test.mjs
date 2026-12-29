// Hector 2026-11-30 (2a8284c): free slow motion must be rare, or it stops being a surprise. EVENT_SLOW holds the gaps:
//   - boss ceremony 0.6 s: only a scheduled wave boss, at most once per 20 s of run time; a lair guardian always gets it;
//   - parry freeze: PAPER-THIN only, 0.24 s, at most once per 3.5 s; MIKIRI and FLOW-GUARD never freeze;
//   - cut-in: the picture still comes every 5 s, its slow motion at most once per 12 s.
// Restraint takes away the slow motion only, never the reward: counter damage, poise, boss loot count and hit-stop stay.
// Why a test: the engine's own restraint.* self-checks no longer ship in play/, and wave exports replace play/ wholesale.
// Drives the real killEnemy / tryParry / fwCutin. NH_URL=https://… judges the deployed game.
// The numbers change only on a new ruling from Hector; then update this file and .planning/rulings.md.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`SAVE.totals.runs=0; newGame(); launchRun(); hideAll();
    window.S={
      now:1e7, // our own clock, in ms, for the gaps that run on real time
      scene(){ S.now+=1e6; performance.now=()=>S.now; G.mode="play"; G.time=1000; G.bossWave=false; G.slowmoT=0; G.hitStop=0; G.bossKills=0;
        G.ceremonySlowAt=G.parrySlowAt=-1e9; G.enemies=[]; },
      foe(){ const n=G.enemies.length, p=G.player; spawnEnemy("xuangui"); const e=G.enemies[n]; G.enemies=[e]; e.x=p.x+60; e.y=p.y; e.hp=e.maxHp=1e6; e.poise=0; e.poiseMax=1000; return e; },
      // each step reports only what it granted itself
      kill(lairId){ const e=S.foe(); e.boss=true; if(lairId) e.lairId=lairId; G.slowmoT=0; G.hitStop=0; killEnemy(e); return {slow:G.slowmoT, stop:G.hitStop}; },
      parry(ms){ const e=S.foe(); G.slowmoT=0; G.hitStop=0; G.parrySpent=false; G.parryArmAt=S.now-ms; const ok=tryParry(e.x,e.y); return {ok, grade:G.lastMikiri, stop:G.hitStop, hurt:e.hp<1e6, poise:(e.poise||0)>0}; },
      cutin(){ G.slowmoT=0; const shown=fwCutin("t","s","#fff","t"); return {shown, slow:G.slowmoT}; } };`);
});
after(() => game?.close());

test("boss ceremony: a boss outside a boss wave gets its freeze and its count, no slow motion", async () => {
  const r = await js("S.scene(); const k=S.kill(); return {...k, kills:G.bossKills}");
  assert.equal(r.slow, 0);
  assert.ok(r.stop > 0, "the kill freeze must stay");
  assert.equal(r.kills, 1);
});

test("boss ceremony: a wave boss gets 0.6 s, then none for 20 s of run time", async () => {
  const r = await js("S.scene(); G.bossWave=true; const at=t=>{ G.time=1000+t; return S.kill(); }; return {k:[0,1,19.9,20].map(at), kills:G.bossKills}");
  assert.deepEqual(r.k.map(k => k.slow), [0.6, 0, 0, 0.6]);
  assert.ok(r.k.every(k => k.stop > 0), "the kill freeze must stay inside the gap");
  assert.equal(r.kills, 4);
});

test("boss ceremony: a lair guardian always gets it, and it starts the 20 s gap", async () => {
  const r = await js("S.scene(); G.bossWave=true; const a=S.kill(); G.time+=5; const lair=S.kill(G.lairs[0].id); G.time+=16; const b=S.kill(); return [a,lair,b].map(k=>k.slow)");
  assert.deepEqual(r, [0.6, 0.6, 0]);
});

test("parry: PAPER-THIN freezes 0.24 s, then not again for 3.5 s; the counter always lands", async () => {
  const r = await js("S.scene(); const t0=S.now; return [0,1000,3400,3500].map(t=>{ S.now=t0+t; return S.parry(40); })");
  assert.deepEqual(r.map(p => p.stop), [0.24, 0, 0, 0.24]);
  for (const p of r) assert.deepEqual([p.ok, p.grade, p.hurt, p.poise], [true, "kamihitoe", true, true]);
});

test("parry: MIKIRI keeps its counter and poise but never freezes; FLOW-GUARD never freezes", async () => {
  const r = await js("S.scene(); return [S.parry(120), S.parry(220)]");
  assert.deepEqual(r[0], { ok: true, grade: "mikiri", stop: 0, hurt: true, poise: true });
  assert.deepEqual([r[1].ok, r[1].grade, r[1].stop], [true, "ukenagashi", 0]);
});

test("cut-in: the picture shows every 5 s, its slow motion only every 12 s", async () => {
  const r = await js("S.scene(); const t0=S.now; return [0,4900,5000,11000,12000,17000].map(t=>{ S.now=t0+t; return S.cutin(); })");
  assert.deepEqual(r.map(c => c.shown), [true, false, true, true, false, true]);
  assert.deepEqual(r.map(c => c.slow), [0.45, 0, 0, 0, 0, 0.45]);
});

test("no other code grants slow motion: slowmoT is written by the ceremony, the cut-in and its own countdown", { skip: !!process.env.NH_URL }, () => {
  const play = new URL("../play/", import.meta.url);
  const src = readdirSync(play).filter(f => /\.(js|html)$/.test(f)).map(f => readFileSync(new URL(f, play), "utf8")).join("\n");
  const writes = [...src.matchAll(/\bslowmoT\s*(?:[-+*/]|\|\||\?\?)?=(?!=)\s*[^;]*/g)].map(m => m[0].replace(/\s/g, ""));
  assert.deepEqual(writes.sort(), [
    "slowmoT-=raw",
    "slowmoT=Math.max(G.slowmoT||0,CUTIN_SLOW)",
    "slowmoT=Math.max(G.slowmoT||0,EVENT_SLOW.ceremony)",
  ], "a new slow-motion source must go through ceremonySlow() or fwCutin(), so it obeys a gap");
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
