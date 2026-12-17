// NH-POLISH15 (2026-12-17): 194 bossMoveListHtml typeof-ternary chain
// segments (wailaki290..malay) -> _NH_BOSS_MOVE_HTML table + _nhBossMoveHtml
// lookup; exact: unique ids, only matching fn called, missing/unknown/
// inherited id -> "".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const t0 = c.indexOf("const _NH_BOSS_MOVE_HTML=");
const tableSrc = c.slice(t0, c.indexOf("function renderMenu(", t0));
const pairs = [...tableSrc.matchAll(/"([^"]+)":"(bossMoveListHtml\d+)"/g)]
  .map((m) => [m[1], m[2]]);

test("table: 194 unique id->fn, sentinels, all resolve, marker", () => {
  assert.equal(pairs.length, 194);
  assert.equal(new Set(pairs.map((p) => p[0])).size, 194);
  assert.equal(new Set(pairs.map((p) => p[1])).size, 194);
  assert.deepEqual(pairs[0], ["wailaki290", "bossMoveListHtml290"]);
  assert.deepEqual(pairs[193], ["malay", "bossMoveListHtml152"]);
  for (const [, fn] of pairs) assert.ok(all.includes(`function ${fn}(`), fn);
  assert.ok(c.includes("NH-POLISH15"));
  assert.equal(c.split("_nhBossMoveHtml(l.id)").length - 1, 1);
});

test("chain head gone", () => {
  assert.ok(!c.includes('(l.id==="wailaki290"&&typeof bossMoveListHtml290'));
  assert.ok(!c.includes('(l.id==="malay"&&typeof bossMoveListHtml152'));
});

test("lookup: match/missing/unknown/inherited, only matching fn called", () => {
  const calls = [];
  const sandbox = {};
  for (const [, fn] of pairs) sandbox[fn] = () => { calls.push(fn); return "<" + fn + ">"; };
  const run = new Function("globalThis", `${tableSrc}\nreturn _nhBossMoveHtml;`)(sandbox);
  assert.equal(run("wailaki290"), "<br/>\u3000<bossMoveListHtml290>");
  assert.deepEqual(calls, ["bossMoveListHtml290"]);
  assert.equal(run("malay"), "<br/>\u3000<bossMoveListHtml152>");
  assert.equal(run("unknown-xyz"), "");
  assert.equal(run("constructor"), "");
  assert.equal(run("__proto__"), "");
  assert.equal(run("toString"), "");
  // missing fn for a known id -> ""
  const run2 = new Function("globalThis", `${tableSrc}\nreturn _nhBossMoveHtml;`)({});
  assert.equal(run2("wailaki290"), "");
});
