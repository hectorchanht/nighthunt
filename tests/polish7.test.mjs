// NH-POLISH7 (2026-12-16): 828 damageEnemy factors = one data table + segmented runner.
// Was a ~97KB typeof+call chain evaluated on every hit. Order/kinds exact:
// !=mark(srcKey,e) apply only >1, >=(e), #=() apply only >1, plain=().
// Gap code stays verbatim between the 16 segments; one slot is empty: stormmarkMarkMul
// was listed twice and hit for 1.69 while its card prints 1.30 (logic audit 2026-12-31).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { play, playSrc } from "./lib/play-src.mjs";

const c = playSrc("nh-c.js");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const tableSrc = c.slice(c.indexOf("const _NH_DMG_MULS=["),
  c.indexOf("];", c.indexOf("const _NH_DMG_MULS=[")) + 2);
const entries = [...tableSrc.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
const kind = (e) => (e && "!>#".includes(e[0]) ? e[0] : "");
const name = (e) => (kind(e) ? e.slice(1) : e);

test("table: 828 factors, kind counts, all resolve, one empty slot, no factor twice", () => {
  assert.equal(entries.length, 828);
  assert.equal(entries.filter((e) => kind(e) === "!").length, 373);
  assert.equal(entries.filter((e) => kind(e) === ">").length, 261);
  assert.equal(entries.filter((e) => kind(e) === "#").length, 1);
  assert.equal(entries.filter((e) => kind(e) === "" && e).length, 192);
  assert.equal(entries.filter((e) => !e).length, 1);
  assert.equal(entries.filter((e) => name(e) === "stormmarkMarkMul").length, 1);
  for (const e of entries) if (e) assert.ok(all.includes(`function ${name(e)}(`), name(e));
});

test("16 segment calls in damageEnemy, contiguous coverage 0..828", () => {
  const calls = [...c.matchAll(/dmg\*=_nhDmgMulRun\((\d+),(\d+),srcKey,e\);/g)]
    .map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(calls.length, 16);
  assert.equal(calls[0][0], 0);
  assert.equal(calls[calls.length - 1][1], 828);
  for (let i = 1; i < calls.length; i++) assert.equal(calls[i][0], calls[i - 1][1]);
  // the old chain head is gone from damageEnemy
  assert.ok(!c.includes('if(typeof twinwailakiresoDmgMul290==="function")'));
});

test("runner: order, args, >1-only kinds, missing skipped, product exact", () => {
  const runnerSrc = c.slice(c.indexOf("let _nhDmgFns=null;"),
    c.indexOf("/* NH-POLISH30"));
  const calls = [];
  const win = {};
  for (const e of entries) {
    if (!e) continue;
    const n = name(e);
    // mark/# return 0.5 (must be ignored, >1-only); others return 1.001
    win[n] = (...args) => { calls.push([n, args]); return (kind(e) === "!" || kind(e) === "#") ? 0.5 : 1.001; };
  }
  const missing = name(entries[0]);
  delete win[missing]; // missing fn must be skipped, indices preserved
  const srcKey = "blade", eObj = { type: "x" };
  const run = new Function("window", `${tableSrc}\n${runnerSrc}\nreturn _nhDmgMulRun;`);
  const got = run(win)(0, 828, srcKey, eObj);
  let want = 1;
  for (const e of entries) {
    if (!e || name(e) === missing) continue;
    if (kind(e) === "!" || kind(e) === "#") continue; // 0.5 not >1
    want *= 1.001;
  }
  assert.equal(got, want);
  assert.equal(calls.length, 826); // every factor called once, missing and empty skipped
  // arg shapes per kind, in table order
  let ci = 0;
  for (const e of entries) {
    if (!e || name(e) === missing) continue;
    const [n, args] = calls[ci++];
    assert.equal(n, name(e));
    if (kind(e) === "!") assert.deepEqual(args, [srcKey, eObj], n);
    else if (kind(e) === ">") assert.deepEqual(args, [eObj], n);
    else assert.deepEqual(args, [], n);
  }
  // segment slice equals manual product of that slice
  const seg = run(win)(104, 723, srcKey, eObj);
  let segWant = 1;
  for (const e of entries.slice(104, 723)) {
    if (kind(e) === "!" || kind(e) === "#") continue;
    segWant *= 1.001;
  }
  assert.equal(seg, segWant);
});
