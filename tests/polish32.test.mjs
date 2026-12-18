// NH-POLISH32 (2026-12-17): nh-a tail 187 SPR bake assigns
// -> _NH_SPR_A data table + one loop; order/rows/palette verbatim,
// wave comments kept between rows; player/rival + hunter/guardian
// aliases stay verbatim at head; oni/oni_ao share ONI_MAP.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const a = readFileSync(join(play, "nh-a.js"), "utf8");

test("spr bake table: present, tail assign chain gone, head kept", () => {
  assert.ok(a.includes("NH-POLISH32"));
  assert.ok(a.includes("const _NH_SPR_A=["));
  assert.ok(a.includes("for(const [_k,_m,_p] of _NH_SPR_A) SPR[_k]=bake(_m,_p,U);"));
  const assigns = a.match(/\bSPR(?:\.\w+|\["[^"]+"\])\s*=\s*bake\(/g) || [];
  assert.equal(assigns.length, 2); // player + rival only
  assert.ok(a.includes("SPR.player = bake(["));
  assert.ok(a.includes("SPR.rival = bake(["));
  assert.ok(a.includes("SPR.hunter = SPR.player"));
  assert.ok(a.includes("SPR.guardian = SPR.player"));
  assert.ok(a.indexOf("const ONI_MAP") < a.indexOf("const _NH_SPR_A=["));
});

test("stub equivalence: 187 rows, key order, bake args, oni map shared", () => {
  const i = a.indexOf("/* NH-POLISH32");
  assert.ok(i >= 0);
  const SPR = {}; const calls = [];
  const bake = (m, p, u) => { calls.push([m, p, u]); return { m, p, u }; };
  const run = new Function("SPR", "bake", "U",
    a.slice(i) + "; return _NH_SPR_A;");
  const table = run(SPR, bake, 3);
  assert.equal(table.length, 187);
  assert.equal(calls.length, 187);
  assert.equal(Object.keys(SPR).length, 187);
  assert.equal(table[0][0], "qiongqi");
  assert.equal(table[186][0], "dewi_sri");
  assert.deepEqual(Object.keys(SPR), table.map((r) => r[0]));
  for (const [k, m, p] of table) {
    assert.equal(typeof k, "string");
    assert.ok(Array.isArray(m) && m.every((r) => typeof r === "string"), k);
    assert.ok(p && typeof p === "object", k);
  }
  assert.ok(calls.every((c) => c[2] === 3));
  assert.equal(SPR.oni.m, SPR.oni_ao.m);
  assert.notDeepEqual(SPR.oni.p, SPR.oni_ao.p);
});
