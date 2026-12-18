// NH-POLISH36 (2026-12-17): 203 BreakTable + 16 BreakFmt + 231 CellDone-special
// + 33 CellDone-plain + 49 Str-table + 374 isType uniform bodies -> 6 helpers
// (_nhBreakTable/_nhBreakFmt/_nhCellDone/_nhSeen/_nhStr/_nhIn); names/call
// sites/strings/order verbatim, bespoke variants untouched.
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
  assert.ok(b.includes("NH-POLISH36"));
  for (const h of ["_nhBreakTable", "_nhBreakFmt", "_nhCellDone", "_nhSeen", "_nhStr", "_nhIn"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhBreakTable("), 194);
  assert.equal(count(c, "return _nhBreakTable("), 9);
  assert.equal(count(c, "return _nhBreakFmt("), 16);
  assert.equal(count(c, "return _nhCellDone(k,"), 231);
  assert.equal(count(c, "return _nhSeen(k);"), 33);
  assert.equal(count(c, "return _nhStr("), 49);
  assert.equal(count(b, "return _nhIn("), 276);
  assert.equal(count(c, "return _nhIn("), 98);
});

test("uniform bodies gone, bespoke verbatim, sentinels intact", () => {
  assert.equal(count(b + c, "const wp=vc?vc.weakPart:null;"), 7); // 2 helpers + 5 bespoke BreakTable variants
  assert.equal(count(b, "SAVE.seen && SAVE.seen[k]"), 2); // _nhCellDone/_nhSeen helpers only
  assert.equal(count(c, "SAVE.seen && SAVE.seen[k]"), 26); // nh-c bespoke CellDone variants only
  assert.ok(b.includes('function wailakiBreakTable290(){ return _nhBreakTable(MONSTER_CORE.devourliao290,()=>WAILAKI290.codex.jade,'));
  assert.ok(c.includes('function sererBreakTable137(){ return _nhBreakFmt(MONSTER_CORE.shellking137,'));
  assert.ok(c.includes('function wailakiCellDone290(k){ return _nhCellDone(k,"liaospeaker290","wailakiGateOpen290"); }'));
  assert.ok(c.includes("function fijiCellDone162(k){ return _nhSeen(k); }"));
  assert.ok(c.includes("function mesoamStr(k){ return _nhStr(MESOAM_STR,k); }"));
  assert.ok(b.includes("function isNavajoType(x){ return _nhIn(NAVAJO_IDS,x); }"));
  assert.ok(b.includes("function isThaiType(t){ return _nhIn(THAI_IDS,t); }"));
  // bespoke isType variant untouched
  assert.ok(b.includes('function isThracian164Type(x){ return THRACIAN164_IDS.indexOf(x)>=0 || x==="moonhound164"; }'));
});

test("stub semantics: break/cell/str/in helpers", () => {
  const helpers = ["_nhBreakTable", "_nhBreakFmt", "_nhCellDone", "_nhSeen", "_nhStr", "_nhIn"].map((n) => {
    const i = b.indexOf(`function ${n}(`);
    return b.slice(i, b.indexOf("\n", i));
  }).join("\n");
  const f = new Function("SAVE", "LANG", "fmtMul", "gateFn", `
    globalThis.gateFn = gateFn;
    ${helpers}
    return {
      bt: (vc, j) => _nhBreakTable(vc, () => j, "A", "B", "C", "D"),
      bf: (vc) => _nhBreakFmt(vc, "A", "B", "C", "D"),
      cd: (k) => _nhCellDone(k, "key1", "gateFn"),
      seen: (k) => _nhSeen(k),
      str: (t, k) => _nhStr(t, k),
      inn: (a, x) => _nhIn(a, x),
    };`);
  let gateCalls = 0;
  const api = f({ seen: { other: 1 } }, "ja", (x) => "F" + x, () => { gateCalls++; return "GATE"; });
  assert.equal(api.bt({ weakPart: { hpFrac: 0.3 }, base: { hp: 900 } }, 25), "A0.3B900C25D");
  assert.equal(api.bt(undefined, 7), "A?B?C7D");
  assert.equal(api.bf({ weakPart: { hpFrac: 0.5, breakDmgMul: 1.5 }, base: { hp: 10 } }), "A0.5B10CF1.5D");
  assert.equal(api.bf(null), "A?B?C?D");
  assert.equal(api.cd("key1"), "GATE");
  assert.equal(gateCalls, 1);
  assert.equal(api.cd("other"), true);
  assert.equal(api.cd("nope"), false);
  assert.equal(gateCalls, 1); // gate only resolved/called on key match
  assert.equal(api.seen("other"), true);
  assert.equal(api.seen("nope"), false);
  assert.equal(api.str({ k1: { ja: "J", en: "E", zht: "Z" } }, "k1"), "J");
  assert.equal(api.str({ k1: { en: "E", zht: "Z" } }, "k1"), "E");
  assert.equal(api.str({ k1: { zht: "Z" } }, "k1"), "Z");
  assert.equal(api.str({}, "missing"), "missing");
  assert.equal(api.inn(["a", "b"], "b"), true);
  assert.equal(api.inn(["a"], "zz"), false);
  assert.equal(api.inn(["a"], undefined), false);
});
