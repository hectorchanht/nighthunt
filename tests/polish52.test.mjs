// NH-POLISH52 (2026-12-18): 40 PrepPanel uniform bodies (29+9+2 templates) ->
// _nhPrepPanelA/B/C; names/call sites/strings/evaluation order verbatim,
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
  assert.ok(b.includes("NH-POLISH52"));
  assert.equal(count(b, "function _nhPrepPanelA("), 1);
  assert.equal(count(b, "function _nhPrepPanelB("), 1);
  assert.equal(count(b, "function _nhPrepPanelC("), 1);
  assert.equal(count(c, "return _nhPrepPanelA(cg,"), 29);
  assert.equal(count(c, "return _nhPrepPanelB(cg,"), 9);
  assert.equal(count(c, "return _nhPrepPanelC(cg,"), 2);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  // gp.innerHTML template now only in 3 helpers + 13 bespoke PrepPanels
  assert.equal(count(b, "gp.innerHTML="), 3);
  assert.equal(count(c, "gp.innerHTML="), 13);
  assert.ok(c.includes('function wave28PrepPanel(cg){ return _nhPrepPanelA(cg,()=>thailandGateOpen(),"longtien","phraindra","thailandGateOpen",()=>himmapanMistRuleLine(),()=>yakshaAuraRuleLine(),"godPanelU","godPanelT",'));
  assert.ok(c.includes('function waveIPrepPanel(cg){ return _nhPrepPanelB(cg,()=>mesoGateOpen(),"crossdelta","mesoamerica","mesoGateOpen",()=>echoRuleLine(LANG),()=>twinRuleLine(LANG),'));
  // bespoke variants stay verbatim
  assert.ok(c.includes("function fwPrepPanel(cg){ if(!cg) return;"));
  assert.ok(c.includes("function susanooPrepPanel(cg){ if(!cg) return;"));
  assert.ok(c.includes("function waveBPrepPanel(cg){ if(!cg) return;"));
});

test("helper semantics: mount, gate/zone branches, click offering, throws", () => {
  const src = b.match(/function _nhPrepPanelA\([\s\S]*?\n\}/)[0];
  const log = [];
  let SAVE = { zoneClear: { longtien: 1 }, bank: 500 };
  let panel = null, clickFn = null;
  const mkEl = (tag) => ({
    tag, id: "", innerHTML: "",
    after(x) { log.push("after:" + x.id); },
    appendChild(x) { log.push("append:" + x.id); },
    querySelector(sel) {
      log.push("qs:" + sel);
      return { addEventListener(ev, fn) { log.push("listen:" + ev); clickFn = fn; } };
    },
  });
  const documentStub = {
    getElementById(id) { log.push("byId:" + id); return id === "S1" ? mkEl("div") : panel; },
    createElement(tag) { log.push("create:" + tag); return mkEl(tag); },
  };
  const { _nhPrepPanelA } = new Function(
    "getSAVE", "document", "$", "persistSave", "campChanged",
    "Object.defineProperty(globalThis,'SAVE',{get:getSAVE,configurable:true});" +
    src + "\nreturn {_nhPrepPanelA};")(
    () => SAVE, documentStub,
    (id) => ({ set textContent(v) { log.push("msg:" + v); } }),
    () => log.push("persist"), (m) => log.push("camp:" + m));
  const strings = Array.from({ length: 20 }, (_, i) => "S" + i);
  // s-order: panelId, anchorId, then display strings; offering selector is one of them
  const cg = mkEl("div");
  _nhPrepPanelA(cg, () => { log.push("gate"); return false; },
    "longtien", "phraindra", "thailandGateOpen",
    () => { log.push("rule1"); return "R1"; },
    () => { log.push("rule2"); return "R2"; }, ...strings);
  assert.deepEqual(log.slice(0, 5), ["byId:S0", "create:div", "byId:S1", "after:S0", "gate"]);
  assert.ok(log.includes("rule1") && log.includes("rule2"));
  assert.ok(log.some((x) => x.startsWith("qs:")));
  // click with enough bank: deduct 200, keeper + gate prop set, persist + camp
  clickFn();
  assert.equal(SAVE.bank, 300);
  assert.equal(SAVE.keeper.phraindra, "offering");
  assert.equal(SAVE.thailandGateOpen, 1);
  assert.ok(log.includes("persist") && log.some((x) => x.startsWith("camp:")));
  // click with insufficient bank: message only, no mutation
  SAVE = { zoneClear: {}, bank: 10 };
  clickFn();
  assert.equal(SAVE.bank, 10);
  assert.ok(log.some((x) => x.startsWith("msg:")));
  // null cg returns before any DOM/gate access
  const before = log.length;
  _nhPrepPanelA(null, () => { throw new Error("unreached"); },
    "z", "k", "g", () => "", () => "", ...strings);
  assert.equal(log.length, before);
  // throwing gate propagates after mount
  panel = mkEl("div");
  assert.throws(() => _nhPrepPanelA(cg, () => { throw new Error("boom"); },
    "z", "k", "g", () => "", () => "", ...strings), /boom/);
});
