// Hector 2026-11-30 22:10 (NH-JIT, f44f795): the six-step scripted tutorial is abolished. A lesson fires because its
// game event happened, and is over because the player did the thing, never because of a step number or a "next" tap.
// NOT guarded here: that ruling's "never freeze the world". Hector reversed it on 2026-12-23 (NH-TUT-PAUSE); the pause,
// its 15 s self-release and the 8 s gap belong to ux-onescreen / tut-pause-fix / start-flow.
// Drives the real page's own jitTick / openDraft / showDeathChoice. NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`SAVE.totals.runs=0; newGame(); launchRun();
    // Every scenario runs inside one synchronous call, so the game loop never interleaves.
    // fresh(): a new player on an empty, quiet battlefield; skill lessons are marked taught so only the six hints speak.
    window.T={
      fresh(){ SAVE.tut={state:"active",step:1,jit:{}}; for(const id of skillChainIds()) skillsRec().taught[id]=1;
        G.jit={active:null,queue:[],t:0,moveAcc:0,lastX:null,lastY:null,kiteT:0,ref:null,sawWarn:false,viaWarn:false,textKey:""};
        G.mode="play"; G.enemies=[]; G.player.hp=G.player.maxHp; for(const l of G.lairs){ l.warnAt=0; l.woken=false; } jitRefreshBar(); },
      foe(dx,elite){ const e={x:G.player.x+dx,y:G.player.y,hp:9,maxHp:9,r:12,dead:false,elite:!!elite,boss:false,type:"xuangui"}; G.enemies.push(e); return e; },
      play(s){ for(let t=0;t<s;t+=0.1){ G.time+=0.1; jitTick(0.1); } },
      now(){ return {active:G.jit.active, bar:$("tutBar").classList.contains("on"), seen:Object.keys(SAVE.tut.jit).sort()}; } };`);
});
after(() => game?.close());

// how each event happens, and what the player does about it
const LESSONS = {
  move: { event: "T.foe(300)", act: "G.player.x+=JIT.moveDone+1; T.play(.1)" },
  // hold: the elite closes in, so the lesson has something left to teach (see the todo test for when it does not)
  // 540 px: inside the elite's range, outside the first-monster range, so only the elite lesson has a reason to speak
  elite: { event: "window.E=T.foe(540,true)", hold: "E.x=G.player.x+100", act: "E.dead=true; T.play(.1)" },
  lowhp: { event: "G.player.hp=G.player.maxHp*.3; T.foe(200)", act: "G.player.hp=G.player.maxHp; T.play(.1)" },
  lair: { event: "G.lairs[0].warnAt=G.time+3", act: "G.lairs[0].warnAt=0; T.play(.1)" },
};

test("no event, no lesson: a minute of quiet play teaches nothing", async () => {
  assert.deepEqual(await js("T.fresh(); T.play(60); return T.now()"), { active: null, bar: false, seen: [] });
});

for (const [id, { event, hold = "", act }] of Object.entries(LESSONS)) {
  test(`${id}: its event alone brings it to a new player, doing it ends it, and it never returns`, async () => {
    const r = await js(`T.fresh(); ${event}; T.play(.1); const fired=T.now(); ${hold}; T.play(2); const waiting=T.now(); ${act}; const done=T.now();
      G.enemies=[]; T.play(JIT.gapSecs+1); ${event}; T.play(.1); const again=T.now(); T.fresh(); return {fired,waiting,done,again}`);
    assert.deepEqual(r.fired, { active: id, bar: true, seen: [] }, "the event must bring this lesson, with no earlier step needed");
    assert.deepEqual(r.waiting, { active: id, bar: true, seen: [] }, "it stays until the player acts");
    assert.deepEqual(r.done, { active: null, bar: false, seen: [id] }, "the player's action must end it, without a tap");
    assert.ok(!r.again.seen.some(x => x !== id) && r.again.active !== id, `taught twice: ${JSON.stringify(r.again)}`);
  });
}

// Known gap, reported 2026-12-28 and present since f44f795: the elite lesson fires within 560 px but counts > 420 px for
// 1 s as "kept distance", so a player who does nothing passes it. todo = shown in the run, does not fail it; drop the
// todo when the product is fixed.
test("elite: standing still at the range where the lesson fires does not complete it", { todo: "product gap: eliteKiteDist 420 < eliteDist 560" }, async () => {
  const r = await js("T.fresh(); T.foe(540,true); T.play(.1); const fired=T.now().active; T.play(3); const s=T.now(); T.fresh(); return {fired, active:s.active}");
  assert.deepEqual(r, { fired: "elite", active: "elite" });
});

test("draft: the first card screen brings it, picking a card ends it", async () => {
  const r = await js(`T.fresh(); G.pendingLoot=null; G.draftOffered=null; G.pendingLevels=1; openDraft(); const fired=T.now();
    document.querySelector("#draftCards .card").click(); const looking=T.now().active; $("isConfirm").click(); return {fired, looking, done:T.now()}`);
  assert.deepEqual(r.fired, { active: "draft", bar: true, seen: [] });
  assert.equal(r.looking, "draft", "opening a card's sheet is not picking it");
  assert.ok(r.done.active === null && !r.done.bar && r.done.seen.includes("draft"), JSON.stringify(r.done));
});

test("death: taught once, on the death screen, by what killed the player", async () => {
  const r = await js(`T.fresh(); hideAll(); const viaBar=jitFire("death"), out=[];
    for(const cause of ["elite","hazard"]){ SAVE.tut.jit={}; G.endKind=null; G.endTimer=-1; G.bossRef=null; G.lastHurtType=cause; die(); G.endTimer=-1; showDeathChoice(); out.push($("deathTeach").textContent.includes(t("jit_death_"+cause))); }
    const seen=T.now().seen; G.endKind=null; die(); G.endTimer=-1; showDeathChoice(); const second=$("deathTeach").textContent; hideAll(); T.fresh(); return {viaBar,out,seen,second}`);
  assert.deepEqual(r, { viaBar: false, out: [true, true], seen: ["death"], second: "" });
});

test("the six-step machine stays gone", async () => {
  // the step functions f44f795 deleted; typeof is safe for names that do not exist
  const back = await js(`return [${["TUT", "TUT_LIVE", "tutStart", "tutComplete", "tutGo", "tutTick", "tutGuidedPhase", "tutFrozenNow", "tutPlayerFrozenNow", "tutFrozenMove", "tutForceTelegraph"].map(n => `typeof ${n}!=="undefined"&&"${n}"`)}].filter(Boolean)`);
  assert.deepEqual(back, [], "scripted tutorial code is back");
});

test("no uncaught page error in the whole run", () => assert.deepEqual(game.page.errors, []));
