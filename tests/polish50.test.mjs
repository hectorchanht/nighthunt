// NH-POLISH50 (2026-12-18): 138 Tick uniform bodies -> _nhTickCore;
// names/call sites/strings/evaluation order verbatim, bespoke Tick variants untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const b = readFileSync(join(play, "nh-b.js"), "utf8");
const count = (s, sub) => s.split(sub).length - 1;

test("helper defined once, marker present, call count exact", () => {
  assert.ok(b.includes("NH-POLISH50"));
  assert.equal(count(b, "function _nhTickCore("), 1);
  assert.equal(count(b, "return _nhTickCore(dt,"), 138);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  assert.equal(count(b, "gearTier(gearKey)>0"), 1); // helper only
  assert.ok(b.includes('function wailaki290Tick(dt){ return _nhTickCore(dt,()=>wailakiState290(),()=>wailakiGateOpen290(),()=>liaoPhase290(),()=>liaoLeanAng290(),()=>liaoDriftSpd290(),e=>wailakiAtkMul290(e),"devourliao290","devourliao290Cd",()=>liaoBlastTeleS290(),()=>WAILAKI290,"liaotide290","twinwailakireso290",(st,p)=>liaoBlastResolve290(st,p),"cailiao290","uniq_wailaki","wailakiRiteDone290"'));
  // fog-word variant keeps its 霧 tide word
  assert.ok(b.includes('function kalapuya315Tick(dt){ return _nhTickCore(dt,()=>kalapuyaState315()'));
  assert.ok(b.includes('"潪霧預警 ","霧",()=>gumistTeleS315()'));
  // bespoke Tick variants stay verbatim
  assert.ok(b.includes("function songhai71Tick(dt){ try{"));
  assert.ok(b.includes("function zapotec70Tick(dt){ try{"));
});

test("helper semantics: drift/blast/rite/HUD, order, throws swallowed", () => {
  const src = b.match(/function _nhTickCore\([\s\S]*?\n\}catch\(err\)\{\} \}/)[0];
  const log = [];
  let G = null, SAVE = {};
  const els = {};
  const { _nhTickCore } = new Function(
    "getG", "getSAVE", "MONSTER_CORE", "document", "gearTier", "persistSave", "dmgNum",
    "Object.defineProperty(globalThis,'G',{get:getG,configurable:true});" +
    "Object.defineProperty(globalThis,'SAVE',{get:getSAVE,configurable:true});" +
    src + "\nreturn {_nhTickCore};")(
    () => G, () => SAVE,
    { devourx: { gait: { kind: "stride" } }, leftx: { gait: { kind: "stride" } }, rightx: { gait: { kind: "stride" } } },
    { getElementById: id => (els[id] ??= { style: {}, textContent: "" }) },
    k => { log.push("gear:" + k); return 1; },
    () => log.push("persist"),
    (...a) => log.push("dmg:" + a[2]));
  const c = { stoneT: 1, blast: null, riteDone: 0, riteChannel: 1.95 };
  const devour = { type: "devourx", hp: 50, x: 10, y: 20, shootT: 1, hitCd: 1, devourxCd: 0 };
  G = { mode: "play", player: { x: 30, y: 40, hp: 80 }, weapons: [{ key: "uniq_x" }],
        enemies: [devour, { type: "leftx", hp: 50, x: 0, y: 0, shootT: 0, hitCd: 0 }, { type: "rightx", hp: 50, x: 0, y: 0, shootT: 0, hitCd: 0 }] };
  const K = { tidex: { cooldownS: 5, withMul: 1.2, beadJade: 7, blastDmg: 33 },
              twinx: { echoPct: .25, twinDmgMul: 1.4, enrageAtkMul: 1.6, perDmg: .02, perSpd: .03 },
              rite: { channelS: 2, stunS: 3 } };
  let layersCalls = 0;
  const run = (open, ph) => _nhTickCore(0.1,
    () => { log.push("state"); return c; }, () => { log.push("gate"); return open; },
    () => { log.push("phase"); return ph; }, () => 0, () => 10,
    e => e.type === "devourx" ? 1.3 : 1, "devourx", "devourxCd", () => 1.5,
    () => K, "tidex", "twinx", (st, p) => log.push("resolve"),
    "caix", "uniq_x", "xRiteDone", "式・獻珠靜候 ", "tideWrap", "tideChip",
    () => 3.25, () => "↗", () => 0.8, "%・擊殺系掉珠 +", "漻潮預警 ", "潮",
    () => 4, "漻潮壓潮 ", "twinWrap", "twinChip", "⚠重擊・漻裂擊 ",
    "leftx", "rightx", "雙漻共鳴・迴響 ", "⚠雙漻狂怒・攻速 ×",
    () => { layersCalls++; return 2; }, () => 5);
  run(true, "window");
  assert.equal(c.stoneT, 0.9);
  assert.ok(c.blast && Math.abs(c.blast.t - 1.4) < 1e-9);           // devour telegraph armed
  assert.equal(devour.devourxCd, 5);                  // cooldown from K
  assert.equal(c.riteDone, 1); assert.equal(SAVE.xRiteDone, 1);
  assert.ok(log.includes("persist"));
  assert.ok(log.some(l => l.startsWith("dmg:式・獻珠靜候 2s 滿・巢主停滯 3s")));
  assert.ok(els.tideChip.textContent.startsWith("潮窗 3.3s — 沿潮向 ↗ 漂移 10/秒・順潮 +20% 逆潮 −20%"));
  assert.ok(els.twinChip.textContent.includes("雙漻共鳴・迴響 25%・傷 +40%"));
  assert.ok(els.twinChip.textContent.includes("共鳴層 2/5・傷 +4%・移速 +6%"));
  assert.equal(layersCalls, 4);                       // condition + 3 in string, verbatim
  // blast resolve on expiry
  c.blast.t = 0.05; run(true, "calm");
  assert.equal(c.blast, null); assert.ok(log.includes("resolve"));
  assert.ok(els.tideChip.textContent.startsWith("漻潮壓潮 "));
  // gate closed: tide pill hidden; throwing state swallowed by try/catch
  run(false, "window");
  assert.equal(els.tideWrap.style.display, "none");
  assert.doesNotThrow(() => _nhTickCore(0.1, () => { throw new Error("boom"); },
    () => true, () => "calm", () => 0, () => 0, () => 1, "d", "dCd", () => 1,
    () => K, "tidex", "twinx", () => {}, "g", "u", "r", "t", "w", "ch",
    () => 0, () => "", () => 1, "k", "t", "潮", () => 0, "c", "tw", "tc",
    "b", "l", "r", "e", "en", () => 0, () => 0));
});
