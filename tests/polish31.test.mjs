// NH-POLISH31 (2026-12-17): nh-b head 3,862 contiguous SPR bake assigns
// -> _NH_SPR_B data table + one loop; order/dups (peri/tengri/dev)/
// rows/palette verbatim, wave comments kept between rows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const b = readFileSync(join(play, "nh-b.js"), "utf8");

test("spr bake table: present, old assign chain gone", () => {
  assert.ok(b.includes("NH-POLISH31"));
  assert.ok(b.includes("const _NH_SPR_B=["));
  assert.ok(b.includes("for(const [_k,_m,_p] of _NH_SPR_B) SPR[_k]=bake(_m,_p,U);"));
  assert.equal((b.match(/\bSPR(?:\.\w+|\["[^"]+"\])\s*=\s*bake\(/g) || []).length, 0);
  assert.ok(b.indexOf("const _NH_SPR_B=[") < b.indexOf("const MONSTER_GAME"));
});

test("stub equivalence: 3862 rows, dup keys, key order, bake args", () => {
  const a = b.indexOf("/* NH-POLISH31");
  const z = b.indexOf("const MONSTER_GAME");
  assert.ok(a >= 0 && z > a);
  const SPR = {}; const calls = [];
  const bake = (m, p, u) => { calls.push([m, p, u]); return { m, p, u }; };
  const run = new Function("SPR", "bake", "U",
    b.slice(a, z) + "; return _NH_SPR_B;");
  const table = run(SPR, bake, 3);
  assert.equal(table.length, 3862);
  assert.equal(calls.length, 3862);
  assert.equal(Object.keys(SPR).length, 3859);
  for (const dup of ["peri", "tengri", "dev"])
    assert.equal(table.filter((r) => r[0] === dup).length, 2, dup);
  for (const k of ["inkanyamba-great", "shango-form", "hun-came"])
    assert.ok(k in SPR, k);
  for (const [k, m, p] of table) {
    assert.equal(typeof k, "string");
    assert.ok(Array.isArray(m) && m.every((r) => typeof r === "string"), k);
    assert.ok(p && typeof p === "object", k);
  }
  assert.ok(calls.every((c) => c[2] === 3));
  assert.equal(table[0][0], "dokkaebi");
  assert.equal(table[3861][0], "pombero");
  const lastPeri = [...table].reverse().find((r) => r[0] === "peri");
  assert.deepEqual(SPR.peri.m, lastPeri[1]);
  assert.deepEqual(SPR.peri.p, lastPeri[2]);
});
