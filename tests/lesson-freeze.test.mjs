// Hector 2026-11-30 21:00 (FTUE-BEATS, f97694a): a lesson has a READ beat and a DO beat, and nothing can hurt the player
// while they read. What is law today is what his later rulings left of it:
//   - 22:10 the same night (NH-JIT, f44f795) the scripted steps and their "continue" chip went: jit-teaching.test.mjs.
//   - 2026-12-23 (NH-TUT-PAUSE): a lesson stops the WORLD and the player ends it by doing the thing. So the player is
//     NOT frozen while reading. Freezing them again would leave every "do it" lesson waiting for its 15 s time-out.
// Steps the real page's own loop(), frame by frame. NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`SAVE.totals.runs=0; newGame(); launchRun(); hideAll();
    window.L={
      // a new player in open ground with a monster and a shot both on their way in; no lesson yet
      scene(){ for(const k in keys) delete keys[k]; G.mode="play"; G.timeScale=1; G.hitStop=0; G.endTimer=-1; G.pendingLevels=0;
        G.lairs.forEach(l=>{ l.warnAt=0; l.woken=false; });
        SAVE.tut={state:"active",step:1,jit:{}}; for(const id of JIT_HINT_IDS) SAVE.tut.jit[id]=1; for(const id of skillChainIds()) skillsRec().taught[id]=1;
        Object.assign(G.jit,{active:null,queue:[],t:0,textKey:"",doneAt:undefined}); jitRefreshBar();
        const p=G.player; p.hp=p.maxHp;
        // lair guardians stay: the game puts a missing one back at once, lesson or not
        G.enemies=G.enemies.filter(e=>e.lairId); const n=G.enemies.length; spawnEnemy("xuangui"); const e=G.enemies[n]; G.enemies.length=n+1; e.x=p.x+150; e.y=p.y; e.hp=e.maxHp=1e6; e.elite=true; L.e=e;
        G.eprojs=[{x:p.x-120,y:p.y,vx:230,vy:0,r:6,dmg:5,life:9,col:"#e0684a",src:e,age:0}]; L.shot=G.eprojs[0]; },
      // n frames of 50 ms through the real loop; its own requestAnimationFrame is held so the frames stay ours.
      // The clock goes back afterwards: left in the future, the browser's next frame would run time backwards.
      run(n){ const raf=window.requestAnimationFrame, clock=last; window.requestAnimationFrame=()=>0; try{ for(let i=0;i<n;i++) loop(last+50); } finally{ window.requestAnimationFrame=raf; last=clock; } },
      world(){ return {time:G.time, wave:G.waveElapsed, foes:G.enemies.length, foe:[L.e.x,L.e.y], shot:[L.shot.x,L.shot.y], hp:G.player.hp}; },
      start(id){ if(id.startsWith("sk_")){ G.jit.active=id; G.jit.t=0; G.jit.textKey="jit_move"; jitRefreshBar(); } else { if(id==="lowhp") G.player.hp=G.player.maxHp*.3; if(id==="lair") G.lairs[0].warnAt=G.time+9; delete SAVE.tut.jit[id]; jitActivate(id); } } };`);
});
after(() => game?.close());

test("probe: with no lesson on screen the same second moves the world", async () => {
  const r = await js("L.scene(); const a=L.world(); L.run(20); const b=L.world(); return {a,b,active:G.jit.active}");
  assert.equal(r.active, null);
  assert.ok(r.b.time > r.a.time, "the clock must run");
  assert.notDeepEqual(r.b.foe, r.a.foe, "the monster must walk");
  assert.notDeepEqual(r.b.shot, r.a.shot, "the shot must fly");
});

for (const id of ["move", "elite", "lowhp", "lair", "sk_dash", "sk_aegis"]) {
  test(`READ, ${id}: two seconds with the lesson on screen, and nothing in the world moves or hurts`, async () => {
    const r = await js(`L.scene(); L.start("${id}"); const a=L.world(); L.run(40); return {a,b:L.world(),active:G.jit.active,bar:$("tutBar").classList.contains("on")}`);
    assert.deepEqual([r.active, r.bar], [id, true], "the lesson must still be on screen, or this measures nothing");
    assert.deepEqual(r.b, r.a);
  });
}

test("DO: the player can act while the world waits; doing it ends the lesson and the world goes on", async () => {
  const r = await js(`L.scene(); L.start("move"); const a=L.world(), x=G.player.x; keys["a"]=true; L.run(4);
    const mid={active:G.jit.active, walked:x-G.player.x, world:L.world()}; let n=0; while(G.jit.active==="move" && n++<100) L.run(1);
    delete keys["a"]; const secs=G.jit.t, seen=!!SAVE.tut.jit.move, t0=G.time; L.run(10); return {a,mid,secs,max:JIT.maxSecs,seen,active:G.jit.active,resumed:G.time>t0}`);
  assert.equal(r.mid.active, "move");
  assert.ok(r.mid.walked > 0, "the player is frozen during the lesson: they cannot do what it asks");
  assert.deepEqual(r.mid.world, r.a, "the world must wait while the player acts");
  assert.ok(r.seen && r.secs < r.max / 2, `ended by the time-out, not by walking: ${r.secs} s`);
  assert.deepEqual([r.active, r.resumed], [null, true], "the world must go on after the lesson");
});

test("skip: ends the lesson and the world goes on", async () => {
  const r = await js(`L.scene(); L.start("move"); L.run(4); const t0=G.time; $("tutSkipBtn").click(); L.run(10); return {active:G.jit.active, state:SAVE.tut.state, resumed:G.time>t0}`);
  assert.deepEqual(r, { active: null, state: "skipped", resumed: true });
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
