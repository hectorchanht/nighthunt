// NH-POLISH11 (2026-12-16): 334 pickType pool gates = one data table +
// segmented runner. Was ~104KB typeof+filter chain per spawn pick.
// Gate order exact, every gate still called, omen spawnbias gap verbatim
// between segments (58|276), fav/tot/rng tail verbatim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const start = c.indexOf("const _NH_POOL_GATES=[");
assert.ok(start >= 0, "pool gate table");
const tableSrc = c.slice(start, c.indexOf("\n];", start) + 3);
const pairs = [...tableSrc.matchAll(/\[([A-Za-z_$][\w$]*),([A-Za-z_$][\w$]*)\]/g)]
  .map((m) => [m[1], m[2]]);

test("table: 334 gates, unique, sentinels, all resolve", () => {
  assert.equal(pairs.length, 334);
  assert.deepEqual(pairs[0], ["ganeshaGateOpen", "INDIA_IDS"]);
  assert.deepEqual(pairs[57], ["laosGateOpen", "LAOS_POOL_IDS"]);
  assert.deepEqual(pairs[58], ["zapotecGateOpen70", "ZAPOTEC_POOL_IDS"]);
  assert.deepEqual(pairs[333], ["ukraineGateOpen106", "UKRAINE_POOL_IDS"]);
  assert.equal(new Set(pairs.map((p) => p[0])).size, 334);
  assert.equal(new Set(pairs.map((p) => p[1])).size, 334);
  for (const [gate, ids] of pairs) {
    assert.ok(all.includes(`function ${gate}(`), gate);
    assert.ok(all.includes(`const ${ids}`), ids);
  }
});

test("call sites exact, old chain gone, omen gap between segments", () => {
  assert.ok(c.includes("pool=_nhPoolGateRun(pool,0,58);"));
  assert.ok(c.includes("pool=_nhPoolGateRun(pool,58,334);"));
  assert.ok(!c.includes('if(typeof ganeshaGateOpen==="function"'));
  assert.ok(!c.includes('if(typeof ukraineGateOpen106==="function"'));
  const i1 = c.indexOf("pool=_nhPoolGateRun(pool,0,58);");
  const iOmen = c.indexOf("omenActive", i1);
  const i2 = c.indexOf("pool=_nhPoolGateRun(pool,58,334);");
  assert.ok(i1 < iOmen && iOmen < i2, "omen spawnbias stays between segments");
  assert.ok(c.slice(iOmen, i2).includes("spawnbias"));
  const iFav = c.indexOf("const fav=(BIOME_BEASTS[G.terrainId]||[]);", i2);
  assert.ok(iFav > i2 && iFav - i2 < 200, "fav tail right after segment 2");
});

test("runner: order, every gate called, filter semantics", () => {
  const rStart = c.indexOf("function _nhPoolGateRun(pool,from,to){");
  const runnerSrc = c.slice(rStart, c.indexOf("\n}\n", rStart) + 3);
  // stub table: gate i open iff i%3!==0, ids overlap on shared buckets
  const calls = [];
  const stubPairs = pairs.map((_, i) => [
    () => { calls.push(i); return i % 3 !== 0; },
    [`m${i}a`, `shared${i % 7}`],
  ]);
  const run = new Function("_NH_POOL_GATES", `${runnerSrc}\nreturn _nhPoolGateRun;`)(stubPairs);
  const pool = [];
  for (let i = 0; i < 334; i += 3) pool.push([`m${i}a`, 1], [`shared${i % 7}`, 2]);
  pool.push(["neutral", 3]);
  const seg1 = run(pool.map((p) => [...p]), 0, 58);
  assert.deepEqual(calls, Array.from({ length: 58 }, (_, i) => i));
  calls.length = 0;
  const out = run(seg1, 58, 334);
  assert.deepEqual(calls, Array.from({ length: 276 }, (_, i) => i + 58));
  // expected: entry survives iff no closed gate lists it
  const closed = new Set();
  stubPairs.forEach(([, ids], i) => { if (i % 3 === 0) ids.forEach((x) => closed.add(x)); });
  assert.deepEqual(out, pool.filter((p) => !closed.has(p[0])));
});
