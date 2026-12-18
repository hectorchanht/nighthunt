// NH-POLISH51 (2026-12-18): 98 regionHtml uniform bodies (7 templates) ->
// _nhRegionCard1..6; names/call sites/strings/evaluation order verbatim,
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
  assert.ok(b.includes("NH-POLISH51"));
  const calls = { 1: 52, 2: 16, 3: 17, 4: 7, 5: 3, 6: 3 };
  for (const [n, expected] of Object.entries(calls)) {
    assert.equal(count(b, `function _nhRegionCard${n}(`), 1, `def Card${n}`);
    assert.equal(count(c, `return _nhRegionCard${n}(`), expected, `calls Card${n}`);
  }
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  // helper-only template lines: polish49 helper + 6 Card helpers
  assert.equal(count(b, "SAVE[doneProp]=1; SAVE.runes=SAVE.runes||{};"), 7);
  assert.ok(c.includes('function regionKushHtml65(){ return _nhRegionCard1(()=>regionKushState65(),()=>kushStr65,()=>KUSH_CODEX_STR,"kushRegionDone",()=>KUSH_CELLS,k=>kushCellDone65(k),()=>kushLionRuleLine65(),()=>kushGoldRuleLine65(),()=>kushGateOpen(),"<br><button class=\'btn small\' data-offering-apedemak=\'1\'>","kushsigil",()=>25,"#f7e3ba","#cd7f32","#4a3a1e","#241a06","#f7e3ba","#8a7a5c"," "); }'));
  // unspaced cell-style variant keeps its gap verbatim ("")
  assert.ok(c.includes('function regionEnglandHtml114(){ return _nhRegionCard1(()=>regionEnglandState114()'));
  assert.ok(c.includes('"englandsigil",()=>ENGLAND114.codex.jade,"#d8f0d8","#3e7a4a","#0c1e10","#0a140c","#d8f0d8","#8ab898",""); }'));
  // bespoke variants stay verbatim
  assert.ok(c.includes("function regionMandeHtml68(){ const st=regionMandeState68();"));
  assert.ok(c.includes("function regionJapanHtml(){"));
  assert.ok(c.includes("function regionRomanHtml(){"));
});

test("helper semantics: gate/done branches, SAVE mutation, order, throws", () => {
  const src = b.match(/function _nhRegionCard1\([\s\S]*?\n  return h; \}/)[0];
  const log = [];
  let SAVE = {};
  const { _nhRegionCard1 } = new Function(
    "getSAVE", "MONSTER_CORE", "MName", "persistSave",
    "Object.defineProperty(globalThis,'SAVE',{get:getSAVE,configurable:true});" +
    src + "\nreturn {_nhRegionCard1};")(
    () => SAVE, { a: { name: "A" } },
    (m) => { log.push("MName:" + m.name); return "M:" + m.name; },
    () => log.push("persist"));
  const codex = { title: "T", doneTag: "D", gate: "G", fusion: "F", offering: "O", trialNote: "N" };
  const run = (gate, done, gap = " ") => _nhRegionCard1(
    () => { log.push("state"); return { seen: 1, total: 2, done }; },
    () => (v) => { log.push("str:" + v); return "[" + v + "]"; },
    () => codex, "xRegionDone", () => ["a", "b"],
    (k) => k === "a", () => "R1", () => "R2",
    () => gate, "<offer>", "xsigil", () => { log.push("jade"); return 25; },
    "#t", "#bd", "#bo", "#bg", "#cd", "#co", gap);
  const h1 = run(false, true);
  assert.ok(h1.startsWith("<b style='color:#t'>[T] 1/2</b><br>"));
  assert.ok(h1.includes("margin:.1rem .15rem") && h1.includes("M:A") && h1.includes("？？？"));
  assert.ok(h1.includes("<offer>[O]</button> <span style='opacity:.7'>[N]</span>"));
  assert.equal(SAVE.xRegionDone, 1);
  assert.equal(SAVE.runes.owned.xsigil, 1);
  assert.equal(SAVE.bank, 25);
  assert.deepEqual(log.slice(-2), ["jade", "persist"]);
  // gate open + already done: no offering, no re-mutation, doneTag shown
  const h2 = run(true, true);
  assert.ok(h2.includes("[D]") && !h2.includes("<offer>"));
  assert.equal(SAVE.bank, 25); assert.equal(SAVE.runes.owned.xsigil, 1);
  // unspaced gap variant verbatim
  assert.ok(run(true, false, "").includes("margin:.1rem.15rem;padding:.05rem.4rem"));
  // throwing state short-circuits everything after
  assert.throws(() => _nhRegionCard1(() => { throw new Error("boom"); },
    () => { throw new Error("unreached"); }, () => codex, "y", () => [],
    (k) => true, () => "", () => "", () => true,
    "", "s", () => 1, "", "", "", "", "", "", " "), /boom/);
});
