import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "index.html"), "utf8");

test("Poteto budget: first download gz <= 200KB", () => {
  assert.ok(gzipSync(html, { level: 9 }).length <= 200_000);
});
test("tutorial pacing: queue + start teaches one thing", () => {
  assert.match(html, /tipQueue/); assert.match(html, /12-\(now-tipLastAt\)/);
  assert.doesNotMatch(html, /showTip\("stage","🏁 打贏 boss/);
  assert.match(html, /S\.lv>=2\|\|S\.stageT>45/);
});
test("boss gated in cave, sought by player", () => {
  assert.match(html, /S\.caveOpen=true/);
  assert.match(html, /Math\.hypot\(S\.p\.x-S\.cave\.x/);
  assert.doesNotMatch(html, /S\.stageT>60&&!S\.bossSpawned\)\{S\.bossSpawned=true/);
});
test("xp curve: first draft 25 kills, cumulative to lv6 sane", () => {
  let need = 25, cum = 0; const table = [];
  for (let lv = 1; lv < 10; lv++) { cum += need; table.push(need); need = Math.round(20 + (lv + 1) * 9 + (lv + 1) ** 2 * 0.9); }
  assert.equal(table[0], 25); assert.ok(cum > 700 && cum < 950, `cum=${cum}`);
  assert.match(html, /xpNext:25/);
});
test("icon+label HUD and elite/summoner types", () => {
  for (const m of ["⏱ 時間", "☠ 擊殺", "✨ 經驗", "summoner:{", "elite?5:1"]) assert.ok(html.includes(m), m);
});

test("seed challenge: streams, URL seed, strict+open modes", () => {
  for (const m of ["initSeed", "rngMap", "rngSpawn", "rngLoot", "rngEvent", "shareChallenge", "嚴謹挑戰", "寬鬆挑戰", "chal!=="]) assert.ok(html.includes(m), m);
  assert.match(html, /searchParams\.set\("seed",seed\)/);
});
