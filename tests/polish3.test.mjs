// NH-POLISH3 (2026-12-16): per-frame DOM write-on-change, dead HUD chip JS
// deleted, feet-HP transform positioning, cached overlay check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const c = readFileSync(join(play, "nh-c.js"), "utf8");

test("write-on-change helpers present and used by skillUI/updateHUD", () => {
  assert.ok(c.includes("function _nhTxt"));
  assert.ok(c.includes("function _nhSty"));
  assert.ok(c.includes('_nhTxt($("waveText")'));
  assert.ok(c.includes('_nhSty($("dashCd"),"transform"'));
});

test("dead HUD chip JS stays deleted (DOM gone since P0)", () => {
  for (const id of ["atkChipVal", "buildChipVal", "hudSustain", "hudDefChip"])
    assert.equal(c.includes(id), false, id);
});

test("feet HP: transform positioning, seg toggle only on change", () => {
  assert.ok(c.includes("fh._nhFill!==filled"));
  assert.ok(c.includes('translate(-50%,0)'));
  assert.equal(c.includes('fh.style.left='), false);
});

test("no per-frame querySelector(.overlay.on) in faceSync path", () => {
  assert.ok(c.includes("function _nhOverlayOn"));
  const face = c.slice(c.indexOf("function faceSync()"), c.indexOf("function faceWatchdogTick"));
  assert.equal(face.includes('querySelector(".overlay.on")'), false);
});

test("refreshTimeBtns signature-guarded", () => {
  assert.ok(c.includes("refreshTimeBtns._sig===sig"));
});
