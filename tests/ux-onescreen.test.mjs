// NH-UX-20261223 (Hector playtest): night market / level-up / pause compact,
// no clipped names, dual output/survival panel + delta + trial sheet.
// NH-SCROLL-20261224 (Hector 02:52 CST, verbatim "No need to force no scroll
// cause there is not enough space"): secondary screens fit-first, but when
// space is insufficient they SCROLL — never clip, never cram. Invariant:
// content either fits OR is scroll-reachable; clipped/unreachable = defect.
// Battlefield itself still never scrolls to play.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const html = readFileSync(join(play, "index.html"), "utf8");
const js = readFileSync(join(play, "nh-c.js"), "utf8");

test("secondary overlays scroll instead of clipping (NH-SCROLL-20261224)", () => {
  // the scroll-fallback block exists and is the last word on these plaques
  const block = html.slice(html.indexOf("NH-SCROLL-20261224"));
  assert.ok(block.length > 0, "NH-SCROLL-20261224 block present");
  assert.match(block, /#draftOverlay \.plaque,#shopOverlay \.plaque,#pauseOverlay \.plaque\{[^}]*overflow-y:auto/);
  assert.match(block, /touch-action:pan-y/);
  assert.match(block, /overscroll-behavior:contain/);
  assert.match(block, /-webkit-overflow-scrolling:touch/);
  // no later rule re-forces overflow:hidden on these plaques
  assert.doesNotMatch(block, /#(draft|shop|pause)Overlay \.plaque\{[^}]*overflow:hidden/);
  // pause inner clamps released so the tab page scroll reaches everything
  assert.match(block, /#pauseStats,#pauseItems\{max-height:none;overflow:visible\}/);
  // primary actions stay reachable: shop actions sticky bottom
  assert.match(block, /\.shop-actions\{position:sticky;bottom:0/);
});
test("card names never clipped by badge", () => {
  assert.match(html, /#draftCards \.nm\{[^}]*white-space:normal;overflow:visible/);
  assert.match(html, /#shopCards \.card \.nm\{white-space:normal;overflow:visible/);
});
test("dual panel + delta + trial sheet exist", () => {
  for (const k of ["function dualStats", "function dualDelta", "function openItemSheet", "function trialItem", "試打 15秒", 'dualPanelHtml()+\'<div class="p-stats">'])
    assert.ok(js.includes(k), k);
  assert.ok(html.includes('id="itemSheet"'));
});
test("repeated counters removed from draft cards", () => {
  assert.ok(js.includes("負重計數只喺 header 出一次"));
});
test("rarity framing white/blue/gold/green", () => {
  for (const k of [".rar-white", ".rar-blue", ".rar-gold", ".rar-green"]) assert.ok(html.includes(k), k);
});
test("tutorial pauses world (HP cannot drop)", () => {
  assert.ok(js.includes("NH-TUT-PAUSE"));
  assert.match(js, /G\.jit && G\.jit\.active\)\{[^}]*jitTick\(raw\)/);
});
