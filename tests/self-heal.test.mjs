// The game watches itself: five watchdogs undo a silent freeze or a black screen. They run only when something else is
// already broken, so nobody notices when one dies. Each test makes the real fault and expects the real recovery.
// NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`window.F={ run(){ SAVE.totals.runs=1; SAVE.tut={state:"done",step:1,jit:{}}; for(const id of skillChainIds()) skillsRec().taught[id]=1; newGame(); launchRun(); hideAll(); gearToastHide(); G.mode="play"; G.enemies=[]; G.lootQueue=[]; G.pendingLoot=null; G.draftQueued=false; G.jit.active=null; G.jit.queue=[]; G.player.hp=G.player.maxHp=1e6; faceWatch.t=0; } };`);
});
after(() => game?.close());

test("hidden decision: a pause with nothing on screen ends after 8 s, not before, and is written down", async () => {
  const r = await js(`F.run(); const n=faceWatch.fired; G.mode="pause"; faceWatchdogTick(7.9); const early=G.mode; faceWatchdogTick(.2); return {early,late:G.mode,fired:faceWatch.fired-n,log:window.__daH.log.some(e=>e.event==="watchdog_trigger")}`);
  assert.deepEqual(r, { early: "pause", late: "play", fired: 1, log: true });
});

test("hidden decision: a real pause screen is left alone, however long", async () => {
  const r = await js(`F.run(); const n=faceWatch.fired; G.mode="pause"; $("pauseOverlay").classList.add("on"); faceWatchdogTick(600); const mode=G.mode; F.run(); return {mode,fired:faceWatch.fired-n}`);
  assert.deepEqual(r, { mode: "pause", fired: 0 });
});

test("hidden decision: the loot waiting for an answer is offered again, not lost", async () => {
  const r = await js(`F.run(); const before=SAVE.settings.gearMode; SAVE.settings.gearMode="manual"; G.kills=1; const inst={key:Object.keys(WEAPONS)[0],stars:0,god:null}; G.pendingLoot=inst; const lc=$("lootChoice"); lc.style.display="none";
    faceWatchdogTick(8.1); const all=[G.pendingLoot,...(G.lootQueue||[])]; const out={kept:all.includes(inst)||G.weapons.some(w=>w.key===inst.key), shown:lc.style.display==="block"||!G.pendingLoot}; SAVE.settings.gearMode=before; F.run(); return out`);
  assert.deepEqual(r, { kept: true, shown: true });
});

test("frozen world: play mode with a clock that stands still for 3 s is unblocked, by the running game loop", async () => {
  // our own clock for "not before 3 s": a slow machine must not decide it
  const early = await js(`F.run(); const real=performance.now, ww=__worldWatch, n=ww.fired; let t=1e7; performance.now=()=>t; ww.lastT=-1; worldWatchTick(0); t+=2900; worldWatchTick(0); const at29=ww.fired-n; delete performance.now; if(performance.now!==real) performance.now=real; return at29`);
  assert.equal(early, 0, "too early: a short stop is part of the game");
  const n = await js("F.run(); __worldWatch.lastT=-1; G.hitStop=1e6; return __worldWatch.fired");
  await game.page.waitFor(`__worldWatch.fired>${n}`, 15000);
  const a = await js("G.enemies=[]; return {fired:__worldWatch.fired,stop:G.hitStop<=1,t:G.t}");
  assert.deepEqual([a.fired, a.stop], [n + 1, true]);
  await game.page.waitFor(`G.t>${a.t}`, 15000); // the world moves again
});

test("no wave: a run whose first wave never started gets it after 1.5 s", async () => {
  const r = await js(`F.run(); G.wave=0; tickWaveWatchdog(1.4); const early=G.wave; tickWaveWatchdog(.2); return {early,late:G.wave}`);
  assert.deepEqual(r, { early: 0, late: 1 });
});

test("no start screen: a page with nothing to press brings the title back after 3 s", async () => {
  const r = await js(`newGame(); hideAll(); bootFaceWatchTick(2.9); const early=!!document.querySelector(".overlay.on"); bootFaceWatchTick(.2); return {early,late:!!document.querySelector(".overlay.on"),why:/TITLE/.test(__worldWatch.lastReason)}`);
  assert.deepEqual(r, { early: false, late: true, why: true });
});

test("render: three failed WebGL frames switch to the 2D canvas, one failure does not, and 2D really draws", async () => {
  const r = await js(`F.run(); const keep=[PIXI_ON,pixiInitFailed,window.pixiSync]; PIXI_ON=true; pixiInitFailed=false; pixiFailStreak=0; const o={};
    window.pixiSync=()=>{ throw new Error("context lost") }; safePixiSync(0); window.pixiSync=()=>{}; safePixiSync(0); o.reset=pixiFailStreak===0&&PIXI_ON;
    window.pixiSync=()=>{ throw new Error("context lost") }; safePixiSync(0); safePixiSync(0); o.two=PIXI_ON; safePixiSync(0); o.three=PIXI_ON; o.why=/context lost/.test(renderFallbackReason);
    window.pixiSync=keep[2]; const c=canvas.getContext("2d"); c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,canvas.width,canvas.height); render();
    const px=c.getImageData(0,0,canvas.width,canvas.height).data; let lit=0; for(let i=3;i<px.length;i+=400) if(px[i]) lit++; o.drawn=lit/(px.length/400)>.9; return o`);
  assert.deepEqual(r, { reset: true, two: true, three: false, why: true, drawn: true });
});

test("render: the black-screen probe tells an empty frame from a drawn one", async () => {
  const r = await js(`const px=(n,c)=>Array.from({length:25},(_,i)=>i<n?c:[0,0,0,0]); return [probeIsBlack(px(0)),probeIsBlack(px(1,[9,9,9,255])),probeIsBlack(px(2,[9,9,9,255])),probeIsBlack(px(25,[40,40,40,255]))]`);
  assert.deepEqual(r, [true, true, false, false]);
});

// last: it leaves page errors behind on purpose
test("a crash in one frame does not stop the game, and is reported once however often it repeats", async () => {
  const before = await js(`F.run(); const real=window.update; window.__real=real; window.update=()=>{ throw new Error("nh-test frame crash") }; return {total:NH_TEL.total,sent:NH_TEL.sent}`);
  await game.page.waitFor(`NH_TEL.total>${before.total + 3}`, 15000); // several frames, or this proves nothing
  const mid = await js(`window.update=window.__real; G.enemies=[]; return {total:NH_TEL.total,sent:NH_TEL.sent,t:G.t}`);
  assert.equal(mid.sent - before.sent, 1);
  await game.page.waitFor(`G.t>${mid.t}`, 15000); // the loop still runs
  assert.ok(game.page.errors.every(e => /nh-test frame crash/.test(e)), game.page.errors.find(e => !/nh-test/.test(e)));
});
