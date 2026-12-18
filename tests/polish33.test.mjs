// NH-POLISH33 (2026-12-17): 267 same-args delegation functions in nh-b
// -> const aliases (identity preserved, census name counts invariant);
// salt137/breath131 telegraph loops hoisted out of drawEnemy in nh-c
// (once per frame after the south enemy loop, not per drawn enemy).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const b = readFileSync(join(play, "nh-b.js"), "utf8");
const c = readFileSync(join(play, "nh-c.js"), "utf8");

const SENTINELS = [
  ["wailaki290Phase", "liaoPhase290"],
  ["hupa291Phase", "cuiPhase291"],
  ["coeurdalene310Phase", "juePhase310"],
  ["twinKootenaiResoOnPlayerHit327", "twinkootenairesoOnPlayerHit327"],
  ["twinSwinomishResoSpdMul344", "twinswinomishresoSpdMul344"],
  ["natc245Phase", "jiongPhase245"],
  ["np229Phase", "chanPhase229"],
  ["mh228Phase", "huanPhase228"],
  ["wa205Phase", "huiPhase205"],
  ["udege179Phase", "udegeBikintidePhase179"],
];

test("delegation aliases: chain gone except the 2 diff-args, sentinels aliased", () => {
  // NH-POLISH34: _nh helper wrappers are delegation-shaped by design; exclude them.
  const deleg = [...b.matchAll(/function (\w+)\(([^)]*)\)\{ return (\w+)\(([^)]*)\); \}/g)]
    .filter((m) => !m[3].startsWith("_nh"));
  assert.deepEqual(deleg.map((m) => m[1]), ["danceContributeSelf", "spiritSightTier"]);
  for (const [alias, target] of SENTINELS) {
    assert.ok(b.includes(`const ${alias}=${target};`), alias);
    assert.ok(!b.includes(`function ${alias}(`), alias);
  }
});

test("stub equivalence: alias === target, args/return pass through", () => {
  const targets = SENTINELS.map(([, t]) => t);
  const stubs = targets.map((t) => `function ${t}(...a){ return ["${t}", ...a]; }`).join("\n");
  const aliases = SENTINELS.map(([a, t]) => `const ${a}=${t};`).join("\n");
  const ret = SENTINELS.map(([a]) => a).join(",");
  const run = new Function(`${stubs}\n${aliases}\nreturn {${ret}};`);
  const got = run();
  for (const [alias, target] of SENTINELS) {
    assert.equal(got[alias].name, target);
    assert.deepEqual(got[alias]("e", 7), [target, "e", 7]);
    assert.deepEqual(got[alias](), [target]);
  }
});

test("telegraph hoist: salt137/breath131 after south loop, outside drawEnemy", () => {
  assert.ok(c.includes("NH-POLISH33"));
  const draw = c.indexOf("function drawEnemy(e){");
  const south = c.indexOf("for(const e of ySorted) if(e.y>p.y");
  const marker = c.indexOf("/* NH-POLISH33:");
  const salt = c.indexOf("e137.salt137Tele");
  const breath = c.indexOf("e131.breath131Tele");
  assert.ok(draw >= 0 && south > draw && marker > south, "hoist site order");
  assert.ok(salt > marker && breath > salt, "telegraphs after marker");
  // exactly one draw site each (the other mentions are tick-side writes)
  assert.equal(c.split("for(const e137 of G.enemies)").length - 1, 1);
  assert.equal(c.split("for(const e131 of G.enemies)").length - 1, 1);
});
