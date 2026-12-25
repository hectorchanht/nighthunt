// NH-POLISH4 (2026-12-16): hot-path caches — chip classify/hash once per id,
// wave dispatch fn+parity cached; overwritten duplicate definitions deleted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { playSrc } from "./lib/play-src.mjs";

const a = playSrc("nh-a.js");
const b = playSrc("nh-b.js");
const c = playSrc("nh-c.js");

test("virtual chip: meta cache, stagger literal kept, govern uses cached wrap", () => {
  assert.ok(a.includes("_nhChipMeta"));
  assert.ok(a.includes("h%6!==_nfFrame%6"));
  assert.ok(a.includes("chip._wrap"));
  assert.equal(a.includes("_nhRealIds"), false);
});

test("wave dispatch: fn+parity cached, stagger preserved", () => {
  assert.ok(c.includes("_nhDispatchCache"));
  assert.ok(c.includes("e[1]%2!==_nfFrame%2"));
  assert.ok(c.includes("e[0](dt*2)"));
});

test("overwritten duplicate definitions stay deleted (one definition each)", () => {
  for (const name of ["steppeTeleS", "steppePhase", "steppeSpdMul", "stormmarkMarkMul", "stormDmgMul"])
    assert.equal(b.split("function " + name + "(").length - 1, 1, name);
});
