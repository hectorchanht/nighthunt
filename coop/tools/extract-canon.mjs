#!/usr/bin/env node
// Pull the co-op server's numbers out of the prototype — never hand-copied.
// One owner per fact: the live prototype play/ — index.html inline scripts plus the
// play/nh-*.js bundles it loads (WEAPONS, MONSTER_CORE, MONSTER_GAME, SHOP_RULES).
// The server only reads the fields it needs; co-op tuning lives in src/rules.ts
// as printed multipliers on these base values (shared-numbers doctrine).
//
//   node tools/extract-canon.mjs          write src/canon.gen.json
//   node tools/extract-canon.mjs --check  fail (exit 1) if the prototype's numbers moved since the last extract
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import * as acorn from 'acorn';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const PLAY = here('../../play/');
const OUT = here('../src/canon.gen.json');
const WANT = ['WEAPONS', 'MONSTER_CORE', 'MONSTER_GAME', 'SHOP_RULES'];

// Every script the live page runs: inline <script> blocks of index.html, then the
// external play/*.js bundles it references by src=, in page order.
export function readPlay(dir = PLAY) {
  const html = readFileSync(dir + 'index.html', 'utf8');
  const files = [{ path: 'play/index.html', text: html }];
  const srcs = [...html.matchAll(/<script[^>]*\bsrc=["']?([^"' >]+)/g)].map((m) => m[1].replace(/^(\.\/|\/play\/)/, '').split('?')[0]);
  const local = new Set(readdirSync(dir).filter((f) => f.endsWith('.js')));
  for (const s of srcs) if (local.has(s)) files.push({ path: 'play/' + s, text: readFileSync(dir + s, 'utf8') });
  return files;
}

export function extract(input) {
  const files = typeof input === 'string' ? [{ path: 'play/index.html', text: input }] : input;
  const h = createHash('md5');
  const md5s = {};
  const codes = [];
  for (const f of files) {
    h.update(f.path + '\0' + f.text + '\0');
    md5s[f.path] = createHash('md5').update(f.text).digest('hex');
    if (f.path.endsWith('.js')) codes.push(f.text);
    else for (const m of f.text.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) codes.push(m[1]);
  }
  const md5 = h.digest('hex');
  const found = {};
  for (const code of codes) {
    if (!WANT.some((n) => code.includes(`const ${n}`))) continue;
    let ast;
    try { ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' }); } catch { continue; }
    for (const st of ast.body) {
      if (st.type !== 'VariableDeclaration') continue;
      for (const d of st.declarations) {
        const name = d.id?.name;
        if (!WANT.includes(name) || found[name]) continue;
        const ctx = vm.createContext({});
        found[name] = vm.runInContext(`(${code.slice(d.init.start, d.init.end)})`, ctx, { timeout: 2000 });
      }
    }
  }
  for (const n of WANT) if (!found[n]) throw new Error(`extract-canon: ${n} not found in ${files.map((f) => f.path).join(' + ')} — prototype changed shape`);

  const weapons = {};
  for (const [id, w] of Object.entries(found.WEAPONS)) {
    if (typeof w.dmg !== 'number' || typeof w.cd !== 'number') continue;
    weapons[id] = { name: w.name, en: w.en, glyph: w.glyph, dmg: w.dmg, cd: w.cd, price: w.price ?? 0 };
  }
  const monsters = {};
  for (const [id, c] of Object.entries(found.MONSTER_CORE)) {
    const g = found.MONSTER_GAME[id] || {};
    const b = c.base || {};
    if (typeof b.hp !== 'number') continue;
    monsters[id] = {
      name: c.name, en: c.en, element: c.element,
      hp: b.hp, dmg: b.dmg ?? 0, armor: b.armor ?? 0, jade: b.jade ?? 0, score: b.score ?? 0,
      boss: !!g.boss, behaviour: g.behaviour ?? null,
    };
  }
  const shop = { priceInflation: found.SHOP_RULES.priceInflation };
  if (typeof shop.priceInflation !== 'number') throw new Error('extract-canon: SHOP_RULES.priceInflation missing');
  return { source: files.map((f) => f.path), md5, files: md5s, shop, weapons, monsters };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const out = extract(readPlay());
  const text = JSON.stringify(out, null, 1) + '\n';
  if (process.argv.includes('--check')) {
    // Drift = the NUMBERS moved, not the bytes: play/ ships many waves a day that
    // never touch these tables; md5s stay in the file as provenance only.
    const nums = (o) => JSON.stringify({ shop: o.shop, weapons: o.weapons, monsters: o.monsters });
    let cur = null;
    try { cur = JSON.parse(readFileSync(OUT, 'utf8')); } catch {}
    if (!cur || nums(cur) !== nums(out)) {
      console.error(`drift: src/canon.gen.json numbers are stale vs play/ (md5 ${out.md5}). Run npm run extract.`);
      process.exit(1);
    }
    if (cur.md5 !== out.md5) console.log(`note: play/ bytes moved (${cur.md5} → ${out.md5}), canon numbers unchanged`);
    console.log(`drift ok: canon.gen.json = play/ ${out.md5} [${out.source.join(', ')}] (${Object.keys(out.weapons).length} weapons, ${Object.keys(out.monsters).length} monsters)`);
  } else {
    writeFileSync(OUT, text);
    console.log(`wrote src/canon.gen.json from play/ ${out.md5} [${out.source.join(', ')}]: ${Object.keys(out.weapons).length} weapons, ${Object.keys(out.monsters).length} monsters`);
  }
}
