// NH-POLISH45 (2026-12-18): 246 G-count + 148 LeanAng + 146 press-Phase +
// 46 hypot-inside + 27 SAVE-gate + 44 CellDone-gods + 44 region-two-god +
// 30 Hurt uniform bodies -> 8 shared helpers; names/call sites/strings/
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
  assert.ok(b.includes("NH-POLISH45"));
  for (const h of ["_nhGCount", "_nhLeanAng", "_nhPressPhase", "_nhInsideHypot", "_nhGateSave", "_nhCellGods", "_nhRegion2", "_nhHurt"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhGCount("), 237);
  assert.equal(count(c, "return _nhGCount("), 9);
  assert.equal(count(b, "return _nhLeanAng("), 148);
  assert.equal(count(b, "return _nhPressPhase("), 146);
  assert.equal(count(b, "return _nhInsideHypot("), 41);
  assert.equal(count(c, "return _nhInsideHypot("), 5);
  assert.equal(count(b, "return _nhGateSave("), 27);
  assert.equal(count(c, "return _nhCellGods("), 44);
  assert.equal(count(c, "return _nhRegion2("), 44);
  assert.equal(count(b, "return _nhHurt("), 22);
  assert.equal(count(c, "return _nhHurt("), 8);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  assert.equal((b + c).match(/function \w+\(\)\{ const \w+=\(G\)\?G\.\w+:null; return \w+\? \(\w+\.\w+\|\|0\): ?0; \}/g), null);
  assert.equal(b.match(/function \w+\(\)\{ if\(!G\) return 0; return \(Math\.floor\(\(G\.time\|\|0\)\/\w+\(\)\)%8\)\*Math\.PI\/4; \}/g), null);
  assert.equal(b.match(/function \w+\(\)\{ if\(!G\|\|!\w+\(\)\) return "press"; return \w+\(\(G\.time\|\|0\)%\w+\(\)\); \}/g), null);
  assert.equal((b + c).match(/function \w+\(st,p\)\{ return !!\(st&&p&&Math\.hypot\(p\.x-st\.x,p\.y-st\.y\)<=\w+\(\)\); \}/g), null);
  assert.equal(b.match(/function \w+\(\)\{ if\(!SAVE\) return false; if\(SAVE\.\w+\) return true; if\(SAVE\.keeper && SAVE\.keeper\.\w+\) return true; if\(SAVE\.zoneClear && SAVE\.zoneClear\.\w+\) return true; return false; \}/g), null);
  assert.equal(c.match(/function \w+\(c\)\{ if\(c\.id==="gods"\) return \w+\(\); return codexStateOf\(c\.id\)\.st!=="未見聞"; ?\}/g), null);
  assert.equal((b + c).match(/function \w+\(dmg,label,col\)\{ const p=\(G\)\?G\.player:null; if\(!p\|\|dmg<=0\) return 0; p\.hp-=dmg; dmgNum\(p\.x,p\.y-46,label\+"・"\+Math\.round\(dmg\)\+" 傷",col,true\); if\(p\.hp<=0\)\{ p\.hp=0; updateHUD\(\); die\(\); \} return dmg; \}/g)?.length, 1); // helper only
  // bespoke variants stay verbatim
  assert.ok(c.includes("function regionJapanState(){ const cells=JP_CELLS.map"));
  assert.ok(c.includes("function regionIndiaState(){"));
  assert.ok(c.includes("function regionSlavicState(){"));
  assert.ok(c.includes("function jpCellDone(c){"));
  assert.ok(c.includes("function maoriCellDone(c){"));
  // sentinels
  assert.ok(b.includes('function venomStacks(){return _nhGCount("venom","stacks");}'));
  assert.ok(b.includes("function liaoLeanAng290(){return _nhLeanAng(()=>liaotideCycleS290());}"));
  assert.ok(b.includes("function liaoPhase290(){return _nhPressPhase(()=>wailakiGateOpen290(),x=>liaotidePhaseAt290(x),()=>liaotideCycleS290());}"));
  assert.ok(b.includes("function totemtideBlastInside188(st,p){return _nhInsideHypot(st,p,()=>totemtideRadius188());}"));
  assert.ok(b.includes('function romanGateOpen(){return _nhGateSave("romanGateOpen","janus","tworivers");}'));
  assert.ok(c.includes("function indiaCellDone(c){return _nhCellGods(c,()=>ganeshaGateOpen());}"));
  assert.ok(c.includes('function regionKoreaState(){return _nhRegion2(KOREA_CELLS,"dangun","hwanung",c=>koreaCellDone(c));}'));
  assert.ok(b.includes("function buryatHurt172(dmg,label,col){return _nhHurt(dmg,label,col);}"));
});

test("helper semantics: order, short-circuit, boundaries", () => {
  const src = ["_nhGCount", "_nhLeanAng", "_nhPressPhase", "_nhInsideHypot", "_nhGateSave", "_nhCellGods", "_nhRegion2", "_nhHurt"]
    .map(h => b.match(new RegExp("function " + h + "[^\\n]*"))[0]).join("\n");
  const make = env => new Function("G", "SAVE", "MONSTER_CORE", "codexStateOf", "dmgNum", "updateHUD", "die",
    src + "\nreturn {_nhGCount,_nhLeanAng,_nhPressPhase,_nhInsideHypot,_nhGateSave,_nhCellGods,_nhRegion2,_nhHurt};")
    (env.G, env.SAVE, env.MONSTER_CORE, env.codexStateOf, env.dmgNum, env.updateHUD, env.die);
  const boom = () => { throw new Error("boom"); };
  assert.equal(make({ G: null })._nhGCount("venom", "stacks"), 0);
  assert.equal(make({ G: { venom: { stacks: 5 } } })._nhGCount("venom", "stacks"), 5);
  assert.equal(make({ G: null })._nhLeanAng(boom), 0);
  assert.equal(make({ G: { time: 95 } })._nhLeanAng(() => 10), (9 % 8) * Math.PI / 4);
  assert.equal(make({ G: null })._nhPressPhase(boom, boom, boom), "press");
  assert.equal(make({ G: { time: 13 } })._nhPressPhase(() => false, boom, boom), "press");
  assert.equal(make({ G: { time: 13 } })._nhPressPhase(() => true, x => "ph" + x, () => 8), "ph5");
  assert.equal(make({})._nhInsideHypot(null, { x: 1, y: 1 }, boom), false);
  assert.equal(make({})._nhInsideHypot({ x: 0, y: 0 }, { x: 3, y: 4 }, () => 5), true);
  assert.equal(make({})._nhInsideHypot({ x: 0, y: 0 }, { x: 6, y: 8 }, () => 5), false);
  assert.equal(make({ SAVE: null })._nhGateSave("a", "b", "c"), false);
  assert.equal(make({ SAVE: { keeper: { b: 1 } } })._nhGateSave("a", "b", "c"), true);
  assert.equal(make({ SAVE: { zoneClear: { c: 1 } } })._nhGateSave("a", "b", "c"), true);
  assert.equal(make({ SAVE: {} })._nhGateSave("a", "b", "c"), false);
  assert.equal(make({ codexStateOf: () => ({ st: "未見聞" }) })._nhCellGods({ id: "x" }, boom), false);
  assert.equal(make({})._nhCellGods({ id: "gods" }, () => true), true);
  const region = make({ MONSTER_CORE: { dangun: { name: "D" }, hwanung: { name: "H" }, orochi: { name: "O" } } })
    ._nhRegion2([{ id: "gods", kind: "g" }, { id: "orochi", kind: "b" }, { id: "zzz", kind: "b" }],
      "dangun", "hwanung", c => c.id !== "zzz");
  assert.deepEqual(Object.keys(region.cells[0]), ["id", "kind", "label", "done"]);
  assert.equal(region.cells[0].label, "D・H");
  assert.equal(region.cells[1].label, "O");
  assert.equal(region.cells[2].label, "zzz");
  assert.equal(region.done, 2);
  assert.equal(region.total, 3);
  const log = [];
  const G = { player: { x: 1, y: 2, hp: 2 } };
  const h = make({ G, dmgNum: (...a) => log.push(a), updateHUD: () => log.push("hud"), die: () => log.push("die") });
  assert.equal(h._nhHurt(5, "L", "red"), 5);
  assert.equal(G.player.hp, 0);
  assert.deepEqual(log[0], [1, -44, "L・5 傷", "red", true]);
  assert.deepEqual(log.slice(1), ["hud", "die"]);
  assert.equal(make({ G: null })._nhHurt(5, "L", "red"), 0);
});
