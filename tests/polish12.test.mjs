// NH-POLISH12 (2026-12-16): 329 spawnLairBoss lair gates = one data table
// + one lookup. Was ~69KB if-chain (108 direct + 221 typeof-guarded).
// Gate called exactly once iff lair.id matches; unknown id calls no gate;
// null-prototype table so inherited keys miss cleanly; tail verbatim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const start = c.indexOf("const _NH_LAIR_GATES=Object.assign(Object.create(null),{");
assert.ok(start >= 0, "lair gate table (null-prototype)");
const tableSrc = c.slice(start, c.indexOf("\n});", start) + 4);
const entries = [...tableSrc.matchAll(/([A-Za-z_$][\w$]*):([A-Za-z_$][\w$]*)/g)]
  .map((m) => [m[1], m[2]]);

test("table: 329 gates, unique ids, sentinels, all resolve", () => {
  assert.equal(entries.length, 329);
  assert.deepEqual(entries[0], ["izumo", "keeperGateOpen"]);
  assert.deepEqual(entries[108], ["wailaki290", "wailakiGateOpen290"]);
  assert.deepEqual(entries[328], ["belarus125", "belarusGateOpen125"]);
  assert.equal(new Set(entries.map((e) => e[0])).size, 329);
  assert.equal(new Set(entries.map((e) => e[1])).size, 328);
  assert.deepEqual(entries.filter((e) => e[1] === "seAsiaGateOpen").map((e) => e[0]),
    ["eclipsesea", "leyakwood"]);
  for (const [, gate] of entries) {
    assert.ok(all.includes(`function ${gate}(`), gate);
  }
});

test("lookup exact, old chain gone, tail right after", () => {
  assert.ok(c.includes("const _lg=_NH_LAIR_GATES[lair.id]; if(_lg && !_lg()) return null;"));
  assert.ok(!c.includes('if(lair.id==="izumo" && !keeperGateOpen())'));
  assert.ok(!c.includes('if(lair.id==="wailaki290" && typeof wailakiGateOpen290==="function"'));
  assert.ok(!c.includes('if(lair.id==="belarus125" && typeof belarusGateOpen125==="function"'));
  const iLookup = c.indexOf("const _lg=_NH_LAIR_GATES[lair.id];");
  const iTail = c.indexOf("const e=spawnEnemy(lair.boss, lair.x, lair.y);", iLookup);
  assert.ok(iTail > iLookup && iTail - iLookup < 200, "spawn tail right after lookup");
});

test("semantics: match-only call, unknown/inherited ids miss", () => {
  const calls = [];
  const stub = Object.assign(Object.create(null),
    Object.fromEntries(entries.map(([id], i) => [id, () => { calls.push(id); return i % 3 !== 0; }])));
  const lookup = (id) => { const g = stub[id]; return g && !g() ? null : "spawn"; };
  assert.equal(lookup("izumo"), null);            // i=0 closed
  assert.deepEqual(calls, ["izumo"]);
  assert.equal(lookup("saltsea"), "spawn");       // i=1 open
  assert.deepEqual(calls, ["izumo", "saltsea"]);
  for (const id of ["unknown_lair_xyz", "", "constructor", "__proto__", "prototype"]) {
    assert.equal(lookup(id), "spawn", id);
  }
  assert.deepEqual(calls, ["izumo", "saltsea"], "no gate called for unknown ids");
});
