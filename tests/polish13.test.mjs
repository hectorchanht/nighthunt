// NH-POLISH13 (2026-12-16): contractUnlocked 123 god ids (8 always-true +
// 115 -> 47 gates) one null-prototype data table, gate names resolved per
// call (gates defined in later-loaded nh-b/nh-c; missing gate = falsy, same
// as old typeof guard); susanoo/odin specials + tail verbatim. waveEventPool
// 2x .concat typeof chains -> _NH_EVENT_GATES 5 pairs + _nhEventPool runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const a = readFileSync(join(play, "nh-a.js"), "utf8");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const start = a.indexOf("const _NH_CONTRACT_GATES=Object.assign(Object.create(null),{");
assert.ok(start >= 0, "contract gate table (null-prototype)");
const tableSrc = a.slice(start, a.indexOf("});", start) + 3);
const entries = [...tableSrc.matchAll(/"([^"]+)":(true|"([^"]+)")/g)]
  .map((m) => [m[1], m[3] ?? true]);

test("contract table: 123 ids, 8 true, 115 -> 47 gates, sentinels, resolve", () => {
  assert.equal(entries.length, 123);
  assert.equal(new Set(entries.map((e) => e[0])).size, 123);
  assert.deepEqual(entries.filter((e) => e[1] === true).map((e) => e[0]),
    ["orpheuspact164", "bendispact164", "cybelepact163", "sabaziospact163",
     "dakuwaqapact162", "degeipact162", "loki", "set"]);
  const gateEntries = entries.filter((e) => e[1] !== true);
  assert.equal(gateEntries.length, 115);
  assert.equal(new Set(gateEntries.map((e) => e[1])).size, 47);
  assert.deepEqual(entries[6], ["leosiapact161", "samoaGateOpen161"]);
  assert.deepEqual(entries[122], ["vanapagan103", "estoniaGateOpen103"]);
  for (const [, gate] of gateEntries) {
    assert.ok(all.includes(`function ${gate}(`), gate);
  }
});

test("contract lookup exact, old chain gone, specials+tail verbatim", () => {
  assert.ok(a.includes('const _cg=_NH_CONTRACT_GATES[c.god]; if(_cg===true) return true; if(_cg) return typeof globalThis[_cg]==="function" && globalThis[_cg]();'));
  assert.ok(!a.includes('if(c.god==="leosiapact161"'));
  assert.ok(!a.includes('if(c.god==="vanapagan103"'));
  assert.ok(a.includes('if(c.god==="susanoo") return keeperGateOpen(); if(c.god==="odin") return godAffinity("odin")>=2;'));
  assert.ok(a.includes("if(c.god) return godAffinity(c.god)>=GOD_AFFINITY_UNLOCK; if(c.species) return isTongxiao(c.species);"));
});

test("contract semantics: match-only call, missing falsy, inherited miss", () => {
  const table = Object.assign(Object.create(null), Object.fromEntries(entries));
  const calls = [];
  const lookup = (god, gates) => {
    const cg = table[god];
    if (cg === true) return true;
    if (cg) return typeof gates[cg] === "function" && (calls.push(cg), gates[cg]());
    return "tail";
  };
  assert.equal(lookup("loki", {}), true);
  assert.equal(lookup("leosiapact161", { samoaGateOpen161: () => true }), true);
  assert.deepEqual(calls, ["samoaGateOpen161"]);
  assert.equal(lookup("leosiapact161", {}), false); // missing gate = old typeof guard
  for (const id of ["unknown_xyz", "", "constructor", "__proto__", "toString", undefined, null]) {
    assert.equal(lookup(id, {}), "tail", String(id));
  }
});

test("event pool: 5 pairs exact order, runner, old concat chain gone", () => {
  const m = c.match(/const _NH_EVENT_GATES=(\[.*?\]);/);
  assert.ok(m, "event gate table");
  assert.deepEqual(JSON.parse(m[1]),
    [["hausaGateOpen112", "kusugu112"], ["belarusGateOpen125", "kupala125"],
     ["swahiliGateOpen115", "moonrise115"], ["englandGateOpen114", "windsorhorn114"],
     ["dogonGateOpen113", "sigui113"]]);
  assert.ok(c.includes("function _nhEventPool(base){"));
  assert.ok(c.includes('return _nhEventPool(["jaderain","fog","wander","rift","bloodmoon","iwato"]);'));
  assert.ok(c.includes('return _nhEventPool(["horde","pack","elite","rift","bloodmoon","iwato"]);'));
  assert.ok(!c.includes('.concat((typeof hausaGateOpen112==="function"'));
  for (const [gate] of JSON.parse(m[1])) assert.ok(all.includes(`function ${gate}(`), gate);
});
