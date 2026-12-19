// NH-POLISH53 (2026-12-18): 33 ceremony regionHtml uniform bodies ->
// _nhRegionCeremony; names/call sites/strings/evaluation order verbatim,
// bespoke variants (incl dual-const regionAuroraHtml) untouched.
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
  assert.ok(b.includes("NH-POLISH53"));
  assert.equal(count(b, "function _nhRegionCeremony("), 1);
  assert.equal(count(c, "return _nhRegionCeremony("), 33);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  // ceremony grant template now only in the helper + bespoke regionHtml bodies
  assert.equal(count(b, 'ceremony="<div style=\'margin-top:.4rem;color:var(--gold)\'><b>"'), 1);
  assert.ok(c.includes('function regionRomanHtml(){ return _nhRegionCeremony(()=>regionRomanState(),()=>romanStr,()=>romanGateOpen(),()=>ROMAN_CODEX_STR,()=>ROMAN32_NEW,"romanRegionDone","romansigil","#e07a3a","faceTitle",()=>faceRuleLine(),"lemuresTitle",()=>lemuresRuleLine()); }'));
  assert.ok(c.includes('function regionAndesHtml(){ return _nhRegionCeremony(()=>regionAndesState(),()=>andesStr,()=>andesGateOpen(),()=>ANDES_STR,()=>ANDES_NEW,"andesRegionDone","terracesigil","#ffe9c9","diveTitle",()=>diveRuleLine(LANG),"terraceTitle",()=>terraceRuleLine(LANG)); }'));
  // bespoke variants stay verbatim: dual-const aurora, japan, maori
  assert.ok(c.includes("AURORA_CODEX_STR.kind[c.kind][LANG]||AURORA_STR.kind[c.kind].zht"));
  assert.ok(c.includes("function regionJapanHtml(){"));
  assert.ok(c.includes("function regionMaoriHtml(){"));
  assert.ok(!c.includes("function regionAuroraHtml(){ return _nhRegionCeremony("));
});

test("helper semantics: grant once, already-done, gate, throws", () => {
  const src = b.match(/function _nhRegionCeremony\([\s\S]*?\n\}/)[0];
  const log = [];
  let SAVE = { bank: 10 };
  const { _nhRegionCeremony } = new Function(
    "getSAVE", "persistSave", "MONSTER_CORE", "fusionEdgesOf", "LANG",
    "Object.defineProperty(globalThis,'SAVE',{get:getSAVE,configurable:true});" +
    src + "\nreturn {_nhRegionCeremony};")(
    () => SAVE, () => log.push("persist"),
    { m1: { name: "M1" } }, (id) => "E-" + id, "zht");
  const str = () => (k) => k === "progress" ? "P{done}/{total}" :
    k === "godState" ? "G{st}" : (k === "done1" || k === "done0") ? k + ":{total}" : "S-" + k;
  const args = (done, gate) => [
    () => ({ done, total: 2, cells: [{ done: true, label: "L", kind: "k" }] }),
    str, () => gate, () => ({ kind: { k: { zht: "KZ" } } }), () => ["m1"],
    "xRegionDone", "xsigil", "#abc", "k1Title", () => "R1", "k2Title", () => "R2"];
  // not done: no grant, no persist, shut gate text
  let html = _nhRegionCeremony(...args(1, false));
  assert.ok(html.includes("S-title") && html.includes("GS-godShut") && html.includes("KZ"));
  assert.equal(SAVE.bank, 10); assert.deepEqual(log, []);
  // first completion: grant sigil + 25 bank, persist once, done1 ceremony
  html = _nhRegionCeremony(...args(2, true));
  assert.ok(html.includes("done1:2") && html.includes("GS-godOpenGate"));
  assert.equal(SAVE.xRegionDone, 1);
  assert.equal(SAVE.runes.owned.xsigil, 1);
  assert.equal(SAVE.bank, 35);
  assert.deepEqual(log, ["persist"]);
  // already done: done0 ceremony, no second grant
  html = _nhRegionCeremony(...args(2, true));
  assert.ok(html.includes("done0:2"));
  assert.equal(SAVE.runes.owned.xsigil, 1);
  assert.equal(SAVE.bank, 35);
  assert.deepEqual(log, ["persist"]);
  // throwing state propagates before any mutation
  assert.throws(() => _nhRegionCeremony(
    () => { throw new Error("boom"); }, ...args(2, true).slice(1)), /boom/);
  assert.equal(SAVE.bank, 35);
});
