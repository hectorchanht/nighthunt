// NH-POLISH18 (2026-12-17): 227 body-pill draw blocks in render() (~77KB
// per enemy per frame) -> _NH_PILL_DRAW table + _nhPillDrawRun segmented
// runner; owl telegraph, greek gaze-cone and intent141 icon kept verbatim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const seg = c.slice(c.indexOf("/* NH-POLISH18:"), c.indexOf("/* NH-POLISH17:"));
const rows = JSON.parse(seg.slice(seg.indexOf("const _NH_PILL_DRAW=[") + 20, seg.indexOf("\n];") + 2));

test("table: 227 rows, sentinels, unique, all resolve, stroke rows", () => {
  assert.equal(rows.length, 227);
  assert.equal(rows[0][0], "wailakiBodyPill290");
  assert.equal(rows[204][0], "trinidadBodyPill140");
  assert.equal(rows[205][0], "apacheBodyPill139");
  assert.equal(rows[224][0], "japan2BodyPill119");
  assert.equal(rows[225][0], "greekBodyPill118");
  assert.equal(rows[226][0], "swissBodyPill117");
  assert.equal(new Set(rows.map((r) => r[0])).size, 227);
  assert.equal(rows.filter((r) => r[5]).length, 13);
  assert.equal(rows.filter((r) => r[6]).length, 2);
  for (const r of rows) {
    assert.ok(all.includes(`function ${r[0]}(`), r[0]);
    assert.ok(r[1] === 10 || r[1] === 12, r[0]);
    assert.ok(r[4] === 14 || r[4] === 15, r[0]);
  }
  assert.ok(c.includes("NH-POLISH18"));
});

test("chain gone, bespoke kept, segments in order with gaps between", () => {
  assert.ok(!c.includes('_nhPillCall("wailakiBodyPill290",e)'));
  assert.ok(!c.includes('_nhPillCall("swissBodyPill117",e)'));
  assert.ok(c.includes('_nhPillCall("intent141",e)'));
  const s1 = c.indexOf("_nhPillDrawRun(e,0,205)");
  const owl = c.indexOf('e.type==="mochni139"', s1);
  const s2 = c.indexOf("_nhPillDrawRun(e,205,225)");
  const cone = c.indexOf("PETRIFY118.coneRange", s2);
  const s3 = c.indexOf("_nhPillDrawRun(e,225,227)");
  assert.ok(s1 > 0 && s1 < owl && owl < s2 && s2 < cone && cone < s3);
});

test("runner: call order, ctx order, stroke/lineWidth, null skips draw", () => {
  const log = [], calls = [];
  const ctx = new Proxy({}, {
    get: (t, p) => p === "measureText"
      ? (txt) => { log.push(["measureText", txt]); return { width: txt.length * 7 }; }
      : (...a) => log.push([String(p), ...a]),
    set: (t, p, v) => { log.push([String(p) + "=", v]); return true; },
  });
  const _nhPillCall = (name) => { calls.push(name); return calls.length % 2 ? "P:" + name : null; };
  const e = { x: 100, y: 200, r: 14 };
  const run = new Function("ctx", "_nhPillCall", seg + "\nreturn _nhPillDrawRun;")(ctx, _nhPillCall);
  run(e, 0, 227);
  assert.deepEqual(calls, rows.map((r) => r[0]));
  const texts = log.filter((x) => x[0] === "fillText");
  assert.equal(texts.length, 114); // odd calls return text
  assert.equal(texts[0][1], "P:wailakiBodyPill290");
  assert.equal(texts[0][2], 100);
  assert.equal(texts[0][3], 200 + 14 + rows[0][4]);
  // first drawn pill: font -> textAlign -> measure -> bg -> rect -> fg -> text
  assert.deepEqual(log.slice(0, 7).map((x) => x[0]),
    ["font=", "textAlign=", "measureText", "fillStyle=", "fillRect", "fillStyle=", "fillText"]);
  assert.equal(log[0][1], '900 10px "Noto Serif TC",serif');
  // stroke rows that drew: strokeRect present, count matches drawn stroke rows
  const drawnStroke = rows.filter((r, i) => r[5] && i % 2 === 0).length;
  assert.equal(log.filter((x) => x[0] === "strokeRect").length, drawnStroke);
});
