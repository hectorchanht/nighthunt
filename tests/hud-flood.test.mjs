// NH-P0-HUD (Hector 2026-12-16): HUD warning flood must never return.
// Invariants: (1) no per-wave generic slam fallback in shipped bytes,
// (2) exactly one shared slam warning row, (3) HUD cap governor + CSS present.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const files = ["index.html", "nh-a.js", "nh-b.js", "nh-c.js"];
const src = Object.fromEntries(files.map(f => [f, readFileSync(join(play, f), "utf8")]));
const all = files.map(f => src[f]).join("\n");
const count = (s, sub) => s.split(sub).length - 1;

test("generic slam fallback pattern is absent from shipped bytes", () => {
  assert.equal(count(all, "generic" + "Boss"), 0);
});

test("exactly one shared slam warning row", () => {
  assert.equal(count(src["index.html"], 'id="slamWarnWrap"'), 1);
  assert.equal(count(src["index.html"], 'id="slamWarnChip"'), 1);
});

test("HUD cap governor + cap CSS present", () => {
  assert.ok(src["nh-a.js"].includes("_nhHudGovern"), "governor missing");
  assert.ok(src["nh-a.js"].includes("items.length>=6"), "glyph slot cap missing");
  assert.ok(src["index.html"].includes('#hud .hud-row[id$="Wrap"]'), "text row ban missing");
  assert.ok(src["index.html"].includes('[data-nhcap="1"]{ display:none !important; }'), "cap CSS missing");
});

test("chip sync is frame-staggered off the per-frame path", () => {
  assert.ok(src["nh-a.js"].includes("h%6!==_nfFrame%6"), "stagger gate missing");
});
