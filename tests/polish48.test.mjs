// NH-POLISH48 (2026-12-18): 148 bossMoveList + 146 twin BodyPill + 149 twin
// OnKill uniform bodies -> 3 shared helpers; names/call sites/strings/
// evaluation order verbatim, bespoke variants untouched.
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
  assert.ok(b.includes("NH-POLISH48"));
  for (const h of ["_nhBossMoveList", "_nhTwinBodyPill", "_nhTwinOnKill"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhBossMoveList("), 148);
  assert.equal(count(b, "return _nhTwinBodyPill("), 146);
  assert.equal(count(b, "return _nhTwinOnKill("), 149);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  assert.equal(count(b, "heavy:t().blastDmg>=heavy()"), 1); // helper only
  assert.equal(count(b, "if((e.type===left||e.type===right)&&other())"), 1); // helper only
  assert.equal(count(b, "SAVE.keeper[speaker]=\"trial\""), 1); // helper only
  assert.ok(b.includes('function bossMoveList290(){ return _nhBossMoveList(()=>WAILAKI290.liaotide290,()=>WAILAKI290.heavyDmg,"pressS","漻裂擊","漻潮","（漻潮符 "," 秒一輪、壓潮 "," 秒、潮窗 "," 秒，窗內地面敵沿潮向漂移（漻潮符 ","/秒）、玩家順潮 ×"," 逆潮 ×","，窗內擊殺懷拉基系掉懷拉基珠 +"); }'));
  // fog variant: rune segment passed verbatim, never derived
  assert.ok(b.includes('function bossMoveList315(){ return _nhBossMoveList(()=>KALAPUYA315.gumist315,()=>KALAPUYA315.heavyDmg,"pressS","潪裂擊","潪霧","（潪霧符 "'));
  assert.ok(b.includes('function wailakiBodyPill290(e){ return _nhTwinBodyPill(e,"wailaki290","devourliao290","leftliao290","rightliao290",()=>wailakiOther290(e),()=>WAILAKI290.twinwailakireso290,()=>WAILAKI290.liaotide290,()=>isWailaki290Type(e.type),()=>liaoPhase290(),()=>liaoLeanArrow290(),()=>liaoDriftSpd290(),"⚠重擊・漻裂擊 ","雙漻共鳴・迴響 ","⚠雙漻狂怒・攻速 ×","潮窗・沿潮向 ","/秒・擊殺掉懷拉基珠 +","漻潮預警・潮向 ","・潮窗將至"); }'));
  assert.ok(b.includes('function wailakiOnKill290(e){ return _nhTwinOnKill(e,"leftliao290","liaospeaker290","wailakiGateOpen290","wailakiPact","漻原裂境開門・試煉","#fff3e0","懷拉基珠 +",()=>wailakiGatePath290(),()=>isWailaki290Type(e.type),()=>liaoPhase290(),()=>WAILAKI290.liaotide290,()=>wailakiGateOpen290(),()=>wailakiState290(),()=>twinwailakiresoCap290(),()=>twinwailakiresoBurst290()); }'));
  // bespoke variants stay verbatim
  assert.ok(b.includes("function bossMoveList188(){"));
  assert.ok(b.includes("function pawBodyPill196(e){"));
  assert.ok(b.includes("function haitiOnKill63(e){"));
});

test("helper semantics: guards, branches, order, throw paths", () => {
  const src = ["_nhBossMoveList", "_nhTwinBodyPill", "_nhTwinOnKill"]
    .map(h => b.match(new RegExp("function " + h + "[^\\n]*"))[0]).join("\n");
  const log = [];
  let G = { wailaki290: { blast: { t: 1.234 } }, jade: 10 };
  let SAVE = {};
  const { _nhBossMoveList, _nhTwinBodyPill, _nhTwinOnKill } = new Function(
    "getG", "getSAVE", "dmgNum", "persistSave",
    "Object.defineProperty(globalThis,'G',{get:getG,configurable:true});" +
    "Object.defineProperty(globalThis,'SAVE',{get:getSAVE,configurable:true});" +
    src + "\nreturn {_nhBossMoveList,_nhTwinBodyPill,_nhTwinOnKill};")(
    () => G, () => SAVE,
    (...a) => log.push(["dmgNum", ...a]), () => log.push(["persistSave"]));
  // MoveList: exact shape/strings, fresh t() per access
  let tCalls = 0;
  const tide = { blastDmg: 30, gearBlastDmg: 20, blastTeleS: 1.2, gearBlastTeleS: 1.5,
    radius: 90, runeRadius: 110, gazeConeDeg: 40, petrifyS: 2, petrifySpdMul: 0.5,
    driftSpd: 30, gearDriftSpd: 20, teleS: 1, opTeleS: 1.4, cycleS: 12, pressS: 4,
    windowS: 5, runeDriftSpd: 40, withMul: 1.2, againstMul: 0.8, beadJade: 3 };
  const moves = _nhBossMoveList(() => { tCalls++; return tide; }, () => 25, "pressS",
    "漻裂擊", "漻潮", "（漻潮符 ", " 秒一輪、壓潮 ", " 秒、潮窗 ",
    " 秒，窗內地面敵沿潮向漂移（漻潮符 ", "/秒）、玩家順潮 ×", " 逆潮 ×",
    "，窗內擊殺懷拉基系掉懷拉基珠 +");
  assert.equal(moves[0].heavy, true); assert.equal(moves[1].heavy, false);
  assert.equal(moves[0].note, "裂擊錐半徑 90（漻潮符 110）・半角 40°，錐外安全，企錐內緩速 2 秒（移速 ×0.5）");
  assert.equal(moves[1].note, "每 12 秒一輪、壓潮 4 秒、潮窗 5 秒，窗內地面敵沿潮向漂移（漻潮符 40/秒）、玩家順潮 ×1.2 逆潮 ×0.8，窗內擊殺懷拉基系掉懷拉基珠 +3 玉");
  assert.ok(tCalls >= 20, "t() fresh per access");
  // BodyPill branches
  const boom = () => { throw new Error("boom"); };
  const pill = (e, other, isType, phase) => _nhTwinBodyPill(e, "wailaki290",
    "devourliao290", "leftliao290", "rightliao290", other,
    () => ({ echoPct: 0.25, twinDmgMul: 1.3, enrageAtkMul: 1.5 }),
    () => ({ beadJade: 3 }), isType, phase, () => "→", () => 30,
    "⚠重擊・漻裂擊 ", "雙漻共鳴・迴響 ", "⚠雙漻狂怒・攻速 ×", "潮窗・沿潮向 ",
    "/秒・擊殺掉懷拉基珠 +", "漻潮預警・潮向 ", "・潮窗將至");
  assert.equal(pill(null, boom, boom, boom), null);
  assert.equal(pill({ type: "devourliao290", dead: true }, boom, boom, boom), null);
  assert.equal(pill({ type: "devourliao290" }, boom, boom, boom), "⚠重擊・漻裂擊 1.2s・錐外安全");
  let otherCalls = 0;
  assert.equal(pill({ type: "leftliao290" }, () => { otherCalls++; return true; }, boom, boom),
    "雙漻共鳴・迴響 25%・傷 +30%");
  assert.equal(otherCalls, 1);
  assert.equal(pill({ type: "rightliao290" }, () => { otherCalls++; return false; }, boom, boom),
    "⚠雙漻狂怒・攻速 ×1.5");
  assert.equal(otherCalls, 3); // re-called in enrage branch
  assert.equal(pill({ type: "zzz" }, boom, () => true, () => "window"),
    "潮窗・沿潮向 → 漂移 30/秒・擊殺掉懷拉基珠 +3 玉");
  assert.equal(pill({ type: "zzz" }, boom, () => true, () => "tele"),
    "漻潮預警・潮向 →・潮窗將至");
  assert.equal(pill({ type: "zzz" }, boom, () => false, boom), null);
  // OnKill: trial gate + bead + layers/burst
  const state = { layers: 99, bursting: 0 };
  const n = _nhTwinOnKill({ type: "leftliao290", elite: true, x: 1, y: 2 },
    "leftliao290", "liaospeaker290", "wailakiGateOpen290", "wailakiPact",
    "漻原裂境開門・試煉", "#fff3e0", "懷拉基珠 +",
    () => false, () => true, () => "window", () => ({ beadJade: 3 }),
    () => true, () => state, () => 100, () => log.push(["burst"]));
  assert.equal(n, 3);
  assert.equal(SAVE.keeper.liaospeaker290, "trial");
  assert.equal(SAVE.wailakiGateOpen290, 1); assert.equal(SAVE.wailakiPact, "trial");
  assert.equal(G.jade, 13); assert.equal(state.layers, 0);
  assert.ok(log.some(x => x[0] === "persistSave") && log.some(x => x[0] === "burst"));
  // guards short-circuit
  assert.equal(_nhTwinOnKill(null, "l", "s", "g", "p", "o", "#c", "b",
    boom, boom, boom, boom, boom, boom, boom, boom), 0);
  SAVE = null;
  assert.equal(_nhTwinOnKill({ type: "leftliao290", elite: true, x: 1, y: 2 },
    "leftliao290", "s", "g", "p", "o", "#c", "b",
    boom, () => false, boom, boom, () => false, boom, boom, boom), 0);
});
