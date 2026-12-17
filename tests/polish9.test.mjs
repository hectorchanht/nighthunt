// NH-POLISH9 (2026-12-16): 149 echo hooks (per damageEnemy hit, e,dmg) +
// 290 onKill hooks (per kill, e) = data tables + cached runners.
// Was ~65KB of typeof+call chains. Order/args exact, missing skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

function tableEntries(name) {
  const start = c.indexOf(`const ${name}=[`);
  assert.ok(start >= 0, name);
  const src = c.slice(start, c.indexOf("];", start) + 2);
  return { src, entries: [...src.matchAll(/"([^"]+)"/g)].map((m) => m[1]) };
}
const echo = tableEntries("_NH_ECHO_HOOKS");
const kill = tableEntries("_NH_KILL_HOOKS");

test("tables: 149 echo + 290 kill, unique, all resolve, sentinels", () => {
  assert.equal(echo.entries.length, 149);
  assert.equal(kill.entries.length, 290);
  assert.equal(echo.entries[0], "wailakiEcho290");
  assert.equal(echo.entries[148], "twinEcho197");
  assert.equal(kill.entries[0], "haruspexOnKill");
  assert.equal(kill.entries[289], "ukraineOnKill106");
  for (const t of [echo, kill]) {
    assert.equal(new Set(t.entries).size, t.entries.length);
    for (const n of t.entries) assert.ok(all.includes(`function ${n}(`), n);
  }
});

test("call sites exact, old chains gone, gap code verbatim in place", () => {
  assert.ok(c.includes("e.hp -= dmg; _nhEchoRun(e,dmg);"));
  assert.ok(c.includes("_nhKillRun(e);"));
  assert.ok(!c.includes('if(typeof wailakiEcho290==="function")'));
  assert.ok(!c.includes('if(typeof haruspexOnKill==="function")'));
  const iEcho = c.indexOf("_nhEchoRun(e,dmg);");
  const iGap = c.indexOf("apepContributeSelf", iEcho);
  assert.ok(iEcho < iGap && iGap - iEcho < 600, "ammit gap stays right after echo run");
  const iKill = c.indexOf("_nhKillRun(e);");
  const iMile = c.indexOf('daMilestone("first_kill")', iKill);
  assert.ok(iKill < iMile && iMile - iKill < 800, "first_kill stays right after kill run");
});

function runnerCheck(table, runnerName, cacheName, callArgs) {
  const start = c.indexOf(`let ${cacheName}=null;`);
  const src = c.slice(start, c.indexOf("\n}\n", start) + 3);
  const calls = [];
  const win = {};
  for (const n of table.entries) win[n] = (...args) => calls.push([n, args]);
  const missing = table.entries[0];
  delete win[missing];
  const run = new Function("window", `${table.src}\n${src}\nreturn ${runnerName};`)(win);
  run(...callArgs);
  assert.equal(calls.length, table.entries.length - 1);
  let ci = 0;
  for (const n of table.entries) {
    if (n === missing) continue;
    const [got, args] = calls[ci++];
    assert.equal(got, n);
    assert.deepEqual(args, callArgs, n);
  }
}

test("runners: order, args, missing skipped", () => {
  const eObj = { type: "x" };
  runnerCheck(echo, "_nhEchoRun", "_nhEchoFns", [eObj, 42]);
  runnerCheck(kill, "_nhKillRun", "_nhKillFns", [eObj]);
});
