// NH-POLISH30 (2026-12-17): damageEnemy mark-mul 26 + gear/op-mul 26 bespoke
// factor segments -> _NH_MARK_MULS/_nhMarkMulRun + _NH_GEAR_OP_MULS/
// _nhGearOpMulRun data tables + segmented runners; order/gates/args exact,
// bespoke segments between groups verbatim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const src = Object.fromEntries(["nh-a.js", "nh-b.js", "nh-c.js"].map((f) => [f, readFileSync(join(play, f), "utf8")]));
const all = Object.values(src).join("\n");
const c = src["nh-c.js"];

const MARK = [["garudaMulFor",1],["mistWeaponMul",3],["geasWeaponMul",2],["eshuMarkMul",2],["anansiMarkMul",2],["taleBossMul",4],["mistmarkMarkMul",0],["guardmarkMarkMul",0],["eclipsemarkMarkMul",0],["shadowmarkMarkMul",0],["budamarkMarkMul",0],["trancemarkMarkMul",0],["chaosmarkMarkMul",0],["sealmarkMarkMul",0],["galemarkMarkMul",0],["chainmarkMarkMul",0],["scaleHitMul",5],["scalemarkMarkMul",0],["howlmarkMarkMul",0],["beatPlMul",6],["leakmarkMarkMul",0],["flameMarkWeaponMul",1],["drumMarkWeaponMul",1],["warmMarkWeaponMul",1],["apsaraRingDmgMul",4],["twinMarkMul",2]];
const GEAROP = [["nightseye","NIGHT_FORM",0],["nightseal","NIGHT_FORM",1],["dragoneye","ASCEND",0],["ascendseal","ASCEND",1],["trueeye","PHANTOM",0],["truthseal","PHANTOM",1],["serpenteye","VENOM",0],["duheng","VENOM",1],["windbane","STEPPE_WIND",0],["pairbane","PAIRED_COMBO",0],["packbreak","PACK_HUNT",0],["pohong","FLOOD_TIDE",0],["longxian","FLOOD_TIDE",1],["guanguang","AURORA",0],["poshi","ECLIPSE",0],["liepo","BUDA_PACK",0],["duanling","ZAR_TRANCE",0],["duanchao","CHAOS_TIDE",0],["poyin","TABLET_SEAL",0],["fengpo","KAJI_GALE",0],["duanlian","AMIRANI_CHAIN",0],["polin","VISHAP_SCALE",0],["duanhao","ARALEZ_HOWL",0],["stormbane","SANDSTORM",0],["wishbane","WISH",0],["songbane","RUNE_SONG",0]];

test("mark + gear/op muls: tables/runners present, old segments gone", () => {
  assert.ok(c.includes("NH-POLISH30"));
  assert.ok(c.includes("const _NH_MARK_MULS=["));
  assert.ok(c.includes("function _nhMarkMulRun(a,b,srcKey,e)"));
  assert.ok(c.includes("const _NH_GEAR_OP_MULS=["));
  assert.ok(c.includes("function _nhGearOpMulRun(a,b,e,srcKey)"));
  // segment calls in damageEnemy
  for (const call of ["_nhMarkMulRun(0,1,srcKey,e)", "_nhMarkMulRun(20,25,srcKey,e)", "_nhMarkMulRun(25,26,srcKey,e)",
                      "_nhGearOpMulRun(0,1,e,srcKey)", "_nhGearOpMulRun(23,26,e,srcKey)"])
    assert.ok(c.includes(call), call);
  // old bespoke segment heads gone
  for (const gone of ["const gm12=garudaMulFor", "const mm28=mistmarkMarkMul", "const sc34=scaleHitMul",
                      "const bm35=beatPlMul", "const tm16=twinMarkMul",
                      'gearTier("nightseye")>0) dmg*=', 'gearTier("songbane")>0) dmg*=',
                      'hasOp("nightseal")) dmg*='])
    assert.ok(!c.includes(gone), `old segment gone: ${gone}`);
  // mark rows exact order/kinds
  const m = c.match(/const _NH_MARK_MULS=\[([\s\S]+?)\];/);
  assert.ok(m);
  const rows = [...m[1].matchAll(/\[(\w+),(\d)\]/g)].map((x) => [x[1], +x[2]]);
  assert.deepEqual(rows, MARK);
  // gear/op rows exact id/const/kind
  const g = c.match(/const _NH_GEAR_OP_MULS=\[([\s\S]+?)\];/);
  assert.ok(g);
  const grows = [...g[1].matchAll(/"(\w+)",(\w+),(\d)\]/g)].map((x) => [x[1], x[2], +x[3]]);
  assert.deepEqual(grows, GEAROP);
  // every mark fn defined once somewhere
  for (const [fn] of MARK) assert.equal(all.split(`function ${fn}(`).length - 1, 1, `${fn} defined once`);
});

