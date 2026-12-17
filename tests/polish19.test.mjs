// NH-POLISH19 (2026-12-17): 184 camp god-contract cell blocks (~160KB
// mega-line in renderWave2Prep) -> _NH_CONTRACT_CELLS table + runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const seg = c.slice(c.indexOf("/* NH-POLISH19:"), c.indexOf("function renderWave2Prep(){"));
const rowLines = seg.slice(seg.indexOf("const _NH_CONTRACT_CELLS=[\n") + 27, seg.indexOf("\n];")).split("\n");
const rows = rowLines.map((l) => {
  const m = l.match(/^\[([A-Z0-9_]+_CONTRACTS),("(?:[^"\\]|\\.)*"),("(?:[^"\\]|\\.)*"),("(?:[^"\\]|\\.)*")\],?$/);
  assert.ok(m, l.slice(0, 80));
  return [m[1], JSON.parse(m[2]), JSON.parse(m[3]), JSON.parse(m[4])];
});

test("table: 184 rows, sentinels, unique, all resolve as const, pact ids distinct", () => {
  assert.equal(rows.length, 184);
  assert.equal(rows[0][0], "WAILAKI290_CONTRACTS");
  assert.equal(rows[55][0], "LUMMI345_CONTRACTS");
  assert.equal(rows[56][0], "ACHOMAWI289_CONTRACTS");
  assert.equal(rows[181][0], "THRACIAN164_CONTRACTS");
  assert.equal(rows[182][0], "PHRYGIA163_CONTRACTS");
  assert.equal(rows[183][0], "FIJI162_CONTRACTS");
  assert.equal(new Set(rows.map((r) => r[0])).size, 184);
  for (const r of rows) {
    assert.ok(all.includes(`const ${r[0]} =`) || all.includes(`const ${r[0]}=`), r[0]);
    assert.ok(r[1].startsWith("神契 — "), r[0]);
    assert.notEqual(r[2], r[3], r[0]);
    // pact ids exist in the contracts definition region
    assert.ok(all.includes(`id:"${r[2]}"`) || all.includes(`id: "${r[2]}"`), r[2]);
    assert.ok(all.includes(`id:"${r[3]}"`) || all.includes(`id: "${r[3]}"`), r[3]);
  }
});

test("chain gone, runner call in place before HELPER", () => {
  assert.ok(!c.includes('typeof WAILAKI290_CONTRACTS!=="undefined"'));
  assert.ok(!c.includes('typeof FIJI162_CONTRACTS!=="undefined"'));
  const call = c.indexOf("_nhContractCellsRun(cg,persist)");
  const helper = c.indexOf("/* HELPER — 幻影助戰 */");
  assert.ok(call > 0 && helper > call);
});

test("runner: gate, label/card order, click exclusion/max2/toggle, throw isolation", () => {
  const fakeRows = rows.map((r, i) => [
    [{ id: `a${i}`, name: `N${i}a`, wound: "W", payout: "P" },
     { id: `b${i}`, name: `N${i}b`, wound: "W", payout: "P" }],
    r[1], `a${i}`, `b${i}`,
  ]);
  function env(nights) {
    const e = { sel: [], persistN: 0, renderN: 0, children: [] };
    e.cg = { appendChild: (el) => e.children.push(el) };
    e.SAVE = { nightsCleared: nights };
    e.document = { createElement: () => ({ style: {}, textContent: "" }) };
    e.selCard = (name, sub, on) => {
      const card = { name, sub, on, click: null, addEventListener: (ev, fn) => { card.click = fn; } };
      return card;
    };
    e.renderMenu = () => { e.renderN++; };
    e.persist = () => { e.persistN++; };
    return e;
  }
  function run(e) {
    const holder = { v: e.sel };
    const src = seg.slice(seg.indexOf("function _nhContractCellsRun"))
      .replaceAll("selContracts=selContracts.filter", "H.v=H.v.filter")
      .replaceAll("selContracts.includes", "H.v.includes")
      .replaceAll("selContracts.length", "H.v.length")
      .replaceAll("selContracts.shift", "H.v.shift")
      .replaceAll("selContracts.push", "H.v.push");
    const runner = new Function("SAVE", "document", "selCard", "renderMenu", "_NH_CONTRACT_CELLS", "H",
      src + "\nreturn _nhContractCellsRun;")(e.SAVE, e.document, e.selCard, e.renderMenu, fakeRows, holder);
    runner(e.cg, e.persist);
    e.holder = holder;
  }
  const e = env(1); run(e);
  assert.equal(e.children.length, 184 * 3);
  assert.equal(e.children[0].textContent, rows[0][1]);
  assert.equal(e.children[1].name, "N0a");
  assert.equal(e.children[1].sub, "傷口：W<br/>回報：P");
  e.children[1].click(); assert.deepEqual(e.holder.v, ["a0"]);
  e.children[2].click(); assert.deepEqual(e.holder.v, ["b0"]); // mutual exclusion
  e.children[4].click(); assert.deepEqual(e.holder.v, ["b0", "a1"]);
  e.children[7].click(); assert.deepEqual(e.holder.v, ["a1", "a2"]); // max2 shift
  assert.equal(e.persistN, 4); assert.equal(e.renderN, 4);
  const e0 = env(0); run(e0); assert.equal(e0.children.length, 0);
  // throwing row does not stop later rows
  const save = fakeRows[5][0];
  fakeRows[5][0] = { forEach: () => { throw new Error("boom"); } };
  const e2 = env(1); run(e2);
  assert.equal(e2.children.length, 184 * 3 - 2);
  fakeRows[5][0] = save;
});
