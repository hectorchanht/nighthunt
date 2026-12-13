// Fix Simplified-only leaks in play/index.html's Chinese text, driven by the shared lint
// (@dawn-studio/zh-convert findScriptLeaks) over the zh-Hant view — no local character table.
// Japanese spans are untouched (see tests/zh-hant-view.mjs).
//   node tools/zh-hant-fix.mjs play/index.html        (needs: cd tests && npm install)
import { readFileSync, writeFileSync } from 'node:fs';
import { findScriptLeaks } from '../tests/node_modules/@dawn-studio/zh-convert/dist/index.js';
import { chineseOnly } from '../tests/zh-hant-view.mjs';
const file = process.argv[2];
if (!file) { console.error('usage: node tools/zh-hant-fix.mjs <file>'); process.exit(2); }
const src = readFileSync(file, 'utf8');
const leaks = await findScriptLeaks(chineseOnly(src), 'zh-Hant');
const out = src.split(''); const n = {};
for (const l of leaks) {
  if (out[l.index] !== l.char) throw new Error(`index drift at ${l.index}`);
  out[l.index] = l.expected; n[`${l.char}→${l.expected}`] = (n[`${l.char}→${l.expected}`] || 0) + 1;
}
writeFileSync(file, out.join(''));
console.log(`fixed ${leaks.length}`, n);
