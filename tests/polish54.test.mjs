// NH-POLISH54 (2026-12-18): 73 remaining uniform Tick bodies (34 chip +
// 13+11+8 rite + 7 twin) -> _nhTickChip/_nhTickRiteA/_nhTickRiteB/
// _nhTickRiteC/_nhTickTwin; names/call sites/strings/evaluation order/
// short-circuit/try-catch verbatim, bespoke Tick variants untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const b = readFileSync(join(play, "nh-b.js"), "utf8");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const count = (s, sub) => s.split(sub).length - 1;
function fnSrc(src, name) {
  const i = src.indexOf(`function ${name}(`);
  assert.ok(i >= 0, name);
  let j = src.indexOf("{", i), depth = 0, instr = null, esc = false;
  for (let k = j; k < src.length; k++) {
    const ch = src[k];
    if (instr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === instr) instr = null; continue; }
    if (ch === "'" || ch === '"' || ch === "`") instr = ch;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return src.slice(i, k + 1);
  }
  throw new Error(name);
}

test("helpers defined once in nh-b, marker present, call counts exact", () => {
  assert.ok(b.includes("NH-POLISH54"));
  for (const h of ["_nhTickChip", "_nhTickRiteA", "_nhTickRiteB", "_nhTickRiteC", "_nhTickTwin"])
    assert.equal(count(b, `function ${h}(`), 1, h);
  assert.equal(count(b, "return _nhTickChip(dt,") + count(c, "return _nhTickChip(dt,"), 34);
  assert.equal(count(b, "return _nhTickRiteA(dt,"), 13);
  assert.equal(count(b, "return _nhTickRiteB(dt,"), 11);
  assert.equal(count(b, "return _nhTickRiteC(dt,"), 8);
  assert.equal(count(b, "return _nhTickTwin(dt,"), 7);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  // chip template (cycle chip textContent) now only in the helper
  assert.equal(count(b, 'cCh.textContent=p'), 2);
  assert.ok(b.includes("function songhai71Tick(dt){ try{ return _nhTickChip(dt,(a,b)=>songhai71TickEnemy(a,b)"));
  assert.ok(b.includes("function zapotec70Tick(dt){ try{ return _nhTickChip(dt,"));
  assert.ok(b.includes("function evenki177Tick(dt){ try{ return _nhTickRiteA(dt,"));
  assert.ok(b.includes("function tlingit188Tick(dt){ try{ return _nhTickRiteB(dt,"));
  assert.ok(b.includes("function paw196Tick(dt){ try{ return _nhTickRiteC(dt,"));
  assert.ok(b.includes("function np207Tick(dt){ try{ return _nhTickTwin(dt,"));
  assert.ok(b.includes("WAVE-207-NEZPERCE"));
  // bespoke Tick variants stay verbatim (not wrappers)
  assert.ok(b.includes("function fiji162Tick(dt){ try{"));
  assert.ok(!b.includes("function fiji162Tick(dt){ try{ return _nhTick"));
  assert.ok(b.includes("function ara200Tick(dt){ try{"));
});

test("chip semantics: gate/phase/chip text, throwing gate swallowed", () => {
  const els = {};
  const log = [];
  let open = true, phase = "warn";
  const G = { mode: "play", enemies: [{ hp: 5 }, { hp: 0 }] };
  const src = fnSrc(b, "_nhTickChip") + "\n" + fnSrc(b, "songhai71Tick") + "\nreturn {songhai71Tick};";
  const { songhai71Tick } = new Function(
    "G", "document", "fmtMul", "songhai71TickEnemy", "songhaiGateOpen71",
    "songhaiNigerPhase71", "nigerPhaseLeftS71", "nigerWarnS71", "nigerAtkMul71",
    "nigerMarkMul71", "duneStacks71", "dunePer71", "duneCap71", "duneStunS71", src)(
    G,
    { getElementById: (id) => els[id] ?? (els[id] = { style: {}, textContent: "" }) },
    (v) => "x" + v,
    (e, dt) => log.push(["tickEnemy", e.hp, dt]),
    () => open, () => phase, () => 12.34, () => 3, () => 1.3, () => 1.1,
    () => 4, () => ({ spd: 0.01, atk: 0.02 }), () => 5, () => 1.5);
  songhai71Tick(0.5);
  assert.deepEqual(log, [["tickEnemy", 5, 0.5]]);
  assert.equal(els.nigercyc71Wrap.style.display, "");
  assert.ok(els.nigercyc71Chip.textContent.includes("尼日潮預警 12.3s"));
  assert.ok(els.dunestack71Chip.textContent.includes("沙丘疊層 4/5"));
  assert.ok(els.dunestack71Chip.textContent.includes("下一層即滿"));
  phase = "calm"; songhai71Tick(0.5);
  assert.equal(els.nigercyc71Wrap.style.display, "none");
  open = false; phase = "window"; songhai71Tick(0.5);
  assert.equal(els.dunestack71Wrap.style.display, "none");
});

test("rite semantics: blast tele set, rite completes once + persist", () => {
  const els = {}; const log = [];
  const state = { blast: null, riteDone: 0, riteChannel: 1.9 };
  const enemy = { type: "khargi177", x: 10, y: 20, hp: 50, dead: false };
  const G = { mode: "play", enemies: [enemy], player: { x: 0, y: 0, hp: 80 },
    weapons: [{ key: "uniq_聖馴信物" }] };
  const SAVE = {};
  const EVENKI177 = { xuntiao177: { cooldownS: 4, beadJade: 7, blastDmg: 40 },
    xunling177: { perDmg: 0.02, perSpd: 0.01 }, rite: { channelS: 2, stunS: 3 } };
  const src = fnSrc(b, "_nhTickRiteA") + "\n" + fnSrc(b, "evenki177Tick") + "\nreturn {evenki177Tick};";
  const { evenki177Tick } = new Function(
    "G", "SAVE", "document", "persistSave", "dmgNum", "EVENKI177",
    "evenkiState177", "evenkiGateOpen177", "xuntiaoBlastTeleS177",
    "xuntiaoBlastResolve177", "evenkiXuntiaoPhase177", "xuntiaoDps177",
    "evenkiHurt177", "xuntiaoPhaseLeftS177", "xuntiaoTeleS177",
    "xunlingLayers177", "xunlingCap177", src)(
    G, SAVE,
    { getElementById: (id) => els[id] ?? (els[id] = { style: {}, textContent: "" }) },
    () => log.push("persist"), (...a) => log.push(["dmgNum", ...a]), EVENKI177,
    () => state, () => true, () => 2.5, () => log.push("resolve"),
    () => "window", () => 2.5, () => log.push("hurt"),
    () => 9.9, () => 3, () => 2, () => 5);
  evenki177Tick(0.5);
  assert.equal(state.blast.t, 2.0); // tele 2.5 set in enemy loop, same-tick countdown -0.5
  assert.equal(enemy.khargi177Cd, 4);
  assert.equal(state.riteDone, 1);
  assert.equal(SAVE.evenkiRiteDone177, 1);
  assert.equal(enemy.stunT, 3);
  assert.ok(log.includes("persist"));
  assert.ok(els.xuntiao177Chip.textContent.includes("潮窗 9.9s"));
  // second tick: blast counts down, rite does not re-grant
  log.length = 0; evenki177Tick(0.5);
  assert.equal(state.blast.t, 1.5);
  assert.ok(!log.includes("persist"));
});
