// NH-POLISH14 (2026-12-17): 36 early direct ticks (pollution..minoan) =
// unstaggered head segment of _NH_WAVE_TICKS (36+295=331); exact order/dt/
// position, wave segment keeps >40 stagger + frame parity (36 even).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const EARLY = ("pollutionTick nagaCoilTick mistTick seasiaTick koreaTick persiaTick " +
  "andesTick kalevalaTick mongoliaTick arabiaTick balticTick namericaTick " +
  "auroraTick floodTick himmapanTick philippinesTick ethiopiaTick " +
  "mesopotamiaTick romanTick georgiaTick armeniaTick indonesiaTick zuluTick " +
  "yorubaTick amazonTick yakutTick khmerTick basqueTick tibetTick hungaryTick " +
  "germanicTick turkicTick samiTick berberTick phoeniciaTick minoanTick").split(" ");

const tableSrc = c.slice(c.indexOf("const _NH_WAVE_TICKS=["),
  c.indexOf("];", c.indexOf("const _NH_WAVE_TICKS=[")) + 2);
const names = [...tableSrc.matchAll(/"([A-Za-z_$][\w$]*Tick)"/g)].map((m) => m[1]);

test("table: 331 = 36 early head + 295 wave, unique, all resolve, sentinels", () => {
  assert.equal(names.length, 331);
  assert.equal(new Set(names).size, 331);
  assert.deepEqual(names.slice(0, 36), EARLY);
  assert.equal(names[36], "meso50Tick");
  assert.equal(names[330], "ukraine106Tick");
  for (const n of names) assert.ok(all.includes(`function ${n}(`), n);
  assert.ok(c.includes("NH-POLISH14"));
  assert.ok(c.includes("_nhWaveEarly"));
});

test("36 direct call lines gone; single _nhWaveRun call site remains", () => {
  for (const n of EARLY) assert.ok(!c.includes(`\n  ${n}(dt);`), n);
  assert.equal(c.split("_nhWaveRun(dt);").length - 1, 1);
});

test("runner: early every frame dt, wave stagger parity/dt*2, missing-safe", () => {
  const runnerSrc = c.slice(c.indexOf("let _nhWaveFns=null"),
    c.indexOf("/* NH-POLISH6:"));
  const mk = (missing = new Set()) => {
    const calls = [];
    const win = {};
    for (const n of names) if (!missing.has(n)) win[n] = (dt) => calls.push([n, dt]);
    const run = new Function("window", "G", "_nfFrame",
      `${tableSrc}\n${runnerSrc}\nreturn _nhWaveRun;`);
    return { calls, run, win };
  };
  // small scene: all 331 in order at exact dt
  let h = mk();
  h.run(h.win, { enemies: new Array(40) }, 0)(0.016);
  assert.deepEqual(h.calls.map((x) => x[0]), names);
  assert.ok(h.calls.every((x) => x[1] === 0.016));
  // >40, parity 0/1: early 36 at dt both frames; wave halves at dt*2,
  // same subsets as pre-polish14 (36 even => parity preserved)
  const halves = [];
  for (const frame of [0, 1]) {
    h = mk();
    h.run(h.win, { enemies: new Array(41) }, frame)(0.016);
    assert.deepEqual(h.calls.slice(0, 36).map((x) => x[0]), EARLY);
    assert.ok(h.calls.slice(0, 36).every((x) => x[1] === 0.016));
    assert.ok(h.calls.slice(36).every((x) => x[1] === 0.032));
    halves.push(h.calls.slice(36).map((x) => x[0]));
  }
  assert.equal(halves[0].length, 148);
  assert.equal(halves[1].length, 147);
  assert.deepEqual([...halves[0], ...halves[1]].sort(), names.slice(36).sort());
  assert.equal(halves[0][0], "meso50Tick");
  // missing early fn: remaining 35 unstaggered, boundary exact
  h = mk(new Set(["mistTick"]));
  h.run(h.win, { enemies: new Array(41) }, 0)(0.016);
  assert.equal(h.calls.slice(0, 35).filter((x) => EARLY.includes(x[0])).length, 35);
  assert.ok(h.calls.slice(0, 35).every((x) => x[1] === 0.016));
});
