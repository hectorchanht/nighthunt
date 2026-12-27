// Series label guard — Hector 2026-11-30 (系列總名定案), first applied in ecf4611.
// Ruling: the series name comes first, the game name after: `JadeFall 系列 — 夜獵 Night Hunt`, in the
// landing title, og/twitter title, manifest name/description and README.
// Why a test: wave exports overwrite index.html + manifest.webmanifest from an older mirror and have
// silently reverted the label twice (433376c, 1ab137d; restored in d7b9103, 01d5029).
// If this is red after a wave: restore the label in the export's source mirror as well as here.
// The label changes only on a new ruling from Hector; then update LABEL and .planning/rulings.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const SERIES = 'JadeFall 系列';
const LABEL = `${SERIES} — 夜獵 Night Hunt`;
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// Every value is collected, so a second, stale tag next to the right one is caught too.
const titles = html => [...html.matchAll(/<title>([^<]*)<\/title>/g)].map(m => m[1].trim());
const metas = (html, key) => [...html.matchAll(/<meta\b[^>]*>/g)].map(m => m[0])
  .filter(t => new RegExp(`(?:property|name)="${key}"`).test(t))
  .map(t => t.match(/content="([^"]*)"/)?.[1]);

test('series label: landing <title> is series name first', () => {
  assert.deepEqual(titles(read('index.html')), [LABEL]);
});

for (const key of ['og:title', 'twitter:title']) {
  test(`series label: landing ${key} is series name first`, () => {
    assert.deepEqual(metas(read('index.html'), key), [LABEL]);
  });
}

test('series label: manifest name and description lead with the series', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, LABEL);
  assert.ok(m.description.startsWith(SERIES), `manifest description must start with "${SERIES}": ${m.description}`);
});

// README.md is the Traditional Chinese default, README.en.md the English text beside it.
for (const f of ['README.md', 'README.en.md']) {
  test(`series label: ${f} names the series and the label form`, () => {
    const md = read(f);
    assert.match(md, /^\*\*JadeFall series \(玉降系列\)\*\*/m);
    assert.ok(md.includes(`\`${LABEL}\``), `${f} must state the label form \`${LABEL}\``);
  });
}
