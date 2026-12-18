// NH-POLISH46 (2026-12-18): 146 twin + 145 tide RuleLine uniform bodies ->
// 2 shared helpers; names/call sites/strings/evaluation order verbatim,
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
  assert.ok(b.includes("NH-POLISH46"));
  for (const h of ["_nhTwinRuleLine", "_nhTideRuleLine"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhTwinRuleLine("), 146);
  assert.equal(count(b, "return _nhTideRuleLine("), 145);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  assert.equal(b.match(/function twin\w+RuleLine\d+\(\)\{ const V=/g), null);
  assert.equal(count(b, ".replace(/" + String.fromCharCode(92) + "{echo" + String.fromCharCode(92) + "}/g,String(Math.round(V.echoPct"), 4); // helper + 3 bespoke reso
  assert.equal(count(b, ".replace(/" + String.fromCharCode(92) + "{cycle" + String.fromCharCode(92) + "}/g,String(T.cycleS))"), 47); // helper + bespoke tide variants
  assert.ok(b.includes('function twinwailakiresoRuleLine290(){return _nhTwinRuleLine(()=>WAILAKI290,()=>WAILAKI290_STR,()=>wailakiPick290,"twinwailakireso290","liaotide290","twinwailakireso");}'));
  assert.ok(b.includes('function liaotideRuleLine290(){return _nhTideRuleLine(()=>WAILAKI290,()=>WAILAKI290_STR,()=>wailakiPick290,"liaotide290","liaotide");}'));
  // bespoke variants stay verbatim (pressure/dps tide + gold rule lines)
  assert.ok(b.includes("function pawneetideRuleLine196(){ const T=PAWNEE196.pawneetide196;"));
  assert.ok(b.includes("function kushGoldRuleLine65(){"));
});

test("helper semantics: placeholders, order, throw order", () => {
  const src = ["_nhTwinRuleLine", "_nhTideRuleLine"]
    .map(h => b.match(new RegExp("function " + h + "[^\\n]*"))[0]).join("\n");
  const { _nhTwinRuleLine, _nhTideRuleLine } =
    new Function(src + "\nreturn {_nhTwinRuleLine,_nhTideRuleLine};")();
  const V = { echoPct:.123, twinDmgMul:1.456, enrageAtkMul:1.3, maxLayers:5, perDmg:.07, perSpd:.03,
    burstDmg:40, burstRadius:90, opBurstRadius:110, hitLoss:12, runeHitLoss:8 };
  const T = { blastDmg:25, blastTeleS:1.2, gearBlastTeleS:.9, runeRadius:120, radius:100,
    gazeConeDeg:60, petrifyS:2, cycleS:14, pressS:3, teleS:1.5, opTeleS:1, windowS:4, beadJade:2,
    driftSpd:36, gearDriftSpd:44, runeDriftSpd:52, withMul:1.2, againstMul:.85,
    gearAgainstMul:.8, runeAgainstMul:.75 };
  const C = { vk:V, tk:T, rite:{channelS:2.5}, weaponMarkMul:1.8 };
  const log = [];
  const out = _nhTwinRuleLine(
    () => { log.push("c"); return C; },
    () => { log.push("str"); return { sk:"{echo} {echo} {tdmg} {burst} {burst} {rite} {rite}" }; },
    () => { log.push("pick"); return o => o; }, "vk", "tk", "sk");
  assert.equal(out, "12 12 46 40 {burst} 2.5 2.5"); // /g placeholders repeat, "{burst}" once
  assert.deepEqual(log, ["c", "c", "pick", "str", "c"]); // V,T then pick, str, rite re-access
  const log2 = [];
  const out2 = _nhTideRuleLine(
    () => { log2.push("c"); return C; },
    () => { log2.push("str"); return { sk:"{cycle} {cycle} {press} {press} {withpct} {wm} {wm}" }; },
    () => { log2.push("pick"); return o => o; }, "tk", "sk");
  assert.equal(out2, "14 14 3 {press} 20 1.8 {wm}");
  assert.deepEqual(log2, ["c", "pick", "str", "c"]);
  // CONST throws before pick/str are touched (original V/T-first order)
  const boom = () => { throw new Error("boom"); };
  assert.throws(() => _nhTwinRuleLine(boom, boom, boom, "vk", "tk", "sk"), /boom/);
  assert.throws(() => _nhTideRuleLine(() => null, boom, boom, "tk", "sk"), TypeError);
});
