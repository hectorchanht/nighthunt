// NH-ICON/TAG/CAMP/TEXT-20261224 (Hector 02:52-02:57, verbatim rulings):
// "No need to force no scroll cause there is not enough space" /
// 「簡單tag應該放圖片左上有空間」/「唔好寫多一把武器，寫+1（遠戰武器icon）」/
// 「只要有可能用icon就不可能顯示文字」/「Too many many text, no one feel like playing games bro」/
// 空間預算：每件嘢要賺返佢佔嘅面積。
// Mechanism, not memory: this gate fails if the class regresses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "play", "index.html"), "utf8");
const js = readFileSync(join(root, "play", "nh-c.js"), "utf8");
const jsA = readFileSync(join(root, "play", "nh-a.js"), "utf8");

test("card face: +1 weapon icon, no 多一件武器 prose", () => {
  assert.ok(!js.includes('return "多一件武器'), "多一件武器 banned from card face");
  assert.match(js, /<b>\+1<\/b>'\+iconSvg\(ic,17\)/);
  assert.match(js, /d\.cls==="melee"\?"sword":"bow"/, "melee gets melee icon, ranged gets ranged");
});
test("delta pills icon+number, no 輸出/生存 label text", () => {
  assert.match(js, /f\("burst","輸出",d\.out\)\+f\("aegis","生存",d\.sur\)/);
  assert.ok(!js.includes('f("輸出",d.out)'));
});
test("tags overlay icon top-left, element icon-only", () => {
  assert.match(html, /\.tag-corner\{position:absolute;top:2px;left:2px/);
  assert.match(js, /class="tag-corner"/);
  assert.ok(!js.includes('iconSvg(ELEM_ICON[e]||"gem",12)+def.name'), "element single-char name banned");
});
test("camp default: prose/god panels behind disclosure", () => {
  assert.match(html, /body:not\(\.nh-prep-open\) #tabPage-hunt>div\[id\^="godPanel"\]/);
  assert.match(html, /body:not\(\.nh-prep-open\) #runClockPanel/);
  assert.ok(html.includes('id="prepToggle"'));
});
test("combat: no minimap legend, place labels gated whole play mode", () => {
  assert.match(html, /#mmLegend\{display:none!important\}/);
  assert.match(js, /function nhCombatBusy\(\)\{[^}]*return !!\(G&&G\.mode==="play"\)/);
  assert.ok(!js.includes('stripSay("發現巢穴：'), "discovery sentence toast banned");
  assert.ok(!js.includes('"◆ 已存檔"'), "save text banned, icon flash only");
  assert.ok(!js.includes('("波"+G.wave)'), "wave label text banned, icon+number");
});
test("emoji never icon: glyph strip maps emoji to game icons", () => {
  assert.match(jsA, /EMOJI_ICON=/);
  assert.match(jsA, /spark:'<path/);
  assert.match(jsA, /chevup:'<path/);
});
test("secondary screens scroll, never clip (NH-SCROLL-20261224)", () => {
  const block = html.slice(html.indexOf("NH-SCROLL-20261224"));
  assert.match(block, /overflow-y:auto/);
  assert.match(block, /touch-action:pan-y/);
});
