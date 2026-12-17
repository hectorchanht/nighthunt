// NH-POLISH17 (2026-12-17): 181 blast-telegraph draw blocks in render()
// (148 blast+lean, 33 blast-only, ~165KB/frame) -> _NH_BLAST_DRAW table +
// _nhBlastDrawRun segmented runner; kioState199 bespoke kept verbatim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const t0 = c.indexOf("const _NH_BLAST_DRAW=");
const seg = c.slice(c.indexOf("/* NH-POLISH17:"), c.indexOf("function render(", t0));
const rows = JSON.parse(seg.slice(seg.indexOf("const _NH_BLAST_DRAW=[") + 21, seg.indexOf("\n];") + 2));

test("table: 181 rows (148 lean + 33 blast-only), sentinels, unique states, all resolve", () => {
  assert.equal(rows.length, 181);
  assert.equal(rows.filter((r) => r[2]).length, 148);
  assert.equal(rows.filter((r) => !r[2]).length, 33);
  assert.equal(rows[0][0], "wailakiState290");
  assert.equal(rows[145][0], "araState200");
  assert.equal(rows[146][0], "cheState198");
  assert.equal(rows[148][0], "pawState196");
  assert.equal(rows[180][0], "thracianState164");
  assert.equal(new Set(rows.map((r) => r[0])).size, 181);
  for (const r of rows) {
    for (const idx of [0, 1, 2, 3, 4]) {
      if (r[idx]) assert.ok(all.includes(`function ${r[idx]}(`), r[idx]);
    }
    assert.ok(r[8].startsWith("⚠重擊・"), r[0]);
    assert.ok(r[9] === "s・錐外安全" || r[9] === "s・環外安全", r[0]);
  }
  assert.ok(c.includes("NH-POLISH17"));
});

test("chain gone, kio bespoke verbatim, segments in order", () => {
  assert.ok(!c.includes('if(typeof wailakiState290==="function")'));
  assert.ok(!c.includes('if(typeof thracianState164==="function")'));
  assert.ok(c.includes('if(typeof kioState199==="function")'));
  assert.ok(c.includes("sunPole199()"));
  const s1 = c.indexOf("_nhBlastDrawRun(0,146)");
  const kio = c.indexOf('if(typeof kioState199==="function")');
  const s2 = c.indexOf("_nhBlastDrawRun(146,181)");
  assert.ok(s1 > 0 && s1 < kio && kio < s2);
});

test("runner: blast+lean draw, missing state skips, phase gates lean, cache", () => {
  const log = [];
  const ctx = new Proxy({}, {
    get: (t, p) => (...a) => log.push([String(p), ...a]),
    set: (t, p, v) => { log.push([String(p) + "=", v]); return true; },
  });
  const G = { player: { x: 50, y: 60 } };
  const sandbox = {};
  for (const r of rows) {
    sandbox[r[0]] = () => ({ blast: { x: 100, y: 200, t: 1.234 } });
    sandbox[r[1]] = () => 120;
    if (r[2]) { sandbox[r[2]] = () => "tele"; sandbox[r[3]] = () => 0.5; sandbox[r[4]] = () => "↗"; }
  }
  sandbox.kioState199 = () => null;
  const run = new Function("ctx", "G", "globalThis",
    seg + "\nreturn { run: _nhBlastDrawRun, fns: () => _nhBlastFns };")(ctx, G, sandbox);
  run.run(0, 181);
  const texts = log.filter((e) => e[0] === "fillText").map((e) => e[1]);
  assert.equal(texts.length, 181 + 148);
  assert.equal(texts[0], rows[0][8] + "1.2" + rows[0][9]);
  assert.ok(texts.includes((rows[0][10] || "潮向 ") + "↗"));
  assert.ok(run.fns() && run.fns().length === 181); // all resolved -> cached
  // missing state fn: fresh runner, delete one state, its row draws nothing
  const log2 = [];
  const ctx2 = new Proxy({}, {
    get: (t, p) => (...a) => log2.push([String(p), ...a]),
    set: (t, p, v) => { log2.push([String(p) + "=", v]); return true; },
  });
  const sandbox2 = { ...sandbox };
  delete sandbox2[rows[0][0]];
  const run2 = new Function("ctx", "G", "globalThis",
    seg + "\nreturn { run: _nhBlastDrawRun, fns: () => _nhBlastFns };")(ctx2, G, sandbox2);
  run2.run(0, 1);
  assert.equal(log2.length, 0);
  assert.equal(run2.fns(), null); // not all resolve -> no cache, late join possible
});