test("stub equivalence: runner semantics (kinds, >1 vs !==1, cond/gear/op)", () => {
  let log = [];
  const vals = {};
  const env = {};
  for (const [fn] of MARK) { vals[fn] = 1.3; env[fn] = (...a) => { log.push([fn, a.length]); return vals[fn]; }; }
  for (const [, k] of GEAROP) env[k] = { gearPct: 0.2, opPct: 0.25 };
  for (const n of ["VENOM_SOURCES","STEPPE_IDS","VIETNAM_IDS","INUIT_IDS","PHIL_IDS","ZAR_TYPES","CHAOS_IDS","GEORGIA_IDS","VISHAP_KIN","DESERT_IDS","JINN_IDS","SONG_SOURCES"])
    env[n] = ["x1"];
  for (const p of ["steppePhase","floodPhase","auroraPhase","eclipsePhase","sandstormPhase"]) env[p] = () => "active";
  env.floodPhase = () => "flood"; env.eclipsePhase = () => "eclipse";
  env.gearTier = (id) => { log.push(["gearTier", id]); return id === "nightseye" ? 2 : 0; };
  env.hasOp = (id) => { log.push(["hasOp", id]); return id === "nightseal"; };
  env.WEAPONS = { w1: {} }; env.G = { enemies: [] };
  env.pairPartnerOf = () => null; env.effElement = () => "fire";
  const a = c.indexOf("/* NH-POLISH30");
  const b = c.indexOf("function damageEnemy(");
  const make = new Function(...Object.keys(env), c.slice(a, b) + "; return {_nhMarkMulRun,_nhGearOpMulRun,_NH_MARK_MULS,_NH_GEAR_OP_MULS};");
  const R = make(...Object.values(env));
  assert.equal(R._NH_MARK_MULS.length, 26);
  assert.equal(R._NH_GEAR_OP_MULS.length, 26);
  // kinds: garuda (srcKey,e)=2 args; geas (srcKey)=1; tale ()=0; mistmark (e,srcKey)=2
  log = [];
  assert.ok(Math.abs(R._nhMarkMulRun(0, 6, "w1", {}) - 1.3 ** 6) < 1e-12);
  assert.deepEqual(log.map((x) => x[1]), [2, 1, 1, 1, 1, 0]);
  // >1 gate: value 0.8 skipped for kind0, applied for kind5 (!==1)
  vals.mistmarkMarkMul = 0.8; vals.scaleHitMul = 0.8;
  assert.equal(R._nhMarkMulRun(6, 7, "w1", {}), 1);
  assert.equal(R._nhMarkMulRun(16, 17, "w1", {}), 0.8);
  vals.scaleHitMul = 1;
  assert.equal(R._nhMarkMulRun(16, 17, "w1", {}), 1);
  // gear/op: nightForm on -> nightseye tier2 (1+0.4) * nightseal op (1.25); off -> 1, no gearTier call
  log = [];
  assert.ok(Math.abs(R._nhGearOpMulRun(0, 2, { nightForm: true, type: "x1" }, "w1") - 1.4 * 1.25) < 1e-12);
  log = [];
  assert.equal(R._nhGearOpMulRun(0, 2, { nightForm: false, type: "x1" }, "w1"), 1);
  assert.equal(log.length, 0);
  // IDS cond: serpenteye tier0 -> cond true, gearTier called, factor 1; duheng op false
  log = [];
  assert.equal(R._nhGearOpMulRun(6, 8, { type: "x1" }, "w1"), 1);
  assert.deepEqual(log, [["gearTier", "serpenteye"], ["hasOp", "duheng"]]);
  assert.equal(R._nhGearOpMulRun(6, 8, { type: "other" }, "w1"), 1);
});
