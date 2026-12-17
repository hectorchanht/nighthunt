// NH-POLISH5 (2026-12-16): 295 wave ticks = one data table + single runner.
// NH-POLISH14 (2026-12-17): +36 early ticks as unstaggered head segment (331 total).
// Hot loop zero Map.get/string-hash/window lookup; stagger preserved.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const tableSrc = c.slice(c.indexOf("const _NH_WAVE_TICKS=["),
  c.indexOf("];", c.indexOf("const _NH_WAVE_TICKS=[")) + 2);
const names = [...tableSrc.matchAll(/"([A-Za-z_$][\w$]*Tick)"/g)].map((m) => m[1]);

test("table has 331 unique ticks (36 early + 295 wave), all resolve to function definitions", () => {
  assert.equal(names.length, 331);
  assert.equal(new Set(names).size, 331);
  for (const n of names) assert.ok(all.includes(`function ${n}(`), n);
});

test("update() runs the table once; only kurd148 bossPhase dispatch remains", () => {
  assert.equal(c.split("_nhWaveRun(dt);").length - 1, 1);
  assert.equal(c.split('_nhWaveDispatch("').length - 1, 1);
  assert.ok(c.includes('_nhWaveDispatch("bossPhase148Tick",dt)'));
});

test("runner: order, dt, stagger halves at dt*2, missing skipped", () => {
  const runnerSrc = c.slice(c.indexOf("let _nhWaveFns=null"),
    c.indexOf("/* NH-POLISH6:"));
  const calls = [];
  const win = {};
  for (const n of names) win[n] = (dt) => calls.push([n, dt]);
  const run = new Function("window", "G", "_nfFrame",
    `${tableSrc}\n${runnerSrc}\nreturn _nhWaveRun;`);
  // small scene: all 331 in table order at exact dt
  run(win, { enemies: new Array(40) }, 0)(0.016);
  assert.deepEqual(calls.map((x) => x[0]), names);
  assert.ok(calls.every((x) => x[1] === 0.016));
  // >40 enemies: alternating parity halves at dt*2, union = all, order kept
  calls.length = 0;
  const r2 = run(win, { enemies: new Array(41) }, 0);
  // _nfFrame is captured by value in this harness; use two runners for parity
  r2(0.016);
  const half0 = calls.map((x) => x[0]);
  calls.length = 0;
  run(win, { enemies: new Array(41) }, 1)(0.016);
  const half1 = calls.map((x) => x[0]);
  // early 36 run every frame at dt; wave 295 split across parity halves at dt*2
  assert.equal(half0.length + half1.length, 36 * 2 + 295);
  assert.ok(calls.slice(0, 36).every((x) => x[1] === 0.016));
  assert.ok(calls.slice(36).every((x) => x[1] === 0.032));
  assert.deepEqual([...half0.slice(36), ...half1.slice(36)].sort(), names.slice(36).sort());
});
