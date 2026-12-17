// NH-POLISH20 (2026-12-17): 342 region-panel try blocks (~300KB in the
// renderMenu codex wrapper) -> _NH_REGION_PANELS table + runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const seg = c.slice(c.indexOf("/* NH-POLISH20:"), c.indexOf("{ const _renderMenuW5"));
const rowLines = seg.slice(seg.indexOf("const _NH_REGION_PANELS=[\n") + 26, seg.indexOf("\n];")).split("\n");
const S = String.raw`"(?:[^"\\]|\\.)*"`;
const rows = rowLines.map((l) => {
  let m = l.match(new RegExp(String.raw`^\[(${S}),([A-Za-z_$][\w$]*)\],?$`));
  if (m) return { panel: JSON.parse(m[1]), html: m[2] };
  m = l.match(new RegExp(
    String.raw`^\[(${S}),([A-Za-z_$][\w$]*),(${S}),(200|[A-Z][A-Z0-9_]*),(${S}),(${S}),(${S}|null),(${S}|null),(${S}),([012]),(${S}),(${S}),([01])\],?$`));
  assert.ok(m, l.slice(0, 100));
  return { panel: JSON.parse(m[1]), html: m[2], sel: JSON.parse(m[3]), amt: m[4],
    keeper: JSON.parse(m[5]), gate: JSON.parse(m[6]),
    pact: m[7] === "null" ? null : JSON.parse(m[7]),
    already: m[8] === "null" ? null : JSON.parse(m[8]),
    failPre: JSON.parse(m[9]), failKind: +m[10], failPost: JSON.parse(m[11]),
    ok: JSON.parse(m[12]), okKind: +m[13] };
});

test("table: 342 rows (56 simple + 286 offering), sentinels, unique, resolve", () => {
  assert.equal(rows.length, 342);
  assert.equal(rows.filter((r) => !r.sel).length, 56);
  const offer = rows.filter((r) => r.sel);
  assert.equal(offer.length, 286);
  assert.deepEqual([rows[0].panel, rows[0].html], ["japanPanel", "regionJapanHtml"]);
  assert.deepEqual([rows[1].panel, rows[1].html], ["northPanel", "regionNorthHtml"]);
  assert.deepEqual([rows[340].panel, rows[340].html], ["ukrainePanel", "regionUkraineHtml106"]);
  assert.deepEqual([rows[341].panel, rows[341].html], ["hordePanel", "hordePanelHtml"]);
  assert.equal(new Set(rows.map((r) => r.panel)).size, 342);
  assert.equal(new Set(rows.map((r) => r.html)).size, 342);
  for (const r of rows) assert.ok(all.includes(`function ${r.html}(`), r.html);
  assert.equal(offer.filter((r) => r.already !== null).length, 184);
  assert.equal(offer.filter((r) => r.pact !== null).length, 242);
  assert.equal(offer.filter((r) => r.amt === "200").length, 52);
  assert.equal(offer.filter((r) => r.failKind === 0).length, 3);
  assert.equal(offer.filter((r) => r.failKind === 1).length, 49);
  assert.equal(offer.filter((r) => r.failKind === 2).length, 234);
  assert.equal(offer.filter((r) => r.okKind === 1).length, 2);
  for (const r of offer) {
    assert.ok(r.sel.startsWith("[data-offering-"), r.panel);
    if (r.amt !== "200") {
      assert.ok(new RegExp(String.raw`\bconst ${r.amt}\s*=`).test(all), r.amt);
      assert.equal(r.failKind, 2, r.panel);
    }
  }
});

test("chain gone, runner call in place inside codex wrapper", () => {
  assert.ok(!c.includes('try{ const jp=$("japanPanel")'));
  assert.ok(!c.includes('try{ const cp95=$("cataloniaPanel")'));
  const call = c.indexOf("_nhRegionPanelsRun(); /* NH-POLISH20 */");
  const fusion = c.indexOf('try{ const fp=$("fusionPanel")');
  assert.ok(call > 0 && fusion > call);
});

test("runner: order, missing/throw isolation, click already/fail/success/camp", () => {
  const fake = [
    ["aPanel", () => "A"],
    ["bPanel", () => "B", "[data-offering-b]", 200, "bk", "bGate", null, null, "failB", 1, "!", "okB", 0],
    ["cPanel", () => "C", "[data-offering-c]", { codex: { offering: 300 } }, "ck", "cGate", "cPact", "alreadyC", "need", 2, "jade", "okC", 1],
    ["dPanel", () => { throw new Error("boom"); }],
    ["ePanel", () => "E"],
  ];
  function env(bank, keeper) {
    const e = { log: [], SAVE: { bank, keeper }, meta: { textContent: "" }, panels: {} };
    e.$ = (id) => {
      if (id === "metaMsg") return e.meta;
      if (id === "missingPanel") return null;
      if (!e.panels[id]) {
        const el = { html: null, btn: null,
          querySelector: (sel) => { e.log.push(["qs", id, sel]);
            el.btn = { click: null, addEventListener: (ev, fn) => { el.btn.click = fn; } };
            return el.btn; } };
        Object.defineProperty(el, "innerHTML", { set(v) { el.html = v; e.log.push(["html", id, v]); } });
        e.panels[id] = el;
      }
      return e.panels[id];
    };
    e.persistSave = () => e.log.push(["persist"]);
    e.campChanged = (m) => e.log.push(["camp", m]);
    return e;
  }
  function run(e, table) {
    const src = seg.slice(seg.indexOf("function _nhRegionPanelsRun"));
    const runner = new Function("$", "SAVE", "persistSave", "campChanged", "_NH_REGION_PANELS",
      src + "\nreturn _nhRegionPanelsRun;")(e.$, e.SAVE, e.persistSave, e.campChanged, table);
    runner();
  }
  const e = env(100, {});
  run(e, [...fake, ["missingPanel", () => "M"]]);
  // dPanel throws, ePanel still renders; order preserved
  assert.deepEqual(e.log.filter((x) => x[0] === "html").map((x) => x[1]),
    ["aPanel", "bPanel", "cPanel", "ePanel"]);
  e.panels.bPanel.btn.click(); // insufficient: failKind 1 interpolates bank
  assert.equal(e.meta.textContent, "failB100!");
  assert.equal(e.SAVE.bank, 100);
  e.SAVE.bank = 1000;
  e.panels.bPanel.btn.click();
  assert.equal(e.SAVE.bank, 800);
  assert.equal(e.SAVE.keeper.bk, "offering");
  assert.equal(e.SAVE.bGate, 1);
  assert.equal(e.meta.textContent, "okB");
  e.panels.cPanel.btn.click(); // codex amt 300, pact, campChanged success
  assert.equal(e.SAVE.bank, 500);
  assert.equal(e.SAVE.cPact, "offering");
  assert.ok(e.log.some((x) => x[0] === "camp" && x[1] === "okC"));
  e.panels.cPanel.btn.click(); // already-keeper message, no deduct
  assert.equal(e.meta.textContent, "alreadyC");
  assert.equal(e.SAVE.bank, 500);
  const e2 = env(0, {});
  run(e2, fake);
  e2.panels.cPanel.btn.click(); // failKind 2 interpolates offering amount
  assert.equal(e2.meta.textContent, "need300jade");
});
