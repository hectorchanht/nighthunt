// NH-TUT-PAUSE-FIX (Hector 2026-12-28): tutorial pause must never deadlock.
// Skill hints freeze the world, but their completion events live in update(),
// which never runs while frozen — so every hint needs a timeout self-release,
// taught actions must complete during pause, and hints need a play gap.
import { test } from "node:test";
import assert from "node:assert/strict";
import { playSrc } from "./lib/play-src.mjs";
const js = playSrc("nh-c.js");

test("every tutorial hint self-releases on timeout", () => {
  assert.match(js, /gapSecs:8, maxSecs:15/);
  assert.match(js, /J\.t>=JIT\.maxSecs/);
  assert.match(js, /skillJitDone\(_a\.slice\(3\)\)/);
});

test("taught dash/aegis actions complete during pause", () => {
  assert.ok(js.includes('G.jit.active==="sk_dash") skillNoteUse("dash")'));
  assert.ok(js.includes('G.jit.active==="sk_aegis") skillNoteUse("aegis")'));
});

test("hints are separated by a play gap, never chained instantly", () => {
  assert.match(js, /gapOk=\(J\.doneAt===undefined[^;]*>=JIT\.gapSecs\)/);
  assert.ok(js.includes('J.queue[0]==="lair"'), "danger hints exempt from gap");
  assert.match(js, /\(G\.time-G\.jit\.doneAt\)<JIT\.gapSecs/);
  // jitDone/skillJitDone must not activate the next queued hint immediately
  assert.doesNotMatch(js, /jitRefreshBar\(\);\s*\n\s*if\(!J\.active && J\.queue\.length\)/);
});

test("gesture lesson carousel interval is gone", () => {
  assert.ok(!js.includes("手勢 1/3"));
  assert.ok(!js.includes("gesture_swipe"));
});
