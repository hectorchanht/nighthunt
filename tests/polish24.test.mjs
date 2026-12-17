// NH-POLISH24 (2026-12-17): 33 keeper segments (kalunga..portugal) added to
// keeper table (67->100 rows; offering const read at call time, pregate
// variants, oeyama 3 rules) + 21 BreakTable lair-card segments -> table.
// izumo/ararat bespoke verbatim.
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
const rowLines = seg.slice(seg.indexOf("Object.entries({\n") + 17, seg.indexOf("\n  }));")).split("\n");
const rowIds = rowLines.map((l) => l.match(/^([A-Za-z_$][\w$]*):\[/)[1]);
const breakSeg = seg.slice(seg.indexOf("const _NH_BREAK_HTML={"), seg.indexOf("};", seg.indexOf("const _NH_BREAK_HTML={")));
const breakRows = [...breakSeg.matchAll(/"([^"]+)":\["([^"]+)","([^"]*)"\]/g)]
  .map((m) => ({ id: m[1], fn: m[2], prefix: m[3] }));

const NEW33 = ["kalunga","somali","ukraine","sweden","serer137","baganda136","france135","maasai134","llanos133","iroquois132","kazakh131","slovak130","guanche129","bhutan128","haida127","lakota126","belarus125","brazil124","dovre123","latvia122","inuit121","nart","oeyama","tartarus","swiss","dutch","swahili","england","dogon","hausa","colombia","bohemia","portugal"];

test("keeper table: 100 rows, new 33 tail, unique, sentinels", () => {
  assert.equal(rowIds.length, 100);
  assert.equal(new Set(rowIds).size, 100);
  assert.deepEqual(rowIds.slice(67), NEW33);
  assert.equal(rowIds[0], "croatia");
  assert.equal(rowIds[66], "berber");
  assert.ok(!rowIds.includes("ararat"));
});

test("break table: 21 rows, prefixes, unique, resolve", () => {
  assert.equal(breakRows.length, 21);
  assert.equal(new Set(breakRows.map((r) => r.id)).size, 21);
  assert.equal(breakRows.filter((r) => r.prefix === " ・ ").length, 13);
  assert.equal(breakRows.filter((r) => r.prefix === "<br/>　").length, 8);
  assert.equal(breakRows[0].id, "serer137");
  assert.equal(breakRows[20].id, "hausa");
  assert.ok(!breakRows.some((r) => r.id === "izumo"));
  for (const r of breakRows) assert.ok(all.includes(`function ${r.fn}(`), r.fn);
});

test("chains gone, calls + bespoke kept", () => {
  assert.ok(!c.includes('+(l.id==="kalunga"?'));
  assert.ok(!c.includes('+(l.id==="portugal"?'));
  assert.ok(!c.includes('l.id==="serer137"&&typeof sererBreakTable137'));
  assert.ok(!c.includes('l.id==="hausa"&&typeof sarkiWellBreakTable112'));
  assert.ok(c.includes("+keeperRule /* NH-POLISH23 */ +_nhBreakHtml(l.id)"));
  assert.ok(c.includes('+(l.id==="izumo"?("<br/>　"+orochiBreakTable()):"") /* NH-POLISH24 */ +_nhBossMoveHtml(l.id)'));
  assert.ok(c.includes('scaleElemName(vishapScaleNowElem())+"</b></b>"'));
});

test("runner: offering/pregate/rule-counts/order, unknown miss", () => {
  const fnNames = [...new Set([...seg.matchAll(/\b([A-Za-z_$][\w$]*GateOpen\w*|[A-Za-z_$][\w$]*RuleLine\w*)\b/g)].map((m) => m[1]))];
  const constNames = [...new Set([...seg.matchAll(/,([A-Z][A-Z0-9_]{3,}),"/g)].map((m) => m[1]))];
  assert.equal(constNames.length, 26);
  const log = [];
  const stubs = fnNames.map((n) => function (...a) {
    log.push(n + "(" + a.join(",") + ")");
    return /GateOpen/.test(n) ? true : "<" + n + ">";
  });
  const consts = constNames.map((n, i) => ({ codex: { offering: 500 + i } }));
  for (const r of breakRows) globalThis[r.fn] = () => { log.push(r.fn + "()"); return "<" + r.fn + ">"; };
  const run = new Function("LANG", ...fnNames, ...constNames,
    seg + "\nreturn {_nhKeeperRule, _nhBreakHtml};")("zh", ...stubs, ...consts);
  let checks = 0;
  for (const id of [...NEW33, "croatia", "berber", "unknownId", "constructor", "__proto__", "toString", "", "ararat"]) {
    log.length = 0;
    const out = run._nhKeeperRule(id);
    if (NEW33.includes(id) || id === "croatia" || id === "berber") {
      assert.ok(out.startsWith(" ・ <b style='color:#"), id);
      assert.ok(out.includes("守門者：") && out.includes("（現況：已開門"), id);
      assert.ok(out.endsWith("</b>"), id);
      assert.ok(log[0].includes("GateOpen"), id + " gate first " + log.join(","));
    } else {
      assert.equal(out, "", id);
      assert.equal(log.length, 0, id);
    }
    checks++;
  }
  // offering read at call time + pregate variants + rule counts
  assert.ok(run._nhKeeperRule("serer137").includes("獻納 500 玉"));
  assert.ok(run._nhKeeperRule("serer137").includes("；未開門塞雷爾系怪唔入波次池、巢主唔現身（現況："));
  assert.ok(run._nhKeeperRule("slovak130").includes("巢穴精英唔現身（現況："));
  assert.ok(run._nhKeeperRule("kalunga").includes("獻納 200 玉"));
  assert.ok(run._nhKeeperRule("kalunga").includes("；未開門巢主唔現身（現況："));
  log.length = 0; run._nhKeeperRule("oeyama");
  assert.equal(log.length, 4, "oeyama gate+3 rules " + log.join(","));
  log.length = 0; run._nhKeeperRule("portugal");
  assert.equal(log.length, 2, "portugal gate+1 rule " + log.join(","));
  for (const r of breakRows) {
    log.length = 0;
    assert.equal(run._nhBreakHtml(r.id), r.prefix + "<" + r.fn + ">", r.id);
    assert.deepEqual(log, [r.fn + "()"], r.id);
    checks++;
  }
  for (const id of ["unknownId", "constructor", "__proto__", "izumo", ""]) {
    assert.equal(run._nhBreakHtml(id), "", id);
    checks++;
  }
  delete globalThis[breakRows[0].fn];
  assert.equal(run._nhBreakHtml(breakRows[0].id), "", "missing fn");
  assert.ok(checks > 60, String(checks));
});
