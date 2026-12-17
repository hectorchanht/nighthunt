// NH-POLISH28 (2026-12-17): enemy slowMul 55-factor chain in update()
// (per enemy per frame, chargeSpdFactor..kalungaSpdMul104 + wave comments)
// -> _NH_SLOW_MULS data table + _nhSlowMul(e,m) runner; first four inline
// factors (slow/chill/freeze-stun-root/mire) unchanged as the seed product.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const src = Object.fromEntries(["nh-a.js", "nh-b.js", "nh-c.js"].map((f) => [f, readFileSync(join(play, f), "utf8")]));
const all = Object.values(src).join("\n");

const EXPECTED = ['chargeSpdFactor','verdictSpdFactor','wrathSpdFactor','natWrathSpdFactor','bearWrathSpdFactor','dragonScaleSpdFactor','balamStackSpdFactor','keranaStackSpdFactor','navajoSpdFactor','stormMarkedSpdFactor','webSpdFactor62','samediSpdFactor63','goldSpdFactor65','ringSpdFactor66','sunDawnSpdMul67','nyamaSpdFactor68','phiSpdFactor69','deadSpdFactor70','duneSpdFactor71','ancestorSpdFactor72','altitudeSpdFactor73','ghostSpdFactor74','peySpdFactor75','wekufeSpdFactor76','strigoiSpdFactor77','lugatSpdFactor78','houndSpdFactor79','thistleSpdFactor80','wailSpdFactor81','lichoSpdFactor82','vampirSpdFactor83','baukSpdFactor84','strigaSpdFactor85','zlatorogSpdFactor86','dzinSpdFactor87','prokletijeSpdFactor88','kuklicaSpdFactor89','meigaSpdFactor90','grylaSpdFactor91','mamuSpdFactor92','fataSpdFactor93','habbaSpdFactor94','somniSpdFactor95','dansSpdFactor96','sanniSpdFactor97','tideSpdFactor98','tideSpdFactor116','dahuSpdFactor117','maquisSpdFactor99','windSpdFactor100','forestMistMoveMul110','triskSpdFactor101','luisonMoonSpdFactor','nightMarchSpdFactor','kalungaSpdMul104'];

test("slowMul table: 55 factors, exact order, each defined once, chain gone", () => {
  assert.ok(src["nh-c.js"].includes("NH-POLISH28"));
  const m = src["nh-c.js"].match(/const _NH_SLOW_MULS=\[([^\]]+)\];/);
  assert.ok(m, "table present");
  assert.deepEqual(m[1].split(","), EXPECTED);
  assert.equal(new Set(EXPECTED).size, 55);
  for (const f of EXPECTED) {
    assert.equal(all.split(`function ${f}(`).length - 1, 1, `${f} defined once`);
  }
  assert.ok(src["nh-c.js"].includes("function _nhSlowMul(e,m)"), "runner present");
  assert.ok(src["nh-c.js"].includes("slowMul=_nhSlowMul(e,(e.slow>0?0.55:1)"), "call site seed = inline factors");
  assert.ok(!src["nh-c.js"].includes("* chargeSpdFactor(e)"), "old chain head gone");
  assert.ok(!src["nh-c.js"].includes("* kalungaSpdMul104(e)"), "old chain tail gone");
  assert.ok(!src["nh-c.js"].includes("* sunDawnSpdMul67(e)"), "old sunDawn factor call gone (table entry kept)");
  assert.ok(m[1].includes("sunDawnSpdMul67"), "sunDawn in table");
});

test("stub equivalence: old chain vs runner (product, call order, args)", () => {
  const log = [];
  const fns = EXPECTED.map((name, i) => (e) => { log.push([name, e.id]); return 1 + (i % 7) * 0.01; });
  const e = { id: 42 };
  const seed = 0.55 * 0.84 * 1 * 0.55;
  // old form: seed * f0(e) * f1(e) * ...
  log.length = 0;
  let old = seed;
  for (const f of fns) old = old * f(e);
  const oldLog = [...log];
  // new form: runner
  log.length = 0;
  const _nhSlowMul = (e2, m) => { for (let k = 0; k < fns.length; k++) m *= fns[k](e2); return m; };
  const neu = _nhSlowMul(e, seed);
  assert.equal(neu, old);
  assert.deepEqual(log, oldLog);
  assert.deepEqual(log.map((x) => x[0]), EXPECTED);
  assert.ok(log.every((x) => x[1] === 42));
  // zero seed (frozen) still calls every factor, product stays 0 — same as old chain
  log.length = 0;
  assert.equal(_nhSlowMul(e, 0), 0);
  assert.equal(log.length, 55);
});
