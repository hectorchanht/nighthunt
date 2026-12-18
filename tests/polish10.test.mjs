// NH-POLISH10 (2026-12-16): 251 contact onPlayerHit hooks (e,dmg) +
// 12 projectile onPlayerHit hooks (ep.src,dmg, different shorter list)
// = data tables + cached runners. Was ~33KB typeof+call chains.
// Order/args exact, missing skipped, asymmetry preserved.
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
const contact = tableEntries("_NH_PHIT_HOOKS");
const proj = tableEntries("_NH_PHIT_PROJ_HOOKS");

test("tables: 251 contact + 12 projectile, unique, all resolve, sentinels", () => {
  assert.equal(contact.entries.length, 251);
  assert.equal(proj.entries.length, 12);
  assert.equal(contact.entries[0], "nagaCoilOnPlayerHit");
  assert.equal(contact.entries[250], "keranaStackOnGuaraniHit");
  assert.equal(proj.entries[0], "nagaCoilOnPlayerHit");
  assert.equal(proj.entries[11], "khmerCoilOnPlayerHit");
  for (const t of [contact, proj]) {
    assert.equal(new Set(t.entries).size, t.entries.length);
    for (const n of t.entries) assert.ok(all.includes(`function ${n}(`) || all.includes(`const ${n}=`), n); // NH-POLISH33 alias form
  }
});

test("call sites exact, old chains gone, gap code verbatim in place", () => {
  assert.ok(c.includes("_nhPhitRun(e,dmg);"));
  assert.ok(c.includes("_nhPhitProjRun(ep.src,dmg);"));
  assert.ok(!c.includes('if(typeof nagaCoilOnPlayerHit==="function")'));
  assert.ok(!c.includes('if(typeof keranaStackOnGuaraniHit==="function")'));
  const iContact = c.indexOf("_nhPhitRun(e,dmg);");
  const iSustain = c.indexOf("SUSTAIN: heal-on-hit-taken", iContact);
  assert.ok(iContact < iSustain && iSustain - iContact < 2000,
    "SUSTAIN block stays right after contact run");
  const iProj = c.indexOf("_nhPhitProjRun(ep.src,dmg);");
  const iRecap = c.indexOf("deathRecapRecord173", iProj);
  assert.ok(iProj < iRecap && iRecap - iProj < 600,
    "death recap stays right after projectile run");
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
  runnerCheck(contact, "_nhPhitRun", "_nhPhitFns", [eObj, 42]);
  runnerCheck(proj, "_nhPhitProjRun", "_nhPhitProjFns", [eObj, 42]);
});
