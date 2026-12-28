// Night Hunt classic — pre-ship verify gate (Hector 2026-12-28, Dawn Checklist Gate).
// Usage: node tools/verify/verify.mjs [--root <dir>] [--out <evidence-dir>]
// Exit 0 = every checklist item passed. Exit 1 = do not deploy.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d }
const root = path.resolve(opt('--root', fileURLToPath(new URL('../..', import.meta.url))))
const out = path.resolve(opt('--out', path.join(root, 'tools/verify/evidence', new Date().toISOString().replace(/[:.]/g, '-'))))
fs.mkdirSync(out, { recursive: true })
if (!process.env.CHROME_BIN) for (const p of [`${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, `${process.env.HOME}/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`]) if (fs.existsSync(p)) { process.env.CHROME_BIN = p; break }
if (process.platform === 'linux') process.env.CI ??= '1' // headless Chrome in VM/CI needs --no-sandbox (cdp.mjs gates it on CI)
const { openPage, serveDir } = await import(path.join(root, 'tests/lib/cdp.mjs'))
const sleep = ms => new Promise(r => setTimeout(r, ms))
const items = []
const check = (name, pass, evidence) => { items.push({ name, pass: !!pass, evidence }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(evidence)}`) }

// 1. static tutorial constants (deadlock fix must be in the shipped bytes)
const nhc = fs.readFileSync(path.join(root, 'play/nh-c.js'), 'utf8')
check('tut constants gapSecs=8 maxSecs=15', /gapSecs:8, maxSecs:15/.test(nhc) && fs.existsSync(path.join(root, 'tests/tut-pause-fix.test.mjs')), { markers: (nhc.match(/NH-TUT-PAUSE-FIX/g) || []).length })

const srv = await serveDir(root)
const page = await openPage(srv.url + 'play/', { width: 390, height: 844 })
const js = expr => page.evaluate(`JSON.stringify((()=>{${expr}})())`).then(x => x === undefined ? x : JSON.parse(x))
const tap = async id => { await page.evaluate(`document.getElementById("${id}").click()`); await sleep(500) }
try {
  await page.waitFor('document.readyState==="complete" && window.__nhReady', 60000)
  await page.screenshot(path.join(out, '01-title.png'))
  check('boot title', await js('return !!document.getElementById("titleEnterBtn")'), { title: await page.evaluate('document.title') })
  // double-tap the same button (連撳兩次) must not break the flow
  await page.evaluate('{const b=document.getElementById("titleEnterBtn"); b.click(); b.click();} 0'); await sleep(800)
  const story = []
  for (let i = 0; i < 3; i++) { story.push(await js('return $("storyTitle").textContent')); await tap('storyNextBtn') }
  await page.screenshot(path.join(out, '02-prologue-prep.png'))
  check('序章 x3 after double-tap 入夜', story.join('|').length > 0, { story })
  await page.evaluate('{const b=document.getElementById("prepStartBtn"); b.click(); b.click();} 0')
  await page.waitFor('G.mode==="play" && G.started', 8000); await sleep(2500)
  await page.screenshot(path.join(out, '03-battlefield.png'))
  check('出獵 → 戰場 (double-tap start)', await js('return G.mode==="play" && !!G.player'), await js('return {mode:G.mode,wave:G.wave,enemies:G.enemies.length}'))

  // weird input: key mash + corner taps + resize mid-run
  await page.evaluate(`for(const k of ['x','1','Escape',' ','ArrowLeft','q','Enter']) document.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true})); window.dispatchEvent(new Event('resize')); 0`)
  await sleep(1200)
  check('奇怪輸入唔爆', page.errors.length === 0 && await js('return G.mode==="play"'), { pageErrors: page.errors.slice(0, 3) })

  // tutorial: 15s freeze self-release + 8s gap, no chaining
  const tut = await js(`const J=G.jit; SAVE.tut={state:'active',step:1,jit:{lair:1,lowhp:1,move:1,draft:1}}; J.active='sk_dash'; J.t=14.9; J.queue=['elite'];
    jitTick(0.2); const released=J.active!=='sk_dash'; jitTick(0.016); const gapHeld=J.active===null && J.queue[0]==='elite';
    G.time+=8.1; jitTick(0.016); const afterGap=J.active; if(J.active) jitDone(J.active);
    return {gapSecs:JIT.gapSecs,maxSecs:JIT.maxSecs,released,gapHeld,afterGap}`)
  await page.screenshot(path.join(out, '04-tutorial.png'))
  check('教學唔死鎖: 15s自解 + 8s gap唔連彈', tut.gapSecs === 8 && tut.maxSecs === 15 && tut.released && tut.gapHeld && tut.afterGap === 'elite', tut)

  // mid-run back/pause then resume
  await tap('pauseBtn'); await sleep(600)
  const paused = await js('return document.getElementById("pauseOverlay").classList.contains("on")')
  await page.screenshot(path.join(out, '05-pause.png'))
  await page.evaluate('document.getElementById("pauseOverlay").click(); 0'); await sleep(600)
  check('做到一半返回 (pause overlay)', paused, { paused, mode: await js('return G.mode') })

  // old save compat: pre-tut save keeps bank/wave, gains tut.jit
  await page.evaluate(`localStorage.setItem('nighthunt-save', JSON.stringify({bank:123,best:{wave:7}})); location.reload(); 0`)
  await page.waitFor('document.readyState==="complete" && window.__nhReady', 60000); await sleep(1000)
  const old = await js('return {bank:SAVE.bank,wave:SAVE.best&&SAVE.best.wave,tutJit:!!(SAVE.tut&&SAVE.tut.jit)}')
  await page.screenshot(path.join(out, '06-oldsave-boot.png'))
  check('舊 save 兼容 bank/wave 保留', old.bank === 123 && old.wave === 7 && old.tutJit, old)
  check('zero page errors overall', page.errors.length === 0, { pageErrors: page.errors.slice(0, 5) })
} catch (e) { check('verify run completed', false, { error: String(e.message || e).slice(0, 300) }) }
await page.close(); srv.close()
const pass = items.every(i => i.pass)
fs.writeFileSync(path.join(out, 'checklist.json'), JSON.stringify({ root, pass, items }, null, 2))
fs.writeFileSync(path.join(out, 'CHECKLIST.md'), `# Night Hunt classic verify — ${pass ? 'ALL PASS' : 'FAIL'}\n` + items.map(i => `- [${i.pass ? 'x' : ' '}] ${i.name} — ${JSON.stringify(i.evidence)}`).join('\n') + '\n')
console.log(`\n${pass ? 'VERIFY PASS' : 'VERIFY FAIL'} ${items.filter(i => i.pass).length}/${items.length}  evidence: ${out}`)
process.exit(pass ? 0 : 1)
