// NH-POLISH43 (2026-12-18): 146 PhaseLeftS + 342 gear/rune-prop + 281
// regionState + 216 codexStr uniform bodies -> 5 shared helpers; names/call
// sites/strings/evaluation order verbatim, bespoke variants untouched.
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
  assert.ok(b.includes("NH-POLISH43"));
  for (const h of ["_nhPhaseLeft", "_nhGearRuneMax", "_nhGearRuneMin", "_nhRegionState", "_nhCodexStr"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhPhaseLeft("), 146);
  assert.equal(count(b, "return _nhGearRuneMax("), 149);
  assert.equal(count(b, "return _nhGearRuneMin("), 193);
  assert.equal(count(c, "return _nhRegionState("), 281);
  assert.equal(count(c, "return _nhCodexStr("), 216);
});

test("uniform bodies gone, sentinels intact", () => {
  assert.equal(b.match(/function \w+\(\)\{ if\(!G\) return 0; const x=\(G\.time\|\|0\)%\w+\(\); const ph=\w+\(x\); const T=/g), null);
  assert.equal(b.match(/function \w+\(\)\{ let ([a-z])=\w+\.\w+\.\w+; if\(gearTier\("[^"]+"\)>0\) \1=Math\.(max|min)\(\1, \w+\.\w+\.gear[A-Z]/g), null);
  // bespoke one-level CONST variants stay verbatim
  assert.ok(b.includes('function earthRegenPctNow(){ let m=EARTHBOND.regenPct;'));
  assert.equal(c.match(/function \w+\(\)\{ const seen=\w+\.filter\(\w+\)\.length; const total=/g), null);
  assert.equal(c.match(/function \w+\(o\)\{ return \w+\(o\)\.replace\(\/\\\{jade\\\}\/g/g), null);
  assert.ok(b.includes('function liaoPhaseLeftS290(){return _nhPhaseLeft(()=>liaotideCycleS290(),x=>liaotidePhaseAt290(x),()=>liaotidePressS290(),()=>liaotideTeleS290(),()=>WAILAKI290.liaotide290);}'));
  assert.ok(b.includes('function liaoAgainstMul290(){return _nhGearRuneMax(()=>WAILAKI290.liaotide290,"againstMul","cailiao290","wailakiWard290");}'));
  assert.ok(b.includes('function liaoDriftSpd290(){return _nhGearRuneMin(()=>WAILAKI290.liaotide290,"driftSpd","cailiao290","liaotideWard290");}'));
  assert.ok(c.includes('function regionWailakiState290(){return _nhRegionState(WAILAKI290_CELLS,wailakiCellDone290);}'));
  assert.ok(c.includes('function wailakiStr290(o){return _nhCodexStr(wailakiPick290(o),()=>WAILAKI290.codex);}'));
});

test("helper semantics: order, short-circuit, wm optional", () => {
  const src = ["_nhPhaseLeft", "_nhGearRuneMax", "_nhGearRuneMin", "_nhRegionState", "_nhCodexStr"]
    .map(h => b.match(new RegExp("function " + h + "[^\\n]*"))[0]).join("\n");
  const make = (G, gearTier, hasRuneCond) =>
    new Function("G", "gearTier", "hasRuneCond", src + "\nreturn {_nhPhaseLeft,_nhGearRuneMax,_nhGearRuneMin,_nhRegionState,_nhCodexStr};")(G, gearTier, hasRuneCond);
  const boom = () => { throw new Error("boom"); };
  // phaseLeft: no G -> 0, thunks untouched
  assert.equal(make(null, boom, boom)._nhPhaseLeft(boom, boom, boom, boom, boom), 0);
  const h = make({ time: 6 }, () => 0, () => false);
  assert.equal(h._nhPhaseLeft(() => 8, x => "window", () => 3, () => 2, () => ({ windowS: 2 })), 1);
  assert.equal(make({ time: 1 }, boom, boom)._nhPhaseLeft(() => 8, () => "press", () => 3, boom, () => ({ windowS: 2 })), 2);
  assert.equal(make({ time: 7.5 }, boom, boom)._nhPhaseLeft(() => 8, () => "ebb", boom, boom, () => ({ windowS: 2 })), 0.5);
  // gear/rune: base, gear, rune in order; derived prop names
  const sub = { againstMul: 1, gearAgainstMul: 2, runeAgainstMul: 3, driftSpd: 30, gearDriftSpd: 20, runeDriftSpd: 10 };
  assert.equal(make(null, () => 0, () => false)._nhGearRuneMax(() => sub, "againstMul", "g", "r"), 1);
  assert.equal(make(null, () => 1, () => false)._nhGearRuneMax(() => sub, "againstMul", "g", "r"), 2);
  assert.equal(make(null, () => 1, () => true)._nhGearRuneMax(() => sub, "againstMul", "g", "r"), 3);
  assert.equal(make(null, () => 1, () => true)._nhGearRuneMin(() => sub, "driftSpd", "g", "r"), 10);
  // region + codex
  assert.deepEqual(h._nhRegionState(["a", "b"], x => x === "a"), { seen: 1, total: 2, done: false });
  assert.deepEqual(h._nhRegionState([], () => true), { seen: 0, total: 0, done: true });
  assert.equal(h._nhCodexStr("{jade}/{offering}/{wm}", () => ({ jade: "J", offering: "O" })), "J/O/{wm}");
  assert.equal(h._nhCodexStr("{jade}/{offering}/{wm}", () => ({ jade: "J", offering: "O" }), () => 1.5), "J/O/1.5");
});
