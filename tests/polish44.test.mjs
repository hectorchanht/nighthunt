// NH-POLISH44 (2026-12-18): 157 BlastInside + 181 twin OnPlayerHit + 149
// twin AtkMul + 86 gate-Phase + 180 PressS + 148 LeanArrow uniform bodies
// -> 6 shared helpers; names/call sites/strings/evaluation order verbatim,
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

test("helpers defined once in nh-b, marker present, call counts exact", () => {
  assert.ok(b.includes("NH-POLISH44"));
  for (const h of ["_nhBlastInside", "_nhTwinHit", "_nhTwinAtk", "_nhGatePhase", "_nhPressS", "_nhLeanArrow"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhBlastInside("), 157);
  assert.equal(count(b, "return _nhTwinHit("), 181);
  assert.equal(count(b, "return _nhTwinAtk("), 149);
  assert.equal(count(b, "return _nhGatePhase("), 83);
  assert.equal(count(c, "return _nhGatePhase("), 3);
  assert.equal(count(b, "return _nhPressS("), 180);
  assert.equal(count(b, "return _nhLeanArrow("), 148);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  assert.equal(b.match(/function \w+\(st,p\)\{ if\(!st\|\|!p\) return false; const dx=/g), null);
  assert.equal(b.match(/function \w+\(e, dmg\)\{ const c=\(G\)\?G\.\w+:null; if\(!c\|\|!\(c\.layers>0\)\) return 0; if\(!\(dmg>0\)\)/g), null);
  assert.equal(b.match(/return \w+\(e\)\? 1 : \w+\.\w+\.enrageAtkMul; \}/g), null);
  assert.equal((b + c).match(/function \w+\(\)\{ if\(!G\|\|!\w+\(\)\) return "calm"; return \w+\(\(G\.time\|\|0\)%\w+\(\)\); \}/g), null);
  assert.equal(b.match(/function \w+\(\)\{ return \w+\.\w+\.cycleS - \w+\(\) - \w+\.\w+\.windowS; \}/g), null);
  assert.equal(b.match(/\[Math\.round\(\w+\(\)\/\(Math\.PI\/4\)\)%8\]/g)?.length, 1); // helper only
  // bespoke variants stay verbatim
  assert.ok(b.includes("function totemtideBlastInside188("));
  assert.ok(b.includes("function venomOnPlayerHit(src, dmg)"));
  assert.ok(b.includes('function bendisOnPlayerHit164(e, dmg){ const c=(G)?G.thracian164:null;'));
  assert.ok(b.includes("function stormPhase()"));
  // sentinels
  assert.ok(b.includes("function liaoBlastInside290(st,p){return _nhBlastInside(st,p,()=>liaoRadius290(),()=>WAILAKI290.liaotide290);}"));
  assert.ok(b.includes('function twinwailakiresoOnPlayerHit290(e,dmg){return _nhTwinHit("wailaki290",()=>twinwailakiresoHitLoss290(),dmg);}'));
  assert.ok(b.includes('function wailakiAtkMul290(e){return _nhTwinAtk(e,"leftliao290","rightliao290",x=>wailakiOther290(x),()=>WAILAKI290.twinwailakireso290);}'));
  assert.ok(b.includes("function akanWebPhase(){return _nhGatePhase(()=>akanGateOpen(),x=>webPhaseAt62(x),()=>webCycleS62());}"));
  assert.ok(b.includes("function liaotidePressS290(){return _nhPressS(()=>WAILAKI290.liaotide290,()=>liaotideTeleS290());}"));
  assert.ok(b.includes("function liaoLeanArrow290(){return _nhLeanArrow(()=>liaoLeanAng290());}"));
});

test("helper semantics: order, short-circuit, boundaries", () => {
  const src = ["_nhBlastInside", "_nhTwinHit", "_nhTwinAtk", "_nhGatePhase", "_nhPressS", "_nhLeanArrow"]
    .map(h => b.match(new RegExp("function " + h + "[^\\n]*"))[0]).join("\n");
  const make = G => new Function("G", src + "\nreturn {_nhBlastInside,_nhTwinHit,_nhTwinAtk,_nhGatePhase,_nhPressS,_nhLeanArrow};")(G);
  const boom = () => { throw new Error("boom"); };
  const h = make(null);
  // blast: null st/p -> false, thunks untouched; cone boundary inclusive
  assert.equal(h._nhBlastInside(null, { x: 1, y: 1 }, boom, boom), false);
  assert.equal(h._nhBlastInside({ x: 0, y: 0, ang: 0 }, { x: 10, y: 0 }, () => 100, () => ({ gazeConeDeg: 0 })), true);
  assert.equal(h._nhBlastInside({ x: 0, y: 0, ang: 0 }, { x: 0, y: 10 }, () => 100, () => ({ gazeConeDeg: 60 })), false);
  assert.equal(h._nhBlastInside({ x: 0, y: 0, ang: 0 }, { x: 0.5, y: 0 }, () => 100, boom), false);
  // twinHit: no G / no layers / dmg<=0 short-circuit; decrement clamps
  assert.equal(h._nhTwinHit("k", boom, 5), 0);
  const G = { k: { layers: 3 } };
  assert.equal(make(G)._nhTwinHit("k", boom, 0), 3);
  assert.equal(make(G)._nhTwinHit("k", () => 5, 1), 0);
  assert.equal(G.k.layers, 0);
  // twinAtk: type gate before other(); other true -> 1
  assert.equal(h._nhTwinAtk(null, "a", "b", boom, boom), 1);
  assert.equal(h._nhTwinAtk({ type: "a" }, "a", "b", () => true, boom), 1);
  assert.equal(h._nhTwinAtk({ type: "b" }, "a", "b", () => false, () => ({ enrageAtkMul: 1.7 })), 1.7);
  // gatePhase: no G -> calm, gate untouched; else phaseAt((time||0)%cycle)
  assert.equal(h._nhGatePhase(boom, boom, boom), "calm");
  assert.equal(make({ time: 13 })._nhGatePhase(() => true, x => "ph" + x, () => 8), "ph5");
  assert.equal(make({ time: 13 })._nhGatePhase(() => false, boom, boom), "calm");
  // press + lean
  assert.equal(h._nhPressS(() => ({ cycleS: 10, windowS: 3 }), () => 2), 5);
  assert.equal(h._nhLeanArrow(() => 0), "→");
  assert.equal(h._nhLeanArrow(() => Math.PI / 2), "↓");
  assert.equal(h._nhLeanArrow(() => 7 * Math.PI / 4), "↗");
  assert.equal(h._nhLeanArrow(() => -Math.PI / 4), undefined); // verbatim original behaviour
});
