// NH-POLISH37 (2026-12-17): 225 Radius + 188 HitLoss + 187 BurstRadius
// cond-prop + 208 RuneMul uniform bodies -> 3 helpers
// (_nhRuneProp/_nhOpProp/_nhRuneMul); names/call sites/strings/evaluation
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

test("helpers defined once in nh-b, marker present, call counts exact", () => {
  assert.ok(b.includes("NH-POLISH37"));
  for (const h of ["_nhRuneProp", "_nhOpProp", "_nhRuneMul"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhRuneProp("), 389); // 201 Radius + 188 HitLoss
  assert.equal(count(c, "return _nhRuneProp("), 24); // Radius nh-c
  assert.equal(count(b, "return _nhOpProp("), 524); // 187 BurstRadius + 337 op cond-prop (NH-POLISH41)
  assert.equal(count(b, "return _nhRuneMul(e,"), 195);
  assert.equal(count(c, "return _nhRuneMul(e,"), 13);
});

test("uniform bodies gone, sentinels intact", () => {
  const tpl = /function \w+(Radius|HitLoss|BurstRadius)\d*\(\)\{ return \(has(RuneCond|Op)\("[^"]+"\)\)\? [A-Z][A-Z0-9_]*\.\w+\.(runeRadius|radius|runeHitLoss|hitLoss|opBurstRadius|burstRadius) :/g;
  assert.equal((b + c).match(tpl), null);
  assert.equal(count(b + c, ".sigilMul : 1; }"), 22); // 21 bespoke spacing variants + helper
  assert.ok(b.includes('function liaoRadius290(){ return _nhRuneProp("liaotideWard290",()=>WAILAKI290.liaotide290,"runeRadius","radius"); }'));
  assert.ok(b.includes('function twinwailakiresoHitLoss290(){ return _nhRuneProp("wailakiWard290",()=>WAILAKI290.twinwailakireso290,"runeHitLoss","hitLoss"); }'));
  assert.ok(b.includes('function twinwailakiresoBurstRadius290(){ return _nhOpProp("bianliao290",()=>WAILAKI290.twinwailakireso290,"opBurstRadius","burstRadius"); }'));
  assert.ok(b.includes('function wailakiRuneMul290(e){ return _nhRuneMul(e,isWailaki290Type,"wailakiWard290",()=>WAILAKI290); }'));
  assert.ok(c.includes('function goldringRadius150(){ return _nhRuneProp("goldringWard150",()=>MIXTEC150.goldring,"runeRadius","radius"); }'));
});

test("helper semantics: cond first, thunk after, short-circuit, access order", () => {
  const log = [];
  let cond = false;
  const hasRuneCond = w => { log.push("rune:" + w); return cond; };
  const hasOp = w => { log.push("op:" + w); return cond; };
  const helpers = b.match(/function _nhRuneProp[\s\S]*?function _nhRuneMul[^\n]*\n/)[0];
  const { _nhRuneProp, _nhOpProp, _nhRuneMul } = new Function("hasRuneCond", "hasOp",
    helpers + "\nreturn { _nhRuneProp, _nhOpProp, _nhRuneMul };")(hasRuneCond, hasOp);
  globalThis._nhRuneProp = _nhRuneProp; globalThis._nhOpProp = _nhOpProp; globalThis._nhRuneMul = _nhRuneMul;
  Object.defineProperty(globalThis, "__cond", { get: () => cond, set: v => { cond = v; }, configurable: true });
  const obj = () => { log.push("thunk"); return { runeRadius: 11, radius: 22, sigilMul: 3.5 }; };
  globalThis.__cond = true;
  assert.equal(globalThis._nhRuneProp("w1", obj, "runeRadius", "radius"), 11);
  assert.deepEqual(log.splice(0), ["rune:w1", "thunk"]);
  globalThis.__cond = false;
  assert.equal(globalThis._nhRuneProp("w1", obj, "runeRadius", "radius"), 22);
  assert.equal(globalThis._nhOpProp("o1", obj, "runeRadius", "radius"), 22);
  assert.deepEqual(log.splice(0), ["rune:w1", "thunk", "op:o1", "thunk"]);
  // RuneMul: null e / type miss -> 1, hasRuneCond never called
  assert.equal(globalThis._nhRuneMul(null, () => true, "w2", obj), 1);
  assert.equal(globalThis._nhRuneMul({ type: "x" }, () => false, "w2", obj), 1);
  assert.deepEqual(log.splice(0), []);
  globalThis.__cond = true;
  assert.equal(globalThis._nhRuneMul({ type: "x" }, () => true, "w2", obj), 3.5);
  globalThis.__cond = false;
  assert.equal(globalThis._nhRuneMul({ type: "x" }, () => true, "w2", obj), 1);
  assert.deepEqual(log.splice(0), ["rune:w2", "thunk", "rune:w2"]); // thunk only when cond true
});
