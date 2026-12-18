// NH-POLISH40 (2026-12-18): 148 blast-state + 39 stacks-state uniform bodies
// -> 2 helpers (_nhStateBlast/_nhStateStacks); names/call sites/keys/order
// verbatim, bespoke State variants untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const b = readFileSync(join(play, "nh-b.js"), "utf8");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const count = (s, sub) => s.split(sub).length - 1;

test("helpers defined once in nh-b, marker present, call counts exact", () => {
  assert.ok(b.includes("NH-POLISH40"));
  assert.equal(count(b, "function _nhStateBlast("), 1);
  assert.equal(count(b, "function _nhStateStacks("), 1);
  assert.equal(count(c, "function _nhStateBlast("), 0);
  assert.equal(count(c, "function _nhStateStacks("), 0);
  assert.equal(count(b, 'return _nhStateBlast("'), 148);
  assert.equal(count(b, 'return _nhStateStacks("'), 37);
  assert.equal(count(c, 'return _nhStateStacks("'), 2);
});

test("uniform bodies gone, bespoke + sentinels intact", () => {
  const blast = /function \w+\(\)\{ if\(!G\) return null; if\(!G\.\w+\) G\.\w+=\{ blast:null, layers:0, riteDone:0, riteChannel:0, bursting:0, echoing:0 \}; return G\.\w+; \}/g;
  const stacks = /function \w+\(\)\{ if\(!G\) return null; if\(!G\.\w+\) G\.\w+=\{ stacks:0 \}; return G\.\w+; \}/g;
  assert.equal((b + c).match(blast), null);
  assert.equal((b + c).match(stacks), null);
  // bespoke variants keep their own bodies (extra/different fields)
  assert.ok(b.includes("kioState199"));
  assert.ok(b.includes("pole:null"));
  assert.ok(b.includes("function venomState()"));
  assert.ok(b.includes("tickAcc:0"));
  // sentinels
  assert.ok(b.includes('function wailakiState290(){return _nhStateBlast("wailaki290");}'));
  assert.ok(b.includes('function taleStackState62(){return _nhStateStacks("taleStack62");}'));
  assert.ok(c.includes('function tideStackState116(){return _nhStateStacks("tideStack116");}'));
});

test("helper semantics: null G, create exact shape/key order, identity, falsy replaced", () => {
  const helpers = b.match(/function _nhStateBlast[^\n]*\nfunction _nhStateStacks[^\n]*/)[0];
  const mk = (G) => new Function("G", helpers + "\nreturn {blast:_nhStateBlast, stacks:_nhStateStacks};")(G);
  assert.equal(mk(null).blast("k"), null);
  assert.equal(mk(undefined).stacks("k"), null);
  const G = {};
  const s = mk(G).blast("wailaki290");
  assert.deepEqual(Object.keys(s), ["blast", "layers", "riteDone", "riteChannel", "bursting", "echoing"]);
  assert.deepEqual(s, { blast: null, layers: 0, riteDone: 0, riteChannel: 0, bursting: 0, echoing: 0 });
  assert.equal(mk(G).blast("wailaki290"), s); // identity, no re-create
  const G2 = { taleStack62: 0 };
  assert.deepEqual(mk(G2).stacks("taleStack62"), { stacks: 0 }); // falsy replaced
  const pre = { pre: 1 };
  assert.equal(mk({ k: pre }).blast("k"), pre); // existing returned as-is
});
