// Seam: the co-op server's numbers must come from every script the live play page runs.
// The prototype split its tables out of index.html into play/nh-*.js (2026-12); the old
// extractor only scanned inline scripts and its drift gate compared against a stale copy.
import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-ignore — plain ESM tool
import { extract, readPlay } from '../../tools/extract-canon.mjs';

const TABLES = {
  w: `const WEAPONS = { jade:{name:'玉',en:'Jade',glyph:'玉',dmg:7,cd:0.5,price:10} };\nconst SHOP_RULES = { priceInflation:0.1 };`,
  m: `const MONSTER_CORE = { qiongqi:{name:'窮奇',en:'Qiongqi',element:'wind',base:{hp:20,dmg:3}} };`,
  g: `const MONSTER_GAME = { qiongqi:{behaviour:'chase'} };`,
};

function fakePlay() {
  const dir = mkdtempSync(join(tmpdir(), 'nh-play-')) + '/';
  writeFileSync(dir + 'index.html', `<html><script src="/play/nh-a.js"></script><script src="./nh-b.js"></script><script>${TABLES.g}</script></html>`);
  writeFileSync(dir + 'nh-a.js', TABLES.w);
  writeFileSync(dir + 'nh-b.js', TABLES.m);
  writeFileSync(dir + 'unused.js', 'const WEAPONS = { bogus:{dmg:999,cd:1} };');
  return dir;
}

describe('extract-canon reads the split play bundles', () => {
  it('follows src= bundles (absolute and relative) plus inline scripts, ignores unreferenced js', () => {
    const files = readPlay(fakePlay());
    expect(files.map((f: { path: string }) => f.path)).toEqual(['play/index.html', 'play/nh-a.js', 'play/nh-b.js']);
    const out = extract(files);
    expect(out.weapons.jade.dmg).toBe(7);
    expect(out.weapons.bogus).toBeUndefined();
    expect(out.monsters.qiongqi).toMatchObject({ hp: 20, dmg: 3, behaviour: 'chase' });
    expect(Object.keys(out.files)).toHaveLength(3);
  });

  it('fails loudly when a table lives only in a bundle the page no longer loads', () => {
    const dir = fakePlay();
    writeFileSync(dir + 'index.html', `<html><script src="/play/nh-a.js"></script><script>${TABLES.g}</script></html>`);
    expect(() => extract(readPlay(dir))).toThrow(/MONSTER_CORE not found/);
  });

  it('the repo canon covers the live play page: every bundle it loads is hashed', () => {
    const files = readPlay();
    const out = extract(files);
    expect(out.source).toEqual(files.map((f: { path: string }) => f.path));
    expect(out.source.length).toBeGreaterThan(1);
  });
});
