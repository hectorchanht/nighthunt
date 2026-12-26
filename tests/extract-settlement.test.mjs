// Extraction settlement guard — playtest 2026-12-26: voluntary extraction (HP 13, wave 1)
// settled as 「獸使倒下咗…／歿於第 1 波」 because showEnd/computeNearMiss never read G.extracted.
// A player who chose to leave must not be told they died.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../play/nh-c.js', import.meta.url), 'utf8');
test('extracted run settles as extraction, not death', () => {
  assert.match(src, /if\(G\.extracted\) return \{ txt:"返營結算/);
  assert.match(src, /\$\("endTitle"\)\.textContent = G\.extracted \? "返營・滿載而歸"/);
  assert.match(src, /\$\("endKicker"\)\.textContent = G\.extracted \? "EXTRACTED — 返營結算"/);
});
