// NH-POLISH38 (2026-12-18): 146 press/tele/window + 87 three-branch PhaseAt
// uniform bodies -> 2 helpers (_nhPhaseAt4/_nhPhaseAt3); names/call sites/
// strings/evaluation order verbatim, bespoke variants untouched.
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
  assert.ok(b.includes("NH-POLISH38"));
  for (const h of ["_nhPhaseAt4", "_nhPhaseAt3"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhPhaseAt4(x,"), 146);
  assert.equal(count(c, "return _nhPhaseAt4(x,"), 0);
  assert.equal(count(b, "return _nhPhaseAt3(x,"), 83);
  assert.equal(count(c, "return _nhPhaseAt3(x,"), 4);
});

test("uniform bodies gone, bespoke + sentinels intact", () => {
  const tpl4 = /function \w+PhaseAt\d*\(x\)\{ if\(x<\w+\(\)\) return "press"; if\(x<\w+\(\)\+\w+\(\)\) return "tele";/g;
  const tpl3 = /function \w+PhaseAt\d*\(x\)\{ if\(x<(\w+\(\)|[A-Z][A-Z0-9_]*(?:\.\w+)+)\) return "[^"]+"; if\(x<\1\+\w+\(\)\) return/g;
  assert.equal((b + c).match(tpl4), null);
  // bespoke hurricane/sun keep the if-chain form (const+const, no warn fn)
  assert.ok(b.includes('function hurricanePhaseAt(x){ if(x<HURRICANE_CYCLE.calmS) return "calm"; if(x<HURRICANE_CYCLE.calmS+HURRICANE_CYCLE.gatherS) return "gather"; return "landfall"; }'));
  assert.ok(b.includes('function sunPhaseAt67(x){ if(x<SUN_CYCLE.dawnS) return "dawn";'));
  assert.equal(((b + c).match(tpl3) || []).length, 0);
  assert.ok(b.includes('function liaotidePhaseAt290(x){ return _nhPhaseAt4(x,()=>liaotidePressS290(),()=>liaotideTeleS290(),()=>WAILAKI290.liaotide290.windowS,"press","tele","window"); }'));
  assert.ok(b.includes('function flatpipetidePhaseAt200(x){ return _nhPhaseAt4(x,()=>flatpipetidePressS200(),()=>flatpipetideTeleS200(),()=>ARAPAHO200.flatpipetide200.windowS,"press","tele","window","ebb"); }'));
  assert.ok(b.includes('function webPhaseAt62(x){ return _nhPhaseAt3(x,()=>WEB_CYCLE.calmS,()=>webWarnS62(),"calm","warn","web"); }'));
  assert.ok(b.includes('function sundancetidePhaseAt199(x){ return _nhPhaseAt3(x,()=>sundancetideCalmS199(),()=>sundancetideTeleS199(),"calm","tele","window"); }'));
  assert.ok(c.includes('function windmillPhaseAt116(x){ return _nhPhaseAt3(x,()=>WINDMILL_CYCLE.calmS,()=>windmillWarnS116(),"calm","warn","wind"); }'));
  assert.ok(c.includes('function goldPhaseAt111(t){ const C=GOLD_BODY111;'));
});

test("helper semantics: call counts, order, short-circuit, s4 default", () => {
  const helpers = b.match(/function _nhPhaseAt4[\s\S]*?function _nhPhaseAt3[^\n]*\n/)[0];
  const { _nhPhaseAt4, _nhPhaseAt3 } = new Function(
    helpers + "\nreturn { _nhPhaseAt4, _nhPhaseAt3 };")();
  const mk = () => {
    const log = [];
    const a = () => { log.push("a"); return 3; };
    const bb = () => { log.push("b"); return 5; };
    const w = () => { log.push("w"); return 2; };
    return { log, a, bb, w };
  };
  let s = mk();
  assert.equal(_nhPhaseAt4(1, s.a, s.bb, s.w, "press", "tele", "window"), "press");
  assert.deepEqual(s.log, ["a"]); // b/w never touched
  s = mk();
  assert.equal(_nhPhaseAt4(5, s.a, s.bb, s.w, "press", "tele", "window"), "tele");
  assert.deepEqual(s.log, ["a", "a", "b"]);
  s = mk();
  assert.equal(_nhPhaseAt4(9, s.a, s.bb, s.w, "press", "tele", "window"), "window");
  assert.deepEqual(s.log, ["a", "a", "b", "a", "b", "w"]);
  s = mk();
  assert.equal(_nhPhaseAt4(99, s.a, s.bb, s.w, "press", "tele", "window"), "press"); // s4 defaults s1
  assert.equal(_nhPhaseAt4(99, s.a, s.bb, s.w, "press", "tele", "window", "ebb"), "ebb");
  assert.equal(_nhPhaseAt4(NaN, s.a, s.bb, s.w, "press", "tele", "window", "ebb"), "ebb");
  s = mk();
  assert.equal(_nhPhaseAt3(1, s.a, s.bb, "calm", "warn", "web"), "calm");
  assert.deepEqual(s.log, ["a"]);
  assert.equal(_nhPhaseAt3(5, s.a, s.bb, "calm", "warn", "web"), "warn");
  assert.equal(_nhPhaseAt3(99, s.a, s.bb, "calm", "warn", "web"), "web");
  assert.deepEqual(s.log, ["a", "a", "a", "b", "a", "a", "b"]);
  // boundary: x == threshold is NOT < threshold
  s = mk();
  assert.equal(_nhPhaseAt3(3, s.a, s.bb, "calm", "warn", "web"), "warn");
  assert.equal(_nhPhaseAt4(8, s.a, s.bb, s.w, "press", "tele", "window"), "window");
  assert.equal(_nhPhaseAt4(10, s.a, s.bb, s.w, "press", "tele", "window", "ebb"), "ebb");
});
