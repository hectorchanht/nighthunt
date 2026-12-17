// NH-POLISH4 (2026-12-16): hot-path caches — chip classify/hash once per id,
// wave dispatch fn+parity cached; overwritten duplicate definitions deleted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const a = readFileSync(join(play, "nh-a.js"), "utf8");
const b = readFileSync(join(play, "nh-b.js"), "utf8");
const c = readFileSync(join(play, "nh-c.js"), "utf8");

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
