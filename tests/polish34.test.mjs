// NH-POLISH34 (2026-12-17): 184 ContractSigned + 149 twin Other + 189
// bossMoveListHtml unit-form uniform bodies in nh-b -> 3 shared helpers
// (_nhContractSigned/_nhTwinOther/_nhBossMoveListFmt); names/call sites
// intact, 5 radius bossMove variants verbatim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const b = readFileSync(join(play, "nh-b.js"), "utf8");

test("helpers defined once, marker present, call counts exact", () => {
  assert.ok(b.includes("NH-POLISH34"));
  for (const h of ["_nhContractSigned", "_nhTwinOther", "_nhBossMoveListFmt"]) {
    assert.equal(b.split(`function ${h}(`).length - 1, 1, h);
  }
  assert.equal(b.split("return _nhContractSigned(").length - 1, 184);
  assert.equal(b.split("return _nhTwinOther(e,").length - 1, 149);
  assert.equal(b.split("return _nhBossMoveListFmt(").length - 1, 189);
});

test("uniform bodies gone, radius variants kept, sentinels intact", () => {
  assert.ok(!b.includes("const sel=(Array.isArray(selContracts))?selContracts:[]; const saved=") ||
    b.split("const sel=(Array.isArray(selContracts))").length - 1 === 1);
  assert.equal(b.split("const sel=(Array.isArray(selContracts))").length - 1, 1);
  assert.equal(b.split("G.enemies.find(x=>x&&!x.dead&&x.type===want)||null").length - 1, 1);
  // 5 radius variants verbatim + helper has no radius
  assert.equal([...b.matchAll(/function bossMoveListHtml\d+\(\)\{[^\n]*m\.radius/g)].length, 5);
  assert.ok(b.includes('function wailakiContractSigned290(){ return _nhContractSigned("liaoplain_pact290","twinliao_pact290"); }'));
  assert.ok(b.includes('function wailakiOther290(e){ return _nhTwinOther(e,"leftliao290","rightliao290"); }'));
  assert.ok(b.includes('function bossMoveListHtml290(){ return _nhBossMoveListFmt("吞漻巨人相","衛漻","衛漻／尋漻",bossMoveList290()); }'));
  assert.ok(b.includes("function bossMoveListHtml152(){"));
});

test("stub semantics: contract / twin other / boss move fmt", () => {
  const helpers = ["_nhContractSigned", "_nhTwinOther", "_nhBossMoveListFmt"].map((n) => {
    const i = b.indexOf(`function ${n}(`);
    return b.slice(i, b.indexOf("\n", i));
  }).join("\n");
  const contract = new Function("selContracts", "SAVE",
    `${helpers}\nreturn _nhContractSigned("a_pact","b_pact");`);
  assert.equal(contract([], {}), false);
  assert.equal(contract(["a_pact"], {}), true);
  assert.equal(contract(["x"], { settings: { contracts: ["b_pact"] } }), true);
  assert.equal(contract("nope", null), false);

  const other = new Function("G", "e", `${helpers}\nreturn _nhTwinOther(e,"left1","right1");`);
  assert.equal(other(null, { type: "left1" }), null);
  assert.deepEqual(other({ enemies: [{ type: "right1", dead: false, id: 1 }] }, { type: "left1" }),
    { type: "right1", dead: false, id: 1 });
  assert.equal(other({ enemies: [{ type: "right1", dead: true }] }, { type: "left1" }), null);
  assert.equal(other({ enemies: [{ type: "right1", dead: false }] }, { type: "zzz" }), null);

  const fmt = new Function("moves",
    `${helpers}\nreturn _nhBossMoveListFmt("吞漻巨人相","衛漻","衛漻／尋漻",moves);`);
  assert.equal(fmt([{ heavy: true, name: "漻裂擊", dmg: 42, unit: " 傷", gearDmg: 21, teleS: 1.5, opTeleS: 2.5, note: "錐外安全" }]),
    "<b style='color:var(--gold)'>boss 招式表</b>：吞漻巨人相 — ⚠重擊・漻裂擊 42 傷（衛漻 21 傷）・蓄力 1.5 秒（衛漻／尋漻 2.5 秒）・錐外安全。");
  assert.equal(fmt([]), "<b style='color:var(--gold)'>boss 招式表</b>：吞漻巨人相 — 。");
});
