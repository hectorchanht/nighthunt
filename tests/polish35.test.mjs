// NH-POLISH35 (2026-12-17): 283 GatePath-template bodies (237 nh-b + 46 nh-c)
// + 228 Pick uniform bodies (152 LANG-form + 76 curLang-form) -> 3 shared
// helpers (_nhGatePath/_nhPickLang/_nhPickCur); names/call sites/order
// verbatim, delegation GateOpen + LUO/HUI Pick variants untouched.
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
  assert.ok(b.includes("NH-POLISH35"));
  for (const h of ["_nhGatePath", "_nhPickLang", "_nhPickCur"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhGatePath("), 237);
  assert.equal(count(c, "return _nhGatePath("), 46);
  assert.equal(count(b, "return _nhPickLang(o);"), 117);
  assert.equal(count(c, "return _nhPickLang(o);"), 35);
  assert.equal(count(b, "return _nhPickCur(o);"), 76);
  assert.equal(count(c, "return _nhPickCur(o);"), 0);
});

test("uniform bodies gone, neighbours verbatim, sentinels intact", () => {
  // template body survives only inside the helper (bracket form there)
  assert.equal(count(b + c, "if(SAVE.keeper && SAVE.keeper."), 19); // bespoke variants verbatim (46 - 27 NH-POLISH45 SAVE-gate bodies -> _nhGateSave)
  assert.equal(count(b, 'const lg=(LANG)||"zht";'), 1);
  assert.equal(count(c, 'const lg=(LANG)||"zht";'), 0);
  assert.equal(count(b, "const lg=curLang();"), 1);
  // delegation GateOpen untouched
  assert.ok(b.includes("return wailakiGatePath290() && wailakiContractSigned290();"));
  assert.equal([...b.matchAll(/return \w+GatePath\d+\(\) && \w+ContractSigned\d+\(\);/g)].length, 184);
  // sentinels
  assert.ok(b.includes('function wailakiGatePath290(){ return _nhGatePath("wailakiGateOpen290","liaospeaker290","achomawi289"); }'));
  assert.ok(b.includes('function guaraniGateOpen(){ return _nhGatePath("guaraniGateOpen","pombero","maori"); }'));
  assert.ok(c.includes('function mixtecGateOpen150(){ return _nhGatePath("mixtecGateOpen150","dzahui150","tatar149"); }'));
  assert.ok(b.includes("function hualapaiPick267(o){ return _nhPickLang(o); }"));
  assert.ok(b.includes("function wailakiPick290(o){ return _nhPickCur(o); }"));
  assert.ok(c.includes("function mixtecPick150(o){ return _nhPickLang(o); }"));
});

test("stub semantics: gate short-circuit + pick variants stay distinct", () => {
  const helpers = ["_nhGatePath", "_nhPickLang", "_nhPickCur"].map((n) => {
    const i = b.indexOf(`function ${n}(`);
    return b.slice(i, b.indexOf("\n", i));
  }).join("\n");
  const gate = new Function("SAVE", `${helpers}\nreturn _nhGatePath("aOpen","keeperB","zoneC");`);
  assert.equal(gate(null), false);
  assert.equal(gate(undefined), false);
  assert.equal(gate({}), false);
  assert.equal(gate({ aOpen: 1 }), true);
  assert.equal(gate({ aOpen: 0, keeper: { keeperB: 1 } }), true);
  assert.equal(gate({ keeper: null, zoneClear: { zoneC: 1 } }), true);
  assert.equal(gate({ keeper: {}, zoneClear: null }), false);
  assert.equal(gate({ zoneClear: { zoneC: 0 } }), false);

  const pick = new Function("LANG", "curLang", "o",
    `${helpers}\nreturn [_nhPickLang(o), _nhPickCur(o)];`);
  const curLang = (LANG) => () => (LANG === "zht" ? "zh" : LANG);
  // LANG=zht: Lang-form reads o.zht, Cur-form reads o.zh — must differ
  assert.deepEqual(pick("zht", curLang("zht"), { zht: "ZHT", zh: "ZH" }), ["ZHT", "ZH"]);
  assert.deepEqual(pick("en", curLang("en"), { en: "EN", zh: "ZH" }), ["EN", "EN"]);
  assert.deepEqual(pick("", curLang(""), { zht: "ZHT", zh: "ZH" }), ["ZHT", "ZH"]);
  assert.deepEqual(pick("ja", curLang("ja"), { zh: "ZH" }), ["ZH", "ZH"]);
  assert.throws(() => pick("en", curLang("en"), null), TypeError);
  assert.throws(() => pick("en", curLang("en"), undefined), TypeError);
});
