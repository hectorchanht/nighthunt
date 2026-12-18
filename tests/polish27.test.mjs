// NH-POLISH27 (2026-12-17): dead i18n globals L/YUN/lang defined nowhere
// (152 rule lines always .zh, 76 YUN picks + 28 lang picks always zht)
// -> L defined once, YUN picks curLang(), lang picks LANG.
// + typeof guards for always-declared top-level globals stripped
// (G/SAVE/MONSTER_CORE/selContracts/LANG/WEAPONS/WORLD/sfx/WMETA/
//  GEAR_SKILL_OF/ITEMS/LAIRS/ENEMIES/MERCY_MS; ~5.5k sites).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const src = Object.fromEntries(["nh-a.js", "nh-b.js", "nh-c.js"].map((f) => [f, readFileSync(join(play, f), "utf8")]));
const all = Object.values(src).join("\n");

const VARS = ["G", "SAVE", "MONSTER_CORE", "selContracts", "LANG", "WEAPONS",
  "WORLD", "sfx", "WMETA", "GEAR_SKILL_OF", "ITEMS", "LAIRS", "ENEMIES", "MERCY_MS"];

test("no typeof-undefined guard remains for always-defined globals or dead i18n names", () => {
  for (const v of [...VARS, "L", "YUN", "lang"]) {
    assert.ok(!all.includes(`typeof ${v}==="undefined"`), `guard === ${v}`);
    assert.ok(!all.includes(`typeof ${v}!=="undefined"`), `guard !== ${v}`);
  }
  assert.ok(all.includes("NH-POLISH27"));
});

test("L defined once; direct L()/curLang() picks at scale; declarations intact", () => {
  assert.equal(all.split("function L(o)").length - 1, 1);
  assert.ok(src["nh-b.js"].split("L(").length - 1 >= 72, "nh-b L sites");
  assert.ok(src["nh-c.js"].split("L(").length - 1 >= 80, "nh-c L sites");
  assert.ok(all.split("const lg=curLang();").length - 1 === 1 && all.split("return _nhPickCur(o);").length - 1 === 76, "YUN picks -> curLang (NH-POLISH35 helper)");
  assert.ok(all.split('const L=LANG||"zht";').length - 1 >= 28, "lang picks -> LANG");
  for (const decl of ["let G = null", "let SAVE=loadSave()", "const MONSTER_CORE = {",
    "let selContracts = []", "let LANG=", "const WEAPONS", "const WORLD"]) {
    assert.ok(all.includes(decl), `decl ${decl}`);
  }
  // truthiness checks that followed guards are kept
  assert.ok(all.includes("if(!G||!G.enemies)"), "G truthiness kept");
  assert.ok(all.includes("Array.isArray(selContracts)"), "selContracts check kept");
});

test("stub equivalence: guarded vs direct forms; L/YUN/lang language semantics", () => {
  // old guarded forms with defined globals
  const G = { enemies: [1], player: { hp: 5 } };
  const SAVE = { keeper: { india: 1 } };
  const MONSTER_CORE = { qiongqi: { name: "窮奇幼獸" } };
  const selContracts = ["a_pact"];
  const oldVals = [
    (typeof G !== "undefined" && G) ? G.player : null,
    typeof G === "undefined" || !G || !G.enemies,
    typeof SAVE === "undefined" || !SAVE,
    (typeof MONSTER_CORE !== "undefined") ? MONSTER_CORE.qiongqi : null,
    (typeof selContracts !== "undefined" && Array.isArray(selContracts)) ? selContracts : [],
  ];
  const newVals = [
    G ? G.player : null,
    !G || !G.enemies,
    !SAVE,
    MONSTER_CORE.qiongqi,
    Array.isArray(selContracts) ? selContracts : [],
  ];
  assert.deepEqual(newVals, oldVals);
  // G null case
  const Gnull = null;
  assert.equal((typeof Gnull !== "undefined" && Gnull) ? 1 : null, Gnull ? 1 : null);
  assert.equal(typeof Gnull === "undefined" || !Gnull, !Gnull);

  // language semantics (mirrors shipped L/curLang + pick forms)
  const STR = { zh: "中文", en: "English", ja: "日本語", ko: "한국어" };
  const STRZ = { zht: "中文", en: "English", ja: "日本語", ko: "한국어" };
  for (const [lang, want] of [["zht", "中文"], ["en", "English"], ["ja", "日本語"], ["ko", "한국어"]]) {
    const LANG = lang;
    const curLang = () => LANG === "zht" ? "zh" : LANG;
    const L = (o) => !o ? "" : (o[curLang()] || o.zh || "");
    assert.equal(L(STR), want, `L ${lang}`);
    const lg = curLang(); // YUN pick form
    assert.equal(STR[lg] || STR.zh, want, `YUN pick ${lang}`);
    const L2 = LANG || "zht"; // lang pick form
    assert.equal(STRZ[L2] || STRZ.zht, want, `lang pick ${lang}`);
  }
  const Lnull = (o) => !o ? "" : (o.zh || "");
  assert.equal(Lnull(null), "");
});
