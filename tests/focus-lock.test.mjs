// Night Hunt — GAME FOCUS LOCK pin tests (NH-FOCUS-LOCK, 2026-12-07).
// Fails if the visible lock toggle, the locked pin, the round-start auto-lock, or the
// "nothing pops over the play surface mid-round" rule breaks.
//
//   node tests/focus-lock.test.mjs                       # serves this repo on a free port, tests /play/
//   TARGET=https://nighthunt.dawnstudio.app/play/ node tests/focus-lock.test.mjs   # live
//   PLAYWRIGHT=/path/to/playwright/index.mjs CHROME=/path/to/chrome  (optional overrides)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pwPath = process.env.PLAYWRIGHT || 'playwright';
const { chromium } = await import(pwPath);

let server = null, target = process.env.TARGET;
if (!target) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  target = `http://127.0.0.1:${server.address().port}/play/`;
}

const launch = { args: ['--autoplay-policy=no-user-gesture-required'] };
if (process.env.CHROME) launch.executablePath = process.env.CHROME;
const browser = await chromium.launch(launch);
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));

let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); if (!ok) failed++; };

try {
  await page.goto(target, { waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction(() => typeof newGame === 'function' && typeof launchRun === 'function' && !!document.getElementById('lockBtn'), null, { timeout: 30000 });

  // before any round: unlocked
  check('(iii) precondition: unlocked before the first round', await page.evaluate(() => !DawnGameLock.isLocked() && !document.documentElement.classList.contains('dgl-locked')));
  await page.evaluate(() => { newGame(); launchRun(); const mo = document.getElementById('menuOverlay'); if (mo) mo.classList.remove('on'); });
  await page.waitForTimeout(500);
  const btn = page.locator('#lockBtn');
  const r = await page.evaluate(() => ({ pressed: document.getElementById('lockBtn').getAttribute('aria-pressed'), cls: document.documentElement.classList.contains('dgl-locked'), live: !!(G && G.roundLive), mode: G && G.mode }));
  check('(iii) round start auto-locks (button shows locked)', r.pressed === 'true' && r.cls && r.live, JSON.stringify(r));

  // (i) toggle present, sized, icon swaps on tap
  const box = await btn.boundingBox();
  const svgBox = await page.locator('#lockBtn svg').boundingBox();
  check('(i) lock toggle visible on the game surface', !!box && await btn.isVisible());
  check('(i) hit area >= 44x44', !!box && box.width >= 44 && box.height >= 44, box && `${box.width}x${box.height}`);
  check('(i) icon >= 22px', !!svgBox && svgBox.width >= 22 && svgBox.height >= 22, svgBox && `${svgBox.width}x${svgBox.height}`);
  check('(i) toggle sits in the top corner', !!box && box.y < 120 && box.x + box.width > 390 - 120, box && `x=${box.x} y=${box.y}`);
  const s0 = await btn.evaluate(b => ({ p: b.getAttribute('aria-pressed'), icon: b.innerHTML, st: b.dataset.state }));
  await btn.tap();
  const s1 = await btn.evaluate(b => ({ p: b.getAttribute('aria-pressed'), icon: b.innerHTML, st: b.dataset.state, cls: document.documentElement.classList.contains('dgl-locked') }));
  check('(i) one tap flips the state (locked -> unlocked)', s0.p === 'true' && s1.p === 'false' && !s1.cls, `${s0.p} -> ${s1.p}`);
  check('(i) icon swaps with the state', s0.icon !== s1.icon && s0.st !== s1.st, `${s0.st} -> ${s1.st}`);

  // (iii) a manual unlock is respected until the next round start re-locks
  await page.evaluate(() => startWave(G.wave + 1));
  check('(iii) next round start re-locks after a manual unlock', (await btn.getAttribute('aria-pressed')) === 'true');
  await btn.tap(); await btn.tap();
  check('(i) tap twice returns to locked', (await btn.getAttribute('aria-pressed')) === 'true');

  // (ii) while locked the surface does not scroll / shift
  const before = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, sy: scrollY, sx: scrollX }; });
  await page.evaluate(() => { scrollTo(0, 400); document.documentElement.scrollTop = 400; document.body.scrollTop = 400; });
  await page.mouse.wheel(0, 600);
  await page.touchscreen.tap(195, 600);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 700 }] });
  for (let y = 680; y >= 200; y -= 40) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); const cs = getComputedStyle(document.body), ch = getComputedStyle(document.documentElement); return { x: r.x, y: r.y, w: r.width, h: r.height, sy: scrollY, sx: scrollX, st: document.documentElement.scrollTop + document.body.scrollTop, pos: cs.position, ob: ch.overscrollBehaviorY, ta: ch.touchAction }; });
  check('(ii) page scroll stays 0 while locked', after.sy === 0 && after.sx === 0 && after.st === 0, `scrollY=${after.sy} scrollTop=${after.st}`);
  check('(ii) stage does not shift while locked', before.x === after.x && before.y === after.y && before.w === after.w && before.h === after.h, `${JSON.stringify(before)} vs ${JSON.stringify(after)}`);
  check('(ii) locked pin CSS applied (body fixed, overscroll none, touch-action none)', after.pos === 'fixed' && after.ob === 'none' && after.ta === 'none', `${after.pos}/${after.ob}/${after.ta}`);

  // Interruption rule: nothing pops over the play surface mid-round; it all lands at round end
  const mid = await page.evaluate(async () => {
    const key = Object.keys(WEAPONS).find(k => k.indexOf('uniq_') !== 0) || Object.keys(WEAPONS)[0];
    const god = (typeof GOD_AFFIXES !== 'undefined' && GOD_AFFIXES[0]) ? GOD_AFFIXES[0].id : 'x';
    G.kills = Math.max(1, G.kills || 0);
    routeLootInstance({ key, lv: 1, tier: 1, cd: 0, stars: 1, god });       // god affix => manual decision card
    showLootCard(key);                                                        // boss loot card
    G.pendingLevels = (G.pendingLevels || 0) + 1;                             // a level-up is waiting
    await new Promise(r => setTimeout(r, 700));                              // let the loop run frames
    const lc = document.getElementById('lootChoice');
    return {
      mode: G.mode, roundLive: !!G.roundLive,
      lootChoice: !!(lc && lc.style.display === 'block'),
      lootCard: document.getElementById('lootCard').classList.contains('on'),
      draft: document.getElementById('draftOverlay').classList.contains('on'),
      anyOverlay: !!document.querySelector('.overlay.on'),
      queued: (G.lootQueue || []).length, held: !!G.bossLootHeld,
    };
  });
  check('mid-round: no loot decision card', !mid.lootChoice, JSON.stringify(mid));
  check('mid-round: no boss loot card', !mid.lootCard);
  check('mid-round: no level-up draft / overlay', !mid.draft && !mid.anyOverlay && mid.mode === 'play');
  check('mid-round: loot is queued, not lost', mid.queued >= 1 && mid.held);

  const end = await page.evaluate(async () => {
    G.enemies = []; G.pickups = []; endWave();
    const seen = new Set();
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 100));
      if (G.mode === 'ceremony') { seen.add('ceremony'); skipCeremony(); }
      const lc = document.getElementById('lootChoice');
      if (lc && lc.style.display === 'block') { seen.add('lootChoice'); resolveLootChoice('store'); }
      if (document.getElementById('draftOverlay').classList.contains('on')) { seen.add('draft'); break; }
      if (document.getElementById('shopOverlay').classList.contains('on')) { seen.add('shop'); break; }
    }
    return { seen: [...seen], locked: DawnGameLock.isLocked(), roundLive: !!G.roundLive, queued: (G.lootQueue || []).length };
  });
  check('round end: boss loot ceremony, loot card, then draft', end.seen.includes('ceremony') && end.seen.includes('lootChoice') && end.seen.includes('draft'), JSON.stringify(end));
  check('round end: lock released', end.locked === false && end.roundLive === false);

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  if (process.env.SHOT) { await page.evaluate(() => { hideAll(); G.mode = 'play'; startWave(G.wave + 1); }); await page.waitForTimeout(800); await page.screenshot({ path: process.env.SHOT }); console.log('screenshot ->', process.env.SHOT); }
} catch (e) {
  console.log('FAIL  harness error —', e && e.stack || e); failed++;
} finally {
  await browser.close();
  if (server) server.close();
}
console.log(failed ? `\n${failed} check(s) FAILED (${target})` : `\nall checks passed (${target})`);
process.exit(failed ? 1 : 0);
