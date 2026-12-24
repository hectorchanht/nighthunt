// NH batch2 2026-12-23 (Hector): danger telegraphs, boot order, loading scene,
// combat text gating, industry conventions (save dot / offline / press feedback).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "play", "index.html"), "utf8");
const js = readFileSync(join(root, "play", "nh-c.js"), "utf8");

test("boot: title is first paint, menu never default-visible", () => {
  assert.ok(html.includes('<div class="overlay on" id="titleOverlay">'));
  assert.ok(!html.includes('<div class="overlay on" id="menuOverlay">'));
  assert.ok(html.includes('class="nh-booting"'));
  assert.match(html, /html\.nh-booting \.overlay:not\(#titleOverlay\)\{display:none!important\}/);
});
test("boot: early tap queued and replayed, no dead-click window", () => {
  assert.ok(html.includes("window.__nhBootTap"));
  assert.ok(js.includes("window.__nhReady=true"));
  assert.ok(js.includes("if(window.__nhBootTap)"));
});
test("loading scene: static jade shards + honest progress in first paint", () => {
  const shards = (html.match(/<i style="left:/g) || []).length;
  assert.ok(shards >= 18, `shards=${shards}`);
  assert.ok(html.includes('id="bootBar"') && html.includes("天降玉器・載入中"));
});
test("danger telegraphs: red fill helper, single radius constants", () => {
  assert.ok(js.includes("NH-DANGER-20261223"));
  assert.ok(js.includes("function nhDangerDisc"));
  assert.match(js, /rgba\(255,64,48/);
  for (const k of ["NH_SLAM_R=102", "NH_ERUPT_R=84", "NH_TAIL_R=130"])
    assert.ok(js.includes(k), k);
});
test("combat text: place labels gated while fighting, damage numbers fade", () => {
  assert.ok(js.includes("function nhCombatBusy"));
  assert.ok(js.includes("globalAlpha=Math.max(0,Math.min(1,(n.life||0)/0.35))"));
});
test("canvas scope: global absolute rule cannot overlay codex radar", () => {
  assert.ok(!/^      canvas\{ position:absolute/m.test(html));
  assert.ok(html.includes("#game{ position:absolute"));
});
test("conventions: save indicator, offline toast, press feedback", () => {
  assert.ok(js.includes("nhSaveDot") && js.includes("已存檔"));
  assert.ok(js.includes('addEventListener("offline"'));
  assert.match(html, /button:active\{transform/);
});
test("screen transitions fade, reduced motion respected", () => {
  assert.ok(html.includes("@keyframes nhScreenIn"));
  assert.match(html, /prefers-reduced-motion:reduce/);
});
