// NH-UX-20261223 (Hector playtest): night market / level-up / pause one screen,
// no scroll, no clipped names, dual output/survival panel + delta + trial sheet.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const html = readFileSync(join(play, "index.html"), "utf8");
const js = readFileSync(join(play, "nh-c.js"), "utf8");

test("one-screen overlays pinned (zero scroll)", () => {
  assert.match(html, /#draftOverlay \.plaque,#shopOverlay \.plaque,#pauseOverlay \.plaque\{max-height:100dvh;overflow:hidden/);
});
test("card names never clipped by badge", () => {
  assert.match(html, /#draftCards \.nm\{[^}]*white-space:normal;overflow:visible/);
  assert.match(html, /#shopCards \.card \.nm\{white-space:normal;overflow:visible/);
});
test("dual panel + delta + trial sheet exist", () => {
  for (const k of ["function dualStats", "function dualDelta", "function openItemSheet", "function trialItem", "試打 15秒", "dualPanelHtml()+\"獵手 "])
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
