// NH-POLISH42 (2026-12-18): 157 stone + 149 twin + 148 lean SpdMul/DmgMul
// uniform bodies -> _nhStoneSpd/_nhTwinDmg/_nhLeanSpd; names/call sites/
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
  assert.ok(b.includes("NH-POLISH42"));
  for (const h of ["_nhStoneSpd", "_nhTwinDmg", "_nhLeanSpd"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhStoneSpd("), 157);
  assert.equal(count(b, "return _nhTwinDmg("), 149);
  assert.equal(count(b, "return _nhLeanSpd("), 148);
  assert.equal(count(c, "return _nhStoneSpd("), 0);
  assert.equal(count(c, "return _nhTwinDmg("), 0);
  assert.equal(count(c, "return _nhLeanSpd("), 0);
});

test("uniform bodies gone, bespoke + sentinels intact", () => {
  assert.equal(b.match(/function \w+\(\)\{ const c=\(G\)\?G\.\w+:null; return \(c&&c\.stoneT>0\)\?/g), null);
  assert.equal(b.match(/function \w+\(e\)\{ if\(!e\|\|\(e\.type!=="[^"]+"&&e\.type!=="[^"]+"\)\) return 1; return \w+\(e\)\? [\w.]+\.twinDmgMul : 1; \}/g), null);
  assert.equal(b.match(/function \w+\(v\)\{ if\(!v\|\|\(!v\.x&&!v\.y\)\|\|\w+\(\)!=="window"\) return 1; const a=/g), null);
  // bespoke variants keep their own bodies
  assert.ok(b.includes("function frostbiteSpdMul(){ if(frostbiteFrozen()) return 0; return 1 - frostbiteSlowPct()*frostbiteStacks(); }"));
  assert.ok(b.includes("function stormDmgMul(src){ if(!src || !isBasqueType(src.type)) return 1; return stormAtkMulNow(); }"));
  // sentinels
  assert.ok(b.includes('function wailakiStoneSpdMul290(){return _nhStoneSpd("wailaki290",()=>WAILAKI290.liaotide290);}'));
  assert.ok(b.includes('function wailakiDmgMul290(e){return _nhTwinDmg(e,"leftliao290","rightliao290",()=>wailakiOther290(e),()=>WAILAKI290.twinwailakireso290);}'));
  assert.ok(b.includes("function liaoSpdMul290(v){return _nhLeanSpd(v,()=>liaoPhase290(),()=>liaoLeanAng290(),()=>liaoAgainstMul290(),()=>WAILAKI290.liaotide290);}"));
});

test("helper semantics: gates first, thunks after, short-circuit", () => {
  const src = b.match(/function _nhStoneSpd[^\n]*/)[0] + "\n"
    + b.match(/function _nhTwinDmg[^\n]*/)[0] + "\n"
    + b.match(/function _nhLeanSpd[^\n]*/)[0];
  const make = G => new Function("G", src + "\nreturn {_nhStoneSpd,_nhTwinDmg,_nhLeanSpd};")(G);
  let thunked = false;
  const boom = () => { thunked = true; throw new Error("thunk"); };
  // stone: no G / no state / stoneT<=0 -> 1, thunk untouched
  assert.equal(make(null)._nhStoneSpd("k", boom), 1);
  assert.equal(make({})._nhStoneSpd("k", boom), 1);
  assert.equal(make({ k: { stoneT: 0 } })._nhStoneSpd("k", boom), 1);
  assert.equal(thunked, false);
  assert.equal(make({ k: { stoneT: 2 } })._nhStoneSpd("k", () => ({ petrifySpdMul: 0.5 })), 0.5);
  // twin: type gate before other/thunk
  const h = make(null);
  assert.equal(h._nhTwinDmg(null, "a", "b", boom, boom), 1);
  assert.equal(h._nhTwinDmg({ type: "z" }, "a", "b", boom, boom), 1);
  assert.equal(h._nhTwinDmg({ type: "a" }, "a", "b", () => false, boom), 1);
  assert.equal(thunked, false);
  assert.equal(h._nhTwinDmg({ type: "b" }, "a", "b", () => true, () => ({ twinDmgMul: 1.7 })), 1.7);
  // lean: v/phase gates, dot>=0 withMul, dot<0 against
  assert.equal(h._nhLeanSpd(null, boom, boom, boom, boom), 1);
  assert.equal(h._nhLeanSpd({ x: 0, y: 0 }, boom, boom, boom, boom), 1);
  assert.equal(h._nhLeanSpd({ x: 1, y: 0 }, () => "closed", boom, boom, boom), 1);
  assert.equal(thunked, false);
  assert.equal(h._nhLeanSpd({ x: 1, y: 0 }, () => "window", () => 0, boom, () => ({ withMul: 1.3 })), 1.3);
  assert.equal(h._nhLeanSpd({ x: 1, y: 0 }, () => "window", () => Math.PI, () => 0.8, boom), 0.8);
  assert.equal(thunked, false);
});
