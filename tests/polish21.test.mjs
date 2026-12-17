// NH-POLISH21 (2026-12-17): 223 codex rule-line segments + 4 boss legends
// (~55KB typeof/indexOf chain per enemy in codexEntries) -> table + lazy map.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const seg = c.slice(c.indexOf("/* NH-POLISH21:"), c.indexOf("function codexEntries(){"));
const rowLines = seg.slice(seg.indexOf("const R=[\n") + 10, seg.indexOf("\n  ];")).split("\n");
const S = String.raw`"(?:[^"\\]|\\.)*"`;
const rows = rowLines.map((l) => {
  let m = l.match(/^\[0,([A-Za-z_$][\w$]*)\],?$/);
  if (m) return { legend: m[1] };
  m = l.match(new RegExp(String.raw`^\[([A-Z][A-Z0-9_]*_IDS),([A-Za-z_$][\w$]*),([A-Za-z_$][\w$]*)((?:,\[[^\]]*\],${S})*)\],?$`));
  assert.ok(m, l.slice(0, 100));
  const extras = [...m[4].matchAll(new RegExp(String.raw`,(\[[^\]]*\]),(${S})`, "g"))]
    .map((e) => ({ ids: JSON.parse(e[1]), text: JSON.parse(e[2]) }));
  return { ids: m[1], a: m[2], b: m[3], extras };
});

test("table: 227 rows (203 plain + 17 one-extra + 3 two-extra + 4 legend), sentinels, unique, resolve", () => {
  assert.equal(rows.length, 227);
  const idsRows = rows.filter((r) => r.ids);
  assert.equal(idsRows.length, 223);
  assert.equal(idsRows.filter((r) => r.extras.length === 0).length, 203);
  assert.equal(idsRows.filter((r) => r.extras.length === 1).length, 17);
  assert.deepEqual(idsRows.filter((r) => r.extras.length === 2).map((r) => r.ids),
    ["LAKOTA126_IDS", "BELARUS125_IDS", "BRAZIL124_IDS"]);
  assert.deepEqual(rows.map((r, i) => r.legend ? [i, r.legend] : null).filter(Boolean),
    [[198, "bossPhaseLegend148"], [205, "bossPhaseLegend142"],
     [206, "bossDangerLegend144"], [208, "intentLegend141"]]);
  assert.equal(rows[0].ids, "WAILAKI290_IDS");
  assert.equal(rows[226].ids, "NORWAY123_IDS");
  assert.equal(new Set(idsRows.map((r) => r.ids)).size, 223);
  for (const r of rows) {
    if (r.legend) { assert.ok(all.includes(`function ${r.legend}(`), r.legend); continue; }
    assert.ok(new RegExp(String.raw`\b(?:const|let|var) ${r.ids}\s*=`).test(all), r.ids);
    assert.ok(all.includes(`function ${r.a}(`), r.a);
    assert.ok(all.includes(`function ${r.b}(`), r.b);
  }
});

test("chain gone, runner call in place, LATVIA122 bespoke kept", () => {
  assert.ok(!c.includes('typeof WAILAKI290_IDS!=="undefined" && WAILAKI290_IDS.indexOf(k)>=0'));
  assert.ok(!c.includes('typeof PENNACOOK232_IDS!=="undefined"'));
  const call = c.indexOf("tag=_nhCodexRuleTag(tag,k,d); /* NH-POLISH21 */");
  const latvia = c.indexOf('typeof LATVIA122_IDS!=="undefined"');
  assert.ok(call > 0 && latvia > call);
});

test("runner: order, legends, extra-notes, shared/duplicate/unknown ids vs oracle", () => {
  // Oracle = original chain semantics rebuilt from the parsed rows.
  const log = [];
  const names = [], vals = [];
  const members = rows.map((r, i) => {
    if (r.legend) return null;
    const m = [`m${i}a`, `m${i}b`, `m${i}a`];
    for (const e of r.extras) m.push(...e.ids);
    if (i === 0 || i === 100 || i === 222) m.push("sharedId");
    return m;
  });
  rows.forEach((r, i) => {
    if (r.legend) { names.push(r.legend); vals.push(() => { log.push(r.legend); return "<" + r.legend + ">"; }); return; }
    names.push(r.ids, r.a, r.b);
    vals.push(members[i],
      () => { log.push(r.a); return "<" + r.a + ">"; },
      () => { log.push(r.b); return "<" + r.b + ">"; });
  });
  const oracle = (tag, k, d) => {
    rows.forEach((r, i) => {
      if (r.legend) {
        if (d.role === "boss_lair" || d.role === "elite" || d.role === "boss")
          tag += " ・ " + vals[names.indexOf(r.legend)]();
        return;
      }
      if (members[i].indexOf(k) >= 0) {
        tag += " ・ " + vals[names.indexOf(r.a)]() + " " + vals[names.indexOf(r.b)]();
        for (const e of r.extras) if (e.ids.indexOf(k) >= 0) tag += e.text;
      }
    });
    return tag;
  };
  const run = new Function(...names, seg + "\nreturn _nhCodexRuleTag;")(...vals);
  const ks = ["unknownId", "sharedId", "constructor", "__proto__"];
  rows.forEach((r, i) => { if (r.ids) { ks.push(`m${i}a`, `m${i}b`); for (const e of r.extras) ks.push(...e.ids); } });
  let checks = 0;
  for (const k of ks) for (const role of ["boss_lair", "elite", "boss", "npc", undefined]) {
    log.length = 0; const a = oracle("T", k, { role }); const la = log.join(",");
    log.length = 0; const b = run("T", k, { role }); const lb = log.join(",");
    assert.equal(b, a, `${k}/${role}`); assert.equal(lb, la, `${k}/${role} order`);
    checks++;
  }
  assert.ok(checks > 2400, String(checks));
});
