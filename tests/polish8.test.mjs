// NH-POLISH8 (2026-12-16): 235 enemy contact-damage factors = one data table + runner.
// Was a ~23KB typeof+call chain (149 ternary + 86 if) evaluated per contact hit.
// ">"=(e) always applied, plain=(). Segments: 0..149 inside Math.max/armor,
// 149..232, verbatim dmg+= gaps, 232..235 before element resist.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const tableSrc = c.slice(c.indexOf("const _NH_CONTACT_MULS=["),
  c.indexOf("];", c.indexOf("const _NH_CONTACT_MULS=[")) + 2);
const entries = [...tableSrc.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const name = (e) => (e[0] === ">" ? e.slice(1) : e);

test("table: 235 factors, 231 (e) + 4 no-arg, unique, all resolve", () => {
  assert.equal(entries.length, 235);
  assert.equal(entries.filter((e) => e[0] === ">").length, 231);
  assert.deepEqual(entries.filter((e) => e[0] !== ">").sort(),
    ["gripTakenMul", "hairTakenMul132", "petrifyTakenMul118", "whisperHurtMul111"]);
  assert.equal(new Set(entries.map(name)).size, 235);
  assert.equal(name(entries[0]), "hcDmgMul221");
  assert.equal(name(entries[148]), "twinDmgMul197");
  assert.equal(name(entries[149]), "packMarkMul129");
  assert.equal(name(entries[234]), "hairTakenMul132");
  for (const e of entries) assert.ok(all.includes(`function ${name(e)}(`), name(e));
});

test("3 segment calls in exact positions, old chain gone", () => {
  assert.ok(c.includes("e.dmg*_nhContactMulRun(0,149,e)*wakeRageMul(e)"));
  assert.ok(c.includes("dmg*=_nhContactMulRun(149,232,e);"));
  assert.ok(c.includes("dmg*=_nhContactMulRun(232,235,e);"));
  const iB = c.indexOf("dmg*=_nhContactMulRun(149,232,e);");
  const iAdd1 = c.indexOf("dmg+=(typeof tupaCycleStrikeBonus");
  const iAdd2 = c.indexOf("dmg+=(typeof igboThunderChainBonus64");
  const iC = c.indexOf("dmg*=_nhContactMulRun(232,235,e);");
  const iResist = c.indexOf("HERO_RESIST[G.heroId]", iC);
  assert.ok(iB < iAdd1 && iAdd1 < iAdd2 && iAdd2 < iC && iC < iResist);
  assert.ok(!c.includes('*(typeof hcDmgMul221==="function"?hcDmgMul221(e):1)'));
  assert.ok(!c.includes('if(typeof packMarkMul129==="function") dmg*=packMarkMul129(e);'));
});

test("runner: order, args, missing skipped, product exact", () => {
  const runnerSrc = c.slice(c.indexOf("let _nhContactFns=null;"),
    c.indexOf("function damageEnemy("));
  const calls = [];
  const win = {};
  for (const e of entries) {
    const n = name(e);
    win[n] = (...args) => { calls.push([n, args]); return 1.001; };
  }
  const missing = name(entries[0]);
  delete win[missing];
  const eObj = { type: "x" };
  const run = new Function("window", `${tableSrc}\n${runnerSrc}\nreturn _nhContactMulRun;`);
  const got = run(win)(0, 235, eObj);
  let want = 1;
  for (const e of entries) if (name(e) !== missing) want *= 1.001;
  assert.equal(got, want);
  assert.equal(calls.length, 234);
  let ci = 0;
  for (const e of entries) {
    if (name(e) === missing) continue;
    const [n, args] = calls[ci++];
    assert.equal(n, name(e));
    assert.deepEqual(args, e[0] === ">" ? [eObj] : [], n);
  }
  // segment products multiply to the whole (same order)
  const r = run(win);
  const seg = r(0, 149, eObj) * r(149, 232, eObj) * r(232, 235, eObj);
  assert.ok(Math.abs(seg - got) / got < 1e-12, `${seg} vs ${got}`); // float associativity only
});
