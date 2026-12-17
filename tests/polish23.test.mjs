// NH-POLISH23 (2026-12-17): 68 keeperRule lair-card segments (15 return-chain
// croatia..tamil + 53 const-chain himalaya..berber) -> 67-row data table +
// lazy Map runner; ararat bespoke tail kept verbatim as fallback.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const seg = c.slice(c.indexOf("/* NH-POLISH23:"), c.indexOf("\nfunction renderMenu(){"));
const rowLines = seg.slice(seg.indexOf("Object.entries({\n") + 17, seg.indexOf("\n  }));")).split("\n").slice(0, 67); // NH-POLISH24 appended 33 rows
const rows = rowLines.map((l) => {
  const id = l.match(/^([A-Za-z_$][\w$]*):\[/)[1];
  const tail = l.match(/,([A-Za-z_$][\w$]*),([01])(?:,([A-Za-z_$][\w$]*),([01])(?:,"([^"]*)")?)?\],?$/);
  return { id, line: l, a: tail?.[1] || null, langA: tail ? +tail[2] : null,
           b: tail?.[3] || null, langB: tail?.[4] ? +tail[4] : null, sep: tail?.[5] || null };
});

test("table: 67 rows, forms, sentinels, unique, resolve", () => {
  assert.equal(rows.length, 67);
  assert.equal(new Set(rows.map((r) => r.id)).size, 67);
  assert.equal(rows.filter((r) => r.b && r.langA === 0 && r.langB === 0).length, 49);
  assert.equal(rows.filter((r) => r.b && r.langA === 1 && r.langB === 1 && !r.sep).length, 13);
  assert.deepEqual(rows.filter((r) => r.sep).map((r) => r.id), ["blackforest"]);
  assert.deepEqual(rows.filter((r) => r.a && !r.b).map((r) => r.id), ["mistrift", "saltsea", "eclipsesea"]);
  assert.deepEqual(rows.filter((r) => !r.a).map((r) => r.id), ["izumo"]);
  assert.equal(rows[0].id, "croatia");
  assert.equal(rows[66].id, "berber");
  assert.ok(!rows.some((r) => r.id === "ararat"));
  for (const r of rows) {
    if (r.a) assert.ok(all.includes(`function ${r.a}(`), r.a);
    if (r.b) assert.ok(all.includes(`function ${r.b}(`), r.b);
  }
});

test("chain gone, runner call + ararat fallback in place, kalunga kept", () => {
  assert.ok(!c.includes('const keeperRule = l.id==="himalaya"'));
  assert.ok(!c.includes('+(l.id==="croatia"?'));
  assert.ok(c.includes('const keeperRule = _nhKeeperRule(l.id) || (l.id==="ararat" ?'));
  assert.ok(c.includes('scaleElemName(vishapScaleNowElem())+"</b></b>"'));
  assert.ok(c.includes("+keeperRule /* NH-POLISH23 */ +_nhBreakHtml(l.id)")); // NH-POLISH24: kalunga segment tabled
});

test("runner: template, order, args, unknown/inherited miss", () => {
  const fnNames = [...new Set([...seg.matchAll(/\b([A-Za-z_$][\w$]*GateOpen\w*|[A-Za-z_$][\w$]*RuleLine\w*)\b/g)].map((m) => m[1]))];
  const log = [];
  const stubs = fnNames.map((n, i) => function (...a) {
    log.push(n + "(" + a.join(",") + ")");
    return /GateOpen/.test(n) ? i % 2 === 0 : "<" + n + (a.length ? ":" + a.join(",") : "") + ">";
  });
  const constNames = [...new Set([...seg.matchAll(/,([A-Z][A-Z0-9_]{3,}),"/g)].map((m) => m[1]))];
  const consts = constNames.map(() => ({ codex: { offering: 200 } }));
  let checks = 0;
  for (const LANG of ["zh", "en"]) {
    const run = new Function("LANG", ...fnNames, ...constNames, seg + "\nreturn _nhKeeperRule;")(LANG, ...stubs, ...consts);
    for (const id of [...rows.map((r) => r.id), "unknownId", "constructor", "__proto__", "toString", "", "ararat"]) { // kalunga tabled NH-POLISH24
      log.length = 0;
      const out = run(id);
      const r = rows.find((x) => x.id === id);
      if (!r) { assert.equal(out, "", id); assert.equal(log.length, 0, id); }
      else {
        assert.ok(out.startsWith(" ・ <b style='color:#"), id);
        assert.ok(out.includes("守門者：") && out.includes("；未開門巢主唔現身（現況："), id);
        assert.ok(out.endsWith("</b>"), id);
        const expectCalls = 1 + (r.a ? 1 : 0) + (r.b ? 1 : 0);
        assert.equal(log.length, expectCalls, id + " calls " + log.join(","));
        if (r.a) assert.ok(log[1].startsWith(r.a + "(" + (r.langA ? LANG : "") + ")"), id);
        if (r.b) assert.ok(log[2].startsWith(r.b + "(" + (r.langB ? LANG : "") + ")"), id);
        if (r.sep) assert.ok(out.includes(r.sep), id);
      }
      checks++;
    }
  }
  assert.ok(checks > 140, String(checks));
});
