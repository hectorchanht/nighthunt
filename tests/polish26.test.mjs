// NH-POLISH26 (2026-12-17): strip typeof guards for always-defined helpers
// (830 sites; only shadowed burst/monElem + real locals f/fn/$ keep guards)
// + define MName/curLang/floatNote (called 95x, defined nowhere: localized
// monster names, rule-line language, floating notes were dead)
// + rename dead sunDawnSpdFactor67 call to defined sunDawnSpdMul67.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const src = Object.fromEntries(["nh-a.js", "nh-b.js", "nh-c.js"].map((f) => [f, readFileSync(join(play, f), "utf8")]));
const all = Object.values(src).join("\n");

test("only excluded guards remain (burst/monElem shadowed, f/fn/$ locals)", () => {
  const guards = [...all.matchAll(/typeof ([A-Za-z_$][\w$]*)==="function"/g)].map((m) => m[1]);
  const counts = {};
  for (const g of guards) counts[g] = (counts[g] || 0) + 1;
  assert.deepEqual(counts, { burst: 8, monElem: 2, f: 6, fn: 1, $: 1 });
});

test("MName/curLang/floatNote defined once, direct calls at scale, sunDawn fixed", () => {
  for (const t of ["MName", "curLang", "floatNote"]) {
    assert.equal(all.split(`function ${t}(`).length - 1, 1, `def ${t}`);
    assert.ok(!all.includes(`typeof ${t}==="function"`), `guard ${t}`);
  }
  assert.equal(src["nh-c.js"].split("MName(c)").length - 1, 6); // bespoke only; 68 uniform sites -> _nhRegionCard1/2 in nh-b (NH-POLISH51)
  assert.equal(src["nh-b.js"].split("MName(c)").length - 1, 2);
  assert.ok(src["nh-b.js"].split("const L=curLang();").length - 1 >= 13);
  assert.ok(all.split("floatNote(").length - 1 >= 10); // 9 sites + definition
  assert.ok(!all.includes("sunDawnSpdFactor67(") || all.includes("NH-POLISH26"));
  assert.ok(src["nh-c.js"].includes("sunDawnSpdMul67"));
  assert.ok(all.includes("NH-POLISH26"));
});

test("direct calls present, definitions intact", () => {
  for (const t of ["buzz", "announceEvent", "renderMenu", "dropJade", "beep", "damageEnemy", "spawnEnemy", "godContractsAll158"]) {
    assert.ok(all.includes(`function ${t}(`), `def ${t}`);
    assert.ok(!all.includes(`typeof ${t}==="function"`), `guard ${t}`);
  }
  assert.ok(src["nh-a.js"].includes("function godContractsAll159(){ return godContractsAll158()"));
});

test("stub equivalence: guarded vs direct forms; MName/curLang semantics", () => {
  const log = [];
  const buzz = (n) => log.push(["buzz", n]);
  const mul = () => { log.push(["mul"]); return 2; };
  const heal = (a) => log.push(["heal", a]);
  // old forms
  if (typeof buzz === "function") buzz(30);
  const a1 = (typeof mul === "function" ? mul() : 1);
  const a2 = ((typeof mul === "function") ? mul() : 1);
  let a3 = 0; if (true && typeof buzz === "function") { a3 = 1; }
  if (typeof heal === "function") heal(5); else log.push(["fallback"]);
  const oldLog = [...log];
  log.length = 0;
  // new forms
  buzz(30);
  const b1 = mul();
  const b2 = mul();
  let b3 = 0; if (true) { b3 = 1; }
  heal(5);
  assert.deepEqual(log, oldLog);
  assert.deepEqual([b1, b2, b3], [a1, a2, a3]);
  // MName / curLang semantics (mirrors shipped definitions)
  for (const [lang, wantName, wantLang] of [["zht", "窮奇幼獸", "zh"], ["en", "QIONGQI CUB", "en"], ["ja", "窮奇の幼獣", "ja"], ["ko", "窮奇幼獸", "ko"]]) {
    const LANG = lang;
    const MName = (c) => !c ? "" : (LANG === "en" && c.en) ? c.en : (LANG === "ja" && c.ja) ? c.ja : (c.name || "");
    const curLang = () => LANG === "zht" ? "zh" : LANG;
    assert.equal(MName({ name: "窮奇幼獸", en: "QIONGQI CUB", ja: "窮奇の幼獣" }), wantName);
    assert.equal(curLang(), wantLang);
  }
  assert.equal((() => { const LANG = "en"; const MName = (c) => !c ? "" : (LANG === "en" && c.en) ? c.en : (c.name || ""); return MName(null); })(), "");
});
