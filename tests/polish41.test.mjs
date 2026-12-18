// NH-POLISH41 (2026-12-18): 422 op cond-prop -> _nhOpProp (existing) +
// 517 gear cond-prop -> _nhGearProp; names/call sites/strings/evaluation
// order verbatim, bespoke variants untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const b = readFileSync(join(play, "nh-b.js"), "utf8");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const count = (s, sub) => s.split(sub).length - 1;

test("helper defined once in nh-b, marker present, call counts exact", () => {
  assert.ok(b.includes("NH-POLISH41"));
  assert.equal(count(b, "function _nhGearProp("), 1);
  assert.equal(count(c, "function _nhGearProp("), 0);
  assert.equal(count(b, "function _nhOpProp("), 1); // polish37, not redefined
  // 187 BurstRadius (polish37) + 337 op cond-prop (polish41)
  assert.equal(count(b, "return _nhOpProp("), 524);
  assert.equal(count(c, "return _nhOpProp("), 85);
  assert.equal(count(b, "return _nhGearProp("), 441);
  assert.equal(count(c, "return _nhGearProp("), 76);
});

test("uniform bodies gone, bespoke + sentinels intact", () => {
  const op = /function \w+\(\)\{ return \(hasOp\("[^"]*"\)\)\s*\?\s*[\w.]+\.\w+\s*:\s*[\w.]+\.\w+; ?\}/g;
  const gear = /function \w+\(\)\{ return \(gearTier\("[^"]*"\)>0\)\?\s*[\w.]+\.\w+\s*:\s*[\w.]+\.\w+; ?\}/g;
  assert.equal((b + c).match(op), null);
  assert.equal((b + c).match(gear), null);
  // bespoke variants keep their own bodies
  assert.ok(b.includes('function sandstormTeleS(){ return SANDSTORM.teleS + ((hasOp("guanfeng"))? SANDSTORM.opTeleS: 0);}'));
  assert.ok(b.includes("function igboThunderTeleS64()"));
  assert.ok(b.includes('gearTier("wayhome")>=2'));
  assert.ok(b.includes("function sunBuffCap67()"));
  assert.ok(b.includes("function shadowTeleS()"));
  // sentinels
  assert.ok(b.includes('function thunderWindowS(){return _nhOpProp("leishou",()=>THUNDER_MARK,"wardWindowS","windowS");}'));
  assert.ok(b.includes('function frostbiteCap(){return _nhGearProp("dongnuan",()=>FROSTBITE,"gearMaxStacks","maxStacks");}'));
  assert.ok(c.includes('function shardTeleS150(){return _nhOpProp("guantao150",()=>MIXTEC150.shard,"opTeleS","teleS");}'));
  assert.ok(c.includes('function shardDmg150(){return _nhGearProp("po-shard150",()=>MIXTEC150.shard,"gearDmg","dmg");}'));
});

test("helper semantics: cond first, thunk after, short-circuit, access order", () => {
  const log = [];
  let cond = false;
  const gearTier = w => { log.push("gear:" + w); return cond ? 2 : 0; };
  const helpers = b.match(/function _nhGearProp[^\n]*/)[0];
  const _nhGearProp = new Function("gearTier", helpers + "\nreturn _nhGearProp;")(gearTier);
  const obj = () => { log.push("thunk"); return { gearDmg: 11, dmg: 22 }; };
  assert.equal(_nhGearProp("po-x", obj, "gearDmg", "dmg"), 22);
  cond = true;
  assert.equal(_nhGearProp("po-x", obj, "gearDmg", "dmg"), 11);
  assert.deepEqual(log, ["gear:po-x", "thunk", "gear:po-x", "thunk"]);
  // cond throws -> thunk never called
  const boom = new Function("gearTier", helpers + "\nreturn _nhGearProp;")(() => { throw new Error("x"); });
  let thunked = false;
  assert.throws(() => boom("po-x", () => { thunked = true; return {}; }, "a", "b"));
  assert.equal(thunked, false);
});
