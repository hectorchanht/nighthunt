// NH-POLISH22 (2026-12-17): 60 codexEntries head rule-line segments
// (58 single-id + 2 multi-id, 63 ids, xiangliu..louhi, ~10.5KB if-chain
// per codex entry) -> data table + lazy Map runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const seg = c.slice(c.indexOf("/* NH-POLISH22:"), c.indexOf("/* NH-POLISH29:"));
const rowLines = seg.slice(seg.indexOf("Object.entries({\n") + 17, seg.indexOf("\n  }));")).split("\n");
const rows = rowLines.map((l) => {
  const m = l.trim().match(/^([A-Za-z_$][\w$]*):\[([A-Za-z_$][\w$]*),([01])(?:,([A-Za-z_$][\w$]*),([01])(?:,"([^"]*)")?)?\],?$/);
  assert.ok(m, l.slice(0, 100));
  return { id: m[1], a: m[2], langA: +m[3], b: m[4] || null, langB: m[5] ? +m[5] : null, sep: m[6] || null };
});

test("table: 63 rows, form breakdown, sentinels, unique, resolve", () => {
  assert.equal(rows.length, 63);
  assert.equal(new Set(rows.map((r) => r.id)).size, 63);
  assert.equal(rows.filter((r) => !r.b && r.langA === 1).length, 25); // incl. 5 multi-id expansions
  assert.equal(rows.filter((r) => !r.b && r.langA === 0).length, 20);
  assert.equal(rows.filter((r) => r.b && r.langA === 0 && r.langB === 0 && !r.sep).length, 12);
  assert.equal(rows.filter((r) => r.b && r.langA === 1 && r.langB === 1).length, 5);
  assert.deepEqual(rows.filter((r) => r.sep).map((r) => [r.id, r.sep]), [["tupa", " "]]);
  assert.equal(rows[0].id, "xiangliu");
  assert.equal(rows[62].id, "louhi");
  for (const id of ["krasue", "penanggalan", "manananggal", "nakki", "joukahainen"])
    assert.ok(rows.some((r) => r.id === id), id);
  for (const r of rows) {
    assert.ok(all.includes(`function ${r.a}(`), r.a);
    if (r.b) assert.ok(all.includes(`function ${r.b}(`), r.b);
  }
});

test("chain gone, runner call in place, mid call kept after (NH-POLISH29)", () => {
  assert.ok(!c.includes('if(k==="xiangliu") tag+=" ・ "+pollutionRuleLine(LANG)'));
  assert.ok(!c.includes('if(k==="louhi") tag+=" ・ "+songRuleLine(LANG)'));
  const call = c.indexOf("tag=_nhHeadRuleTag(tag,k); /* NH-POLISH22 */");
  const mid = c.indexOf("tag=_nhCodexMidTag(tag,k,d); /* NH-POLISH29 */");
  assert.ok(call > 0 && mid > call);
});

test("runner: order, args, separators, unknown/inherited miss vs oracle", () => {
  const log = [];
  const fnNames = [...new Set(rows.flatMap((r) => [r.a, r.b]).filter(Boolean))];
  const stubs = fnNames.map((n) => function (...a) { log.push(n + "(" + a.join(",") + ")"); return "<" + n + ">"; });
  const oracle = (tag, k, LANG) => {
    const r = rows.find((x) => x.id === k);
    if (!r) return tag;
    const call = (fn, lang) => stubs[fnNames.indexOf(fn)](...(lang ? [LANG] : []));
    tag += " ・ " + call(r.a, r.langA);
    if (r.b) tag += (r.sep || " ・ ") + call(r.b, r.langB);
    return tag;
  };
  let checks = 0;
  for (const LANG of ["zh", "en"]) {
    const run = new Function("LANG", ...fnNames, seg + "\nreturn _nhHeadRuleTag;")(LANG, ...stubs);
    const ks = [...rows.map((r) => r.id), "unknownId", "constructor", "__proto__", "toString", ""];
    for (const k of ks) for (const init of ["T", ""]) {
      log.length = 0; const a = oracle(init, k, LANG); const la = log.join(",");
      log.length = 0; const b = run(init, k); const lb = log.join(",");
      assert.equal(b, a, `${k}/${LANG}`); assert.equal(lb, la, `${k}/${LANG} order`);
      checks++;
    }
  }
  assert.ok(checks > 250, String(checks));
});
