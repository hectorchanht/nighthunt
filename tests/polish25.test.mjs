// NH-POLISH25 (2026-12-17): strip redundant typeof guards for core functions
// (unconditional top-level definitions in nh-c) + fix dead playerDie path
// (183 sites, defined nowhere -> lethal Hurt hits never killed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const src = Object.fromEntries(["nh-a.js", "nh-b.js", "nh-c.js"].map((f) => [f, readFileSync(join(play, f), "utf8")]));
const all = Object.values(src).join("\n");
const CORE = ["dmgNum", "persistSave", "updateHUD", "die", "hasRuneCond", "gearTier", "hasOp", "killEnemy", "deathRecapRecord173"];

test("core guards gone, playerDie gone, definitions intact", () => {
  for (const t of CORE) {
    assert.equal(all.split(`typeof ${t}==="function"`).length - 1, 0, t);
    assert.equal(all.split(`function ${t}(`).length - 1, 1, `def ${t}`);
  }
  assert.ok(!all.includes("playerDie()") && !all.includes("typeof playerDie"));
  // per-wave optional guards kept (not core)
  assert.ok(all.includes('typeof wailakiGateOpen290') || all.includes("GateOpen"));
});

test("playerDie fix: 183 Hurt sites clamp hp + updateHUD + die", () => {
  const n = src["nh-b.js"].split("if(p.hp<=0){ p.hp=0; updateHUD(); die(); } return dmg; }").length - 1;
  const hurtWrappers = src["nh-b.js"].split("return _nhHurt(dmg,label,col);").length - 1; // NH-POLISH45: 22 Hurt bodies -> _nhHurt (clamp lives in helper)
  assert.ok(n + hurtWrappers >= 183, `sites ${n}+${hurtWrappers}`);
});

test("direct calls present at scale", () => {
  assert.ok(src["nh-b.js"].split("dmgNum(").length - 1 > 500); // NH-POLISH50: 138 Tick bodies -> _nhTickCore (137 dmgNum sites now in helper; 544 remain)
  assert.ok(src["nh-b.js"].split("hasRuneCond(").length - 1 > 400); // NH-POLISH37+43: cond-prop/RuneMul + 342 gear/rune-prop sites now via helpers
  assert.ok(src["nh-b.js"].split("gearTier(").length - 1 > 100); // NH-POLISH50: 138 Tick gearTier sites now in _nhTickCore helper (152 remain)
  assert.ok(src["nh-b.js"].split("hasOp(").length - 1 > 30); // NH-POLISH37+41: 187 BurstRadius + 337 op cond-prop sites now via _nhOpProp helper
  assert.ok(src["nh-b.js"].split("persistSave();").length - 1 > 100); // NH-POLISH50: 138 Tick persistSave sites now in _nhTickCore helper (152 remain)
});

test("stub equivalence: guarded vs direct, playerDie fix kills", () => {
  const log = [];
  const dmgNum = (...a) => log.push(["dmgNum", ...a]);
  const hasRuneCond = (c) => { log.push(["hasRuneCond", c]); return c === "ward"; };
  const gearTier = (id) => { log.push(["gearTier", id]); return 2; };
  const hasOp = (id) => { log.push(["hasOp", id]); return true; };
  const killEnemy = (e) => log.push(["killEnemy", e.id]);
  const deathRecapRecord173 = (...a) => log.push(["recap", ...a]);
  const updateHUD = () => log.push(["updateHUD"]);
  const die = () => log.push(["die"]);
  // old forms
  const oldLogStart = log.length;
  if (typeof dmgNum === "function") dmgNum(1, 2, "x");
  const a1 = (typeof hasRuneCond === "function" && hasRuneCond("ward")) ? 1 : 0;
  const a2 = ((typeof gearTier === "function") ? gearTier("g") : 0);
  const a3 = (typeof hasOp === "function" && (hasOp("o") || hasOp("p"))) ? 1 : 0;
  const e = { id: 7, dead: false };
  if (!e.dead && typeof killEnemy === "function") { try { killEnemy(e); } catch (_) {} }
  if (typeof deathRecapRecord173 === "function") { const bb = { type: "boss" }; deathRecapRecord173(bb, "wave", "lbl"); }
  const oldLog = log.slice(oldLogStart);
  // new forms
  const newLogStart = log.length;
  dmgNum(1, 2, "x");
  const b1 = (hasRuneCond("ward")) ? 1 : 0;
  const b2 = (gearTier("g"));
  const b3 = ((hasOp("o") || hasOp("p"))) ? 1 : 0;
  if (!e.dead) { try { killEnemy(e); } catch (_) {} }
  { const bb = { type: "boss" }; deathRecapRecord173(bb, "wave", "lbl"); }
  assert.deepEqual(log.slice(newLogStart), oldLog);
  assert.deepEqual([b1, b2, b3], [a1, a2, a3]);
  // playerDie fix semantics
  const p = { hp: -5 };
  if (p.hp <= 0) { p.hp = 0; updateHUD(); die(); }
  assert.equal(p.hp, 0);
  assert.deepEqual(log.slice(-2), [["updateHUD"], ["die"]]);
  const p2 = { hp: 10 };
  if (p2.hp <= 0) { p2.hp = 0; updateHUD(); die(); }
  assert.equal(p2.hp, 10);
});
