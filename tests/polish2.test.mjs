// NH-POLISH2 (Hector 2026-12-16): 60 steady/120Hz, nav icon-only,
// item icons distinguishable, worn on body, lazy heavy DOM, data-driven cap.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const files = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"];
const src = Object.fromEntries(files.map(f => [f, readFileSync(join(play, f), "utf8")]));
const all = files.map(f => src[f]).join("\n");

test("lazy heavy panels + DOM shed before combat", () => {
  assert.ok(src["nh-c.js"].includes('if(menuTab==="codex") renderCodex();'));
  assert.ok(src["nh-c.js"].includes("_nhShedHeavyDom"));
});

test("60/120Hz quality governor present", () => {
  assert.ok(src["nh-c.js"].includes("_nhHzMax"));
  assert.ok(src["nh-c.js"].includes("Math.min(120"));
});

test("nav is icon-only, no text-as-icon", () => {
  assert.equal(src["index.html"].includes('class="ti">'), false);
  for (const icon of ["camp", "lantern", "person", "album", "menu"])
    assert.ok(src["index.html"].includes(`data-icon="${icon}"`), icon);
});

test("item icons: silhouette/colour/frame/hash coding", () => {
  assert.ok(src["nh-c.js"].includes("function itemIconSvg"));
  assert.ok(src["nh-c.js"].includes("NH_GLYPH_ICON"));
  assert.ok(src["nh-c.js"].includes("_nhHash"));
});

test("worn-on-body doll layers", () => {
  assert.ok(src["nh-a.js"].includes("NH-POLISH2 worn"));
  assert.ok(src["nh-a.js"].includes("_dollFam"));
});

test("per-wave Tick count does not grow (data-driven cap)", () => {
  const ticks = (all.match(/function \w+Tick\d*\(/g) || []).length;
  assert.ok(ticks <= 372, `tick count ${ticks} > 372`);
});
