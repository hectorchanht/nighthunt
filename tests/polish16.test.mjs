// NH-POLISH16 (2026-12-17): allContracts 86-guard nested ternary (head stuck
// at 218, waves 219-345 contracts dead) -> _NH_GOD_CONTRACT_HEADS table
// (345..219 + old order verbatim incl [194,192]) + pool cache; orphan fix
// godContractsAll159 chain 157->158 (CHOCTAW158 contracts were dead).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const a = readFileSync(join(play, "nh-a.js"), "utf8");
const all = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"]
  .map((f) => readFileSync(join(play, f), "utf8")).join("\n");

const t0 = a.indexOf("const _NH_GOD_CONTRACT_HEADS=");
const seg = a.slice(t0, a.indexOf("/* WAVE-118", t0));
const heads = JSON.parse(seg.slice(seg.indexOf("["), seg.indexOf("];") + 1));

test("table: 213 heads, sentinels, unique guards, all resolve, marker", () => {
  assert.equal(heads.length, 213);
  assert.equal(heads[0], 345);
  assert.equal(heads[126], 219);
  assert.equal(heads[127], 218);
  assert.deepEqual(heads.find((h) => Array.isArray(h)), [194, 192]);
  assert.equal(heads[212], 103);
  const guards = heads.map((h) => (Array.isArray(h) ? h[0] : h));
  assert.equal(new Set(guards).size, 213);
  for (const h of heads) {
    const g = Array.isArray(h) ? h[0] : h, c = Array.isArray(h) ? h[1] : h;
    assert.ok(all.includes(`function godContractsAll${g}(`), `guard ${g}`);
    assert.ok(all.includes(`function godContractsAll${c}(`), `call ${c}`);
  }
  assert.ok(a.includes("NH-POLISH16"));
});

test("chain head gone, orphan 158 rejoined", () => {
  assert.ok(!a.includes('typeof godContractsAll218==="function"? godContractsAll218(): (('));
  assert.ok(a.includes('function godContractsAll159(){ return (typeof godContractsAll158==="function"? godContractsAll158()'));
});

test("lookup: first-defined wins, tail fallback, cache only when head resolves", () => {
  function run(defined) {
    const calls = [];
    const sandbox = { CONTRACTS: [{ id: "base" }], codexContracts: () => [{ id: "codex" }],
      godContractsAll: () => { calls.push("tail"); return [{ id: "tail" }]; } };
    for (const n of defined) sandbox["godContractsAll" + n] = () => { calls.push(n); return [{ id: "h" + n }]; };
    const fn = new Function("globalThis", "CONTRACTS", "codexContracts", "godContractsAll",
      `${seg}\nreturn allContracts;`)(sandbox, sandbox.CONTRACTS, sandbox.codexContracts, sandbox.godContractsAll);
    const o1 = fn(), o2 = fn();
    return { ids: o1.map((c) => c.id), calls, sameRef: o1 === o2 };
  }
  assert.deepEqual(run([345, 218]).ids, ["base", "codex", "h345"]);
  assert.deepEqual(run([219, 218]).ids, ["base", "codex", "h219"]);
  assert.deepEqual(run([218]).calls, [218]); // cached: head called once
  assert.equal(run([218]).sameRef, true);
  const tail = run([]);
  assert.deepEqual(tail.ids, ["base", "codex", "tail"]);
  assert.equal(tail.sameRef, false); // tail-only pool not cached
  assert.deepEqual(run([194, 192]).ids, ["base", "codex", "h192"]); // mismatch preserved
});
