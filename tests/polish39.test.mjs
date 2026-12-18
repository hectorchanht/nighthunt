// NH-POLISH39 (2026-12-18): 375 markMul guard+return uniform bodies -> 1 helper
// (_nhWeaponMark); names/call sites/strings/evaluation order verbatim,
// bespoke variants untouched.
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
  assert.ok(b.includes("NH-POLISH39"));
  assert.equal(count(b, "function _nhWeaponMark("), 1);
  assert.equal(count(c, "function _nhWeaponMark("), 0);
  assert.equal(count(b, "return _nhWeaponMark(srcKey,"), 296);
  assert.equal(count(c, "return _nhWeaponMark(srcKey,"), 79);
});

test("uniform bodies gone, bespoke + sentinels intact", () => {
  const tpl = /function \w*[Mm]arkMul\w*\(srcKey(?:, ?e)?\)\{ ?if\(!srcKey ?\|\| ?!WEAPONS\[srcKey\] ?\|\| ?!WEAPONS\[srcKey\]\.\w+\) return 1; return [^;{}]+; ?\}/g;
  assert.equal((b + c).match(tpl), null);
  // bespoke variants keep their own bodies
  assert.ok(b.includes("function terraceMarkMul(srcKey, e){ if(!srcKey"));
  assert.ok(b.includes("function mistmarkMarkMul(e, key){"));
  assert.ok(b.includes("function flameMarkMul(src){"));
  assert.ok(b.includes("function huntMarkMulNow(){"));
  assert.ok(c.includes("function packMarkMul129(e){"));
  // sentinels: compact, spaced, srcKey-only direct, nh-c
  assert.ok(b.includes('function wailakimarkMul290(srcKey,e){return _nhWeaponMark(srcKey,"wailakimark290",()=>(e&&isWailaki290Type(e.type))? WAILAKI290.weaponMarkMul : 1);}'));
  assert.ok(b.includes('function eshuMarkMul(srcKey){return _nhWeaponMark(srcKey,"eshu",()=>(G && G.bargain) ? 1.25 : 1);}'));
  assert.ok(b.includes('function twinMarkMul(srcKey){return _nhWeaponMark(srcKey,"twin",()=>TWIN.mark);}'));
  assert.ok(c.includes('function mixtecmarkMul150(srcKey,e){return _nhWeaponMark(srcKey,"mixtecmark150",()=>(e&&isMixtec150Type(e.type))? MIXTEC150.weaponMarkMul : 1);}'));
});

test("helper semantics: guard short-circuit, EXPR only after guard, WEAPONS read twice", () => {
  const helper = b.match(/function _nhWeaponMark[^\n]*\n/)[0];
  const run = (WEAPONS, srcKey, prop, fn) =>
    new Function("WEAPONS", helper + "\nreturn _nhWeaponMark;")(WEAPONS)(srcKey, prop, fn);
  let calls = 0;
  const fn = () => { calls++; return 1.3; };
  // missing srcKey: EXPR never evaluated, WEAPONS never touched
  let reads = 0;
  const counting = new Proxy({}, { get(t, p) { reads++; return t[p]; } });
  assert.equal(run(counting, null, "eshu", fn), 1);
  assert.equal(run(counting, "", "eshu", fn), 1);
  assert.equal(reads, 0);
  assert.equal(calls, 0);
  // missing weapon / missing prop / falsy prop
  assert.equal(run({}, "w1", "eshu", fn), 1);
  assert.equal(run({ w1: null }, "w1", "eshu", fn), 1);
  assert.equal(run({ w1: {} }, "w1", "eshu", fn), 1);
  assert.equal(run({ w1: { eshu: 0 } }, "w1", "eshu", fn), 1);
  assert.equal(calls, 0);
  // guard passes: EXPR evaluated exactly once, value returned verbatim
  assert.equal(run({ w1: { eshu: true } }, "w1", "eshu", fn), 1.3);
  assert.equal(calls, 1);
  // WEAPONS[srcKey] evaluated twice on the pass path (as original guard)
  reads = 0;
  const pass = new Proxy({ w1: { eshu: true } }, { get(t, p) { reads++; return t[p]; } });
  assert.equal(run(pass, "w1", "eshu", fn), 1.3);
  assert.equal(reads, 2);
});
