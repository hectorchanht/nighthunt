// NH-POLISH49 (2026-12-18): 176 regionHtml uniform bodies -> _nhRegionHtml;
// names/call sites/strings/evaluation order verbatim, bespoke variants untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const b = readFileSync(join(play, "nh-b.js"), "utf8");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const count = (s, sub) => s.split(sub).length - 1;

test("helper defined once in nh-b, marker present, call count exact", () => {
  assert.ok(b.includes("NH-POLISH49"));
  assert.equal(count(b, "function _nhRegionHtml("), 1);
  assert.equal(count(c, "function _nhRegionHtml("), 0);
  assert.equal(count(c, "return _nhRegionHtml("), 176);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  assert.equal(count(b, "SAVE[doneProp]=1; SAVE.runes=SAVE.runes||{};"), 7); // polish49 helper + 6 NH-POLISH51 Card helpers
  assert.ok(c.includes('function regionWailakiHtml290(){ return _nhRegionHtml(()=>regionWailakiState290(),()=>wailakiStr290,()=>WAILAKI290_CODEX_STR,"wailakiRegionDone",()=>WAILAKI290_CELLS,k=>wailakiCellDone290(k),()=>liaotideRuleLine290(),()=>twinwailakiresoRuleLine290(),()=>bossMoveListHtml290(),()=>wailakiBreakTable290(),()=>wailakiGateOpen290(),"<br><span class=\'btn small\' role=\'button\' tabindex=\'0\' style=\'cursor:pointer;text-decoration:underline\' data-offering-wailaki290=\'1\'>","wailakisigil",()=>WAILAKI290.codex.jade,"<b style=\'color:#fff3e0\'>","#5a4a26","#140f06","</span> <span style=\'opacity:.7\'>"); }'));
  // bespoke variants stay verbatim
  assert.ok(c.includes("function regionRomanHtml(){"));
  assert.ok(c.includes("function regionJapanHtml(){"));
  assert.ok(c.includes("function regionMandeHtml68(){ const st=regionMandeState68();"));
});

test("helper semantics: gate/done branches, SAVE mutation, order, throws", () => {
  const src = b.match(/function _nhRegionHtml\([\s\S]*?\n  return h; \}/)[0];
  const log = [];
  let SAVE = {};
  const { _nhRegionHtml } = new Function(
    "getSAVE", "MONSTER_CORE", "fusionEdgesOf", "persistSave",
    "Object.defineProperty(globalThis,'SAVE',{get:getSAVE,configurable:true});" +
    src + "\nreturn {_nhRegionHtml};")(
    () => SAVE, { a: { name: "A" } },
    k => { log.push("edges:" + k); return 2; },
    () => log.push("persist"));
  const codex = { title: "T", doneTag: "D", gate: "G", fusion: "F", offering: "O", trialNote: "N" };
  const run = (gate, done) => _nhRegionHtml(
    () => { log.push("state"); return { seen: 1, total: 2, done }; },
    () => v => { log.push("str:" + v); return "[" + v + "]"; },
    () => codex, "xRegionDone", () => ["a", "b"],
    k => k === "a", () => "TIDE", () => "TWIN", () => "MOVE", () => "BRK",
    () => gate, "<offer>", "xsigil", () => { log.push("jade"); return 25; },
    "<head>", "#on", "#off", "</span> <span>");
  const h1 = run(false, true);
  assert.ok(h1.startsWith("<head>[T] 1/2</b><br>"));
  assert.ok(h1.includes("border:1px solid #on") && h1.includes("border:1px solid #off"));
  assert.ok(h1.includes("<offer>[O]</span> <span>[N]</span>"));
  assert.equal(SAVE.xRegionDone, 1);
  assert.equal(SAVE.runes.owned.xsigil, 1);
  assert.equal(SAVE.bank, 25);
  assert.deepEqual(log.slice(-2), ["jade", "persist"]);
  // gate open + already done: no offering, no re-mutation, doneTag shown
  const h2 = run(true, true);
  assert.ok(h2.includes("[D]") && !h2.includes("<offer>"));
  assert.equal(SAVE.bank, 25); assert.equal(SAVE.runes.owned.xsigil, 1);
  // throwing state short-circuits everything after
  assert.throws(() => _nhRegionHtml(() => { throw new Error("boom"); },
    () => { throw new Error("unreached"); }, () => codex, "y", () => [],
    k => true, () => "", () => "", () => "", () => "", () => true,
    "", "s", () => 1, "", "", "", ""), /boom/);
});
