// zh-Hant script-leak seam (todo zh-leak-nighthunt-2026-12-13).
// play/index.html is a zh-Hant page (<html lang="zh-Hant">); Simplified-only characters in its
// Chinese text are leaks. The lint is @dawn-studio/zh-convert (canon: a false positive is fixed in
// the lib, never with a local table here).
//
// Two layers, both must be clean:
//   1. visible HTML — the zh-leak-lint CLI (what the fleet sweep runs against the live page);
//   2. every Chinese string in the inline game code (names, tooltips, toasts drawn at runtime),
//      which the CLI does not see. Japanese/Korean text is out of scope and blanked first by the
//      shared view in ./zh-hant-view.mjs (体 残 黄 温 静 are correct shinjitai there).
// Fix route: node tools/zh-hant-fix.mjs play/index.html (lib-driven, same view).
//
// Run: cd tests && npm install && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { findScriptLeaks, formatScriptLeaks } from '@dawn-studio/zh-convert';
import { chineseOnly } from './zh-hant-view.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PAGE = join(here, '..', 'play', 'index.html');
const CLI = fileURLToPath(new URL('./cli.js', import.meta.resolve('@dawn-studio/zh-convert'))); // dist/index.js -> dist/cli.js

async function codeLeaks(src) { return findScriptLeaks(chineseOnly(src), 'zh-Hant'); }
function cliExit(file) {
  try { execFileSync(process.execPath, [CLI, file], { stdio: 'pipe' }); return 0; } catch (e) { return e.status; }
}

const page = readFileSync(PAGE, 'utf8');

test('page declares zh-Hant (the lint reads this)', () => {
  assert.match(page, /<html[^>]*\slang="zh-Hant"/);
});

test('visible HTML: zh-leak-lint passes on play/index.html', () => {
  assert.equal(cliExit(PAGE), 0);
});

test('inline game text: no Simplified-only character in Chinese strings', async () => {
  const leaks = await codeLeaks(page);
  assert.deepEqual(leaks, [], formatScriptLeaks(leaks, 'play/index.html'));
});

test('seeded leak FAILS both layers (泞潮 in a tooltip and in a code string)', async () => {
  const seeded = page
    .replace('<body', '<body title="泞潮 NING TIDE"')
    .replace('<script>', '<script>var __seed={zht:"泞原鏢",ja:"乗黄の残響"};');
  const dir = mkdtempSync(join(tmpdir(), 'nh-zh-leak-'));
  const f = join(dir, 'index.html');
  writeFileSync(f, seeded);
  assert.equal(cliExit(f), 1, 'CLI must exit 1 on a visible leak');
  const leaks = await codeLeaks(seeded);
  assert.ok(leaks.some(l => l.char === '泞' && l.expected === '濘'), 'code-string leak must be caught');
  assert.ok(!leaks.some(l => l.char === '黄' || l.char === '残'), 'Japanese shinjitai in ja must not be flagged');
});
