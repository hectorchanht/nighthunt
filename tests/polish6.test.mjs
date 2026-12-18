// NH-POLISH6 (2026-12-16): 537 movement SpdMul factors = one data table + runner.
// Was a 79.9KB typeof+call chain in update() every frame. Order/args exact;
// goldtouch163/panther165 splice bug fixed (both printed effects were dead x1);
// dead duplicate skillPointsTotal deleted (only duplicate definition left).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const tableSrc = c.slice(c.indexOf("const _NH_SPD_MULS=["),
  c.indexOf("];", c.indexOf("const _NH_SPD_MULS=[")) + 2);
const entries = [...tableSrc.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const names = entries.filter((e) => !e.startsWith("@")).map((e) => e.replace(/^>/, ""));

test("table: 537 unique factors, 149 v-arg, 4 sentinels in place, all resolve", () => {
  assert.equal(names.length, 537);
  assert.equal(new Set(names).size, 537);
  assert.equal(entries.filter((e) => e.startsWith(">")).length, 149);
  assert.deepEqual(entries.filter((e) => e.startsWith("@")),
    ["@mag", "@mud", "@jixing", "@zone"]);
  assert.equal(entries.indexOf("@mag"), 495); // 494 chain factors + reinserted goldtouch163
  for (const n of names) assert.ok(all.includes(`function ${n}(`) || all.includes(`const ${n}=`), n); // NH-POLISH33 alias form
  // splice-bug pair are normal adjacent entries now
  assert.equal(entries.indexOf("pantherSpdMul165"),
    entries.indexOf("goldtouchSpdMul163") + 1);
});

test("no typeof-splice dead factor anywhere; movement uses the runner once", () => {
  assert.ok(!/typeof [A-Za-z_$][\w$]*\s*\*\s*\(typeof/.test(all));
  assert.equal(c.split("const sp=p.spd*_nhSpdMul(v,mag,mud);").length - 1, 1);
  assert.ok(!c.includes("const sp=p.spd * (typeof"));
});

test("skillPointsTotal defined exactly once (live version)", () => {
  assert.equal(all.split("function skillPointsTotal(").length - 1, 1);
  assert.ok(all.includes("SAVE.nightsCleared"));
});

test("runner: order, v-args, sentinels, missing skipped, product exact", () => {
  const runnerSrc = c.slice(c.indexOf("let _nhSpdFns=null;"),
    c.indexOf("function update(dt){"));
  const calls = [];
  const win = {};
  for (const e of entries) {
    if (e.startsWith("@")) continue;
    const n = e.replace(/^>/, "");
    win[n] = (v) => { calls.push([n, v]); return 1.001; };
  }
  delete win[names[0]]; // missing fn must be skipped, not throw
  const v = { x: 1, y: 0 };
  const run = new Function("window", "G", "gearTier",
    `${tableSrc}\n${runnerSrc}\nreturn _nhSpdMul;`);
  const got = run(win, { zoneT: 1 }, () => 2)(v, 0.5, 0.55);
  let want = 1;
  for (const e of entries) {
    if (e === "@mag") want *= 0.35 + 0.65 * 0.5;
    else if (e === "@mud") want *= 0.55;
    else if (e === "@jixing") want *= 1 + 0.04 * 2;
    else if (e === "@zone") want *= 1.08;
    else if (e.replace(/^>/, "") !== names[0]) want *= 1.001;
  }
  assert.equal(got, want);
  assert.equal(calls.length, 536);
  for (const [n, arg] of calls) {
    const e = entries.find((x) => x.replace(/^>/, "") === n);
    assert.equal(arg, e.startsWith(">") ? v : undefined, n);
  }
  // zone off: ratio exactly 1.08
  const off = run(win, { zoneT: 0 }, () => 2)(v, 0.5, 0.55);
  assert.ok(Math.abs(got / off - 1.08) < 1e-12);
});
