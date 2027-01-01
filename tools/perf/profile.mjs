#!/usr/bin/env node
// Night Hunt performance profile: one method for before and after (.planning/audits/perf-2026-12-31.md).
// node tools/perf/profile.mjs <load|eval|dense|boss|frame|heap|egress> [--root dir | --url https://…/play/] [--cpu 4] [--runs 3]
// Prints one JSON line. Run one section at a time: two at once compete for the CPU and both numbers are wrong.
import fs from 'node:fs'; import http from 'node:http'; import { createHash } from 'node:crypto'; import path from 'node:path'; import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { openPage } from '../../tests/lib/cdp.mjs'

const [section, ...rest] = process.argv.slice(2)
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : d }
const root = path.resolve(opt('root', fileURLToPath(new URL('../..', import.meta.url))))
const sleep = ms => new Promise(r => setTimeout(r, ms))
const median = a => [...a].sort((x, y) => x - y)[a.length >> 1]
const round = (x, d = 1) => +x.toFixed(d)
// Chrome DevTools "Fast 4G" preset
const FAST_4G = { offline: false, latency: 165, downloadThroughput: 9e6 * 0.9 / 8, uploadThroughput: 1.5e6 * 0.9 / 8 }

// Serves the checkout brotli-compressed at level 1: the live scripts are 4.37 MB, level 1 gives 4.44 MB, level 5 gave 3.16 MB.
function serve () {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' }
  const cache = new Map()
  return new Promise(res => { const s = http.createServer((q, r) => {
    let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'
    if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end() }
    const ext = path.extname(f), text = ext !== '.png'
    if (!cache.has(f)) { const b = fs.readFileSync(f); cache.set(f, text ? zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 1 } }) : b) }
    const body = cache.get(f)
    r.writeHead(200, { 'content-type': types[ext] || 'application/octet-stream', 'content-length': body.length, ...(text ? { 'content-encoding': 'br' } : {}) }); r.end(body)
  }).listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/play/`, close: () => s.close() })) })
}
const srv = opt('url') ? { url: opt('url'), close () {} } : await serve()

// Same dice every run, and analytics counted in the page instead of sent (a test player is not a player).
const SEED = `(()=>{ let a=20261231; Math.random=()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  window.__beacons=[]; navigator.sendBeacon=(u,b)=>{ __beacons.push([new URL(u).host,b&&(b.size||b.length)||0,Math.round(performance.now())]); return true; }; })()`

async function open ({ cpu = 1, net = null, onEvent, args } = {}) {
  const page = await openPage('about:blank', { width: 390, height: 844, onEvent, args })
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true })
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: SEED })
  await page.send('Network.setCacheDisabled', { cacheDisabled: true })
  if (net) await page.send('Network.emulateNetworkConditions', net)
  if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  return page
}
const go = (page, extra = '') => page.send('Page.navigate', { url: srv.url + extra })
// A real press: without one Chrome keeps the sound suspended and every blip pays for a refused resume()
const press = async page => { for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: 5, y: 5, button: 'left', clickCount: 1 }); await page.evaluate('AC||(AC=new AudioContext()); AC.resume(); 0'); await sleep(300) }
const ready = page => page.waitFor('document.readyState==="complete" && window.__nhReady', 90000)

// A run that never stops for a menu: huge health, no drops, no pending level-ups. Quality pinned at the top tier.
const RUN = wave => `(()=>{ qualityAuto=false; tier=0; resize(); SAVE=normalizeSave({...defaultSave(),totals:{runs:9},tut:{state:"done"}}); w2Init(); newGame(); launchRun(); hideAll(); G.mode="play"; startWave(${wave});
  window.__calm=()=>{ G.player.hp=G.player.maxHp=1e9; G.pickups=[]; G.pendingLevels=0; if(G.jit) G.jit.queue=[],G.jit.active=null; if(G.mode!=="play"){ hideAll(); G.mode="play"; } }; __calm(); })()`
const FILL = `window.__fill=()=>{ G.waveT=60; G.haunt=false; const kinds=["qiongqi","taotie","hundun","taowu"].filter(k=>ENEMIES[k]); let i=0; while(G.enemies.filter(e=>!e.dead).length<enemyCapNow()){ const a=Math.random()*6.283,r=120+Math.random()*260; const n=G.enemies.length; spawnEnemy(kinds[i++%kinds.length],G.player.x+Math.cos(a)*r,G.player.y+Math.sin(a)*r); if(G.enemies.length===n) break; const e=G.enemies[G.enemies.length-1]; e.hp=e.maxHp=1e7; } }`
const ARM = `(()=>{ for(const k of Object.keys(WEAPONS)){ if(G.weapons.length>=6) break; if(!G.weapons.some(w=>w.key===k))G.weapons.push(rollInstance({key:k,lv:1,tier:2,cd:0})); } refreshSets(); })()`

async function scene (kind) {
  const cpu = +opt('cpu', 4), secs = +opt('secs', 12), page = await open({ args: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] }) // no display limit: a headless Mac gives even a blank page ~20 fps
  await go(page); await ready(page); await page.waitFor('!!window.PIXI', 15000).catch(() => {})
  await press(page); await page.evaluate(RUN(kind === 'boss' ? 5 : 8)); await page.evaluate(ARM)
  await page.evaluate(FILL)
  await page.evaluate(kind === 'boss' ? `setInterval(()=>{ __calm(); if(G.bossRef) G.bossRef.hp=G.bossRef.maxHp; },50),0` : `setInterval(()=>{ __calm(); __fill(); },50),0`)
  if (kind === 'boss') await page.waitFor('!!(G.bossRef&&!G.bossRef.dead)', 20000)
  await sleep(2000)
  // Time inside the game's own frame, apart from the wait for the screen.
  await page.evaluate(`(()=>{ const T=window.__T={gap:[],work:[],update:0,render:0,pixi:0}; const wrap=(n,k)=>{ const f=window[n]; window[n]=function(){ const t=performance.now(); try{ return f.apply(this,arguments); } finally { T[k]+=performance.now()-t; } }; }; wrap("update","update"); wrap("render","render"); wrap("safePixiSync","pixi");
    const L=window.loop; let prev=0; window.loop=function(now){ if(prev) T.gap.push(now-prev); prev=now; const t=performance.now(); L(now); T.work.push(performance.now()-t); }; })()`)
  await page.send('Emulation.setCPUThrottlingRate', { rate: cpu }); await sleep(1500)
  await page.evaluate('for(const k of ["gap","work"]) __T[k].length=0; __T.update=__T.render=__T.pixi=0; 0')
  if (opt('cpuprofile')) { await page.send('Profiler.enable'); await page.send('Profiler.start') }
  // CPU time of the page's main thread: other programs on this machine do not count in it
  await page.send('Performance.enable', { timeDomain: 'threadTicks' })
  const task = async () => (await page.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value
  const t0 = await task(), n0 = await page.evaluate('__T.work.length'); await sleep(secs * 1000)
  const cpuMs = (await task() - t0) * 1000 / (await page.evaluate('__T.work.length') - n0)
  const r = JSON.parse(await page.evaluate(`JSON.stringify({gap:__T.gap,work:__T.work,update:__T.update,render:__T.render,pixi:__T.pixi,enemies:G.enemies.filter(e=>!e.dead).length,weapons:G.weapons.length,wave:G.wave,mode:G.mode,boss:!!G.bossRef,pixiOn:PIXI_ON,tier,dpr:DPR,sprites:PIXI_FRAME.length})`))
  let top
  if (opt('cpuprofile')) {
    top = selfTimes((await page.send('Profiler.stop')).profile, r.work.length)
  }
  const s = [...r.gap].sort((a, b) => a - b), w = [...r.work].sort((a, b) => a - b), n = r.work.length, avg = a => a.reduce((x, y) => x + y, 0) / a.length
  const errors = page.errors.slice(0, 3); await page.close()
  return { cpu, frames: n, fps: round(1000 / avg(s)), cpuMs: round(cpuMs, 2), p95gap: round(s[Math.floor(s.length * .95)]), workAvg: round(avg(w), 2), workP95: round(w[Math.floor(n * .95)], 2), update: round(r.update / n, 2), render: round(r.render / n, 2), pixi: round(r.pixi / n, 2), enemies: r.enemies, weapons: r.weapons, wave: r.wave, mode: r.mode, boss: r.boss, pixiOn: r.pixiOn, tier: r.tier, dpr: r.dpr, sprites: r.sprites, errors, top }
}

// Self time per function, the 30 largest
function selfTimes (p, frames) {
  const self = {}, byId = new Map(p.nodes.map(n => [n.id, n]))
  p.samples.forEach((id, i) => { const c = byId.get(id).callFrame, k = `${c.functionName || '(anon)'}@${c.url.split('/').pop().split('?')[0]}:${c.lineNumber + 1}`; self[k] = (self[k] || 0) + p.timeDeltas[i] })
  return Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => `${k} ${round(v / 1000 / frames, 2)}`)
}

const sections = {
  // --net off leaves only the CPU part
  // cold cache, Fast 4G, 4x CPU: navigation start → loop running and the first tap answered
  async load () {
    const out = []
    for (let i = 0; i < +opt('runs', 3); i++) {
      let bytes = 0; const page = await open({ cpu: +opt('cpu', 4), net: opt('net') === 'off' ? null : FAST_4G, onEvent: m => { if (m.method === 'Network.loadingFinished') bytes += m.params.encodedDataLength } })
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{ const tick=()=>{ if(!window.__nhReady) return requestAnimationFrame(tick); const ready=performance.now(); requestAnimationFrame(()=>{ const b=document.getElementById("titleEnterBtn"), vis=()=>document.getElementById("titleEnterBtn").getClientRects().length>0; b.click(); requestAnimationFrame(()=>{ window.__play={ready,playable:performance.now(),answered:!vis()}; }); }); }; requestAnimationFrame(tick); })()` })
      await go(page); await page.waitFor('!!window.__play', 90000)
      const r = JSON.parse(await page.evaluate(`JSON.stringify({...__play,fcp:(performance.getEntriesByName("first-contentful-paint")[0]||{}).startTime,js:performance.getEntriesByType("resource").filter(e=>/nh-[^/]*\\.js/.test(e.name)).map(e=>[e.name.split("/").pop().split("?")[0],Math.round(e.responseEnd),e.encodedBodySize])})`))
      out.push({ ...r, kb: round(bytes / 1024, 0), errors: page.errors.slice(0, 2) }); await page.close()
    }
    return { playable: round(median(out.map(x => x.playable)), 0), ready: round(median(out.map(x => x.ready)), 0), fcp: round(median(out.map(x => x.fcp || 0)), 0), kb: median(out.map(x => x.kb)), all: out.map(x => Math.round(x.playable)), answered: out.every(x => x.answered), js: out[0].js, errors: out.flatMap(x => x.errors) }
  },
  // compile and run time of each script at 4x CPU, no network limit
  async eval () {
    const ev = []; let done; const end = new Promise(r => { done = r })
    const page = await open({ cpu: +opt('cpu', 4), onEvent: m => { if (m.method === 'Tracing.dataCollected') ev.push(...m.params.value); if (m.method === 'Tracing.tracingComplete') done() } })
    if (opt('cpuprofile')) { await page.send('Profiler.enable'); await page.send('Profiler.start') }
    await page.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'v8', 'disabled-by-default-v8.compile'] } })
    await go(page); await ready(page); await sleep(500); await page.send('Tracing.end'); await end
    const out = opt('cpuprofile') ? { top: selfTimes((await page.send('Profiler.stop')).profile, 1) } : {}; await page.close()
    for (const e of ev) { const u = e.args?.data?.url || e.args?.fileName || ''; if (e.dur && /EvaluateScript|v8\.compile$/i.test(e.name)) { const k = u.split('/').pop().split('?')[0] || '(inline)'; (out[k] ||= {})[e.name] = round(((out[k] || {})[e.name] || 0) + e.dur / 1000, 0) } }
    return out
  },
  dense: () => scene('dense'),
  boss: () => scene('boss'),
  // CPU cost of one frame, from the real loop() on a fixed clock with fixed dice: the same work every time, so a busy
  // machine changes little, and equal `state` hashes prove two builds play the same game. --scene dense|boss [--off JS --on JS]
  async frame () {
    const kind = opt('scene', 'dense'), page = await open()
    // frozen before the first script: no real frame, timer or clock tick reaches the game
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__clock=1e6; performance.now=()=>__clock; Date.now=()=>1798700000000+__clock; window.requestAnimationFrame=()=>0; window.setTimeout=()=>0; window.setInterval=()=>0;` })
    await go(page); await ready(page); await page.waitFor('!!window.PIXI', 15000).catch(() => {})
    await press(page); await page.evaluate(SEED); await page.evaluate(RUN(kind === 'boss' ? 5 : 8)); await page.evaluate(ARM); await page.evaluate(FILL)
    await page.evaluate(`window.__voices=0; { const f=AC.createOscillator.bind(AC); AC.createOscillator=()=>{ __voices++; return f(); }; } window.__step=n=>{ for(let i=0;i<n;i++){ if(i%3===0){ __calm(); ${kind === 'boss' ? 'if(G.bossRef) G.bossRef.hp=G.bossRef.maxHp;' : '__fill();'} } loop(__clock+=16.7); } }; __step(300)`)
    if (opt('eval')) await page.evaluate(opt('eval'))
    await page.send('Performance.enable', { timeDomain: 'threadTicks' })
    const task = async () => (await page.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value * 1000
    if (opt('cpuprofile')) { await page.send('Profiler.enable'); await page.send('Profiler.start') }
    // --off/--on: page code that switches one change off and on; batches take turns, so both sides see the same noise
    if (opt('off')) {
      const side = { off: [], on: [] }
      for (let i = 0; i < 48; i++) { const k = i % 2 ? 'on' : 'off'; await page.evaluate(opt(k) + ';0'); const t = await task(); await page.evaluate('__step(20)'); side[k].push((await task() - t) / 20) }
      const errors = page.errors.slice(0, 3); await page.close(); const d = side.off.map((x, i) => x - side.on[i])
      return { scene: kind, offMedian: round(median(side.off), 2), onMedian: round(median(side.on), 2), offMin: round(Math.min(...side.off), 2), onMin: round(Math.min(...side.on), 2), savedMedian: round(median(d), 2), onFasterIn: `${d.filter(x => x > 0).length}/${d.length}`, errors }
    }
    const ms = [], batch = 40; for (let i = 0; i < 15; i++) { const t = await task(); await page.evaluate(`__step(${batch})`); ms.push((await task() - t) / batch) }
    const top = opt('cpuprofile') ? selfTimes((await page.send('Profiler.stop')).profile, 15 * batch) : undefined
    const st = JSON.parse(await page.evaluate(`JSON.stringify({s:[G.t,G.time,G.wave,G.jade,G.kills,G.player.x,G.player.y,G.zone,G.enemies.map(e=>[e.type,e.x,e.y,e.hp,e.dead]),(G.projs||[]).length,(G.eprojs||[]).map(b=>[b.x,b.y])],enemies:G.enemies.filter(e=>!e.dead).length,boss:!!G.bossRef,weapons:G.weapons.length,pixiOn:PIXI_ON,mode:G.mode,ac:AC.state,voicesPerFrame:Math.round(__voices/9)/100})`))
    const { s, ...info } = st, state = createHash('md5').update(JSON.stringify(s)).digest('hex').slice(0, 12), errors = page.errors.slice(0, 3); await page.close()
    if (opt('shot')) fs.writeFileSync(opt('shot'), JSON.stringify(s))
    return { scene: kind, msMin: round(Math.min(...ms), 2), msMedian: round(median(ms), 2), state, ...info, errors, top }
  },
  // 10 minutes of game time through the real loop(), collected heap at each game minute
  async heap () {
    const page = await open(); await go(page); await ready(page); await page.waitFor('!!window.PIXI', 15000).catch(() => {})
    await page.evaluate(RUN(1)); await page.evaluate('window.requestAnimationFrame=()=>0; window.__clock=performance.now(); window.__draw=0; window.render=(f=>function(){ if(__draw++%3===0) f(); })(render); 0') // every third frame draws: a 10 minute night fits in about a minute
    const mb = async () => { await page.send('HeapProfiler.collectGarbage'); return round((await page.send('Runtime.getHeapUsage')).usedSize / 1048576) }
    const mins = +opt('mins', 10), curve = [await mb()]
    for (let m = 0; m < mins; m++) { await page.evaluate('(()=>{ for(let i=0;i<1000;i++){ if(G.mode!=="play"&&G.mode!=="sweep"){ hideAll(); G.endKind=null; G.mode="play"; startWave(G.wave%14+1); } else if(G.mode==="play"&&i%4===0) __calm(); if(G.bossRef&&!G.bossRef.dead&&i%200===0){ G.bossRef.spawnGuardT=0; G.bossRef.hp=0; killEnemy(G.bossRef); } loop(__clock+=60); } })()', { timeout: 300000 }); curve.push(await mb()) }
    const r = JSON.parse(await page.evaluate('JSON.stringify({wave:G.wave,t:Math.round(G.time||G.t),texCache:pixiTexCache.size,saveKB:Math.round(JSON.stringify(SAVE).length/1024)})'))
    const errors = page.errors.slice(0, 3); await page.close(); return { startMB: curve[0], endMB: curve.at(-1), curve, ...r, errors }
  },
  // every request during load and a stretch of play; beacons are counted in the page, not sent
  async egress () {
    const req = new Map(), secs = +opt('secs', 40)
    const page = await open({ onEvent: m => { const p = m.params; if (m.method === 'Network.requestWillBeSent') req.set(p.requestId, { host: new URL(p.request.url).host, url: p.request.url, bytes: 0 }); if (m.method === 'Network.loadingFinished' && req.has(p.requestId)) req.get(p.requestId).bytes = p.encodedDataLength; if (m.method === 'Network.loadingFailed' && req.has(p.requestId)) req.get(p.requestId).blocked = p.blockedReason || p.errorText } })
    await go(page); await ready(page); await sleep(2000); const atLoad = req.size
    await page.evaluate('window.__ev={}; DA.track=(f=>(e,p)=>{ __ev[e]=(__ev[e]||0)+1; return f(e,p); })(DA.track); 0'); await page.evaluate(RUN(1)); await page.evaluate('setInterval(()=>{ G.player.hp=G.player.maxHp=1e9; },50),0'); await sleep(secs * 1000)
    const events = JSON.parse(await page.evaluate('JSON.stringify(__ev)')); const beacons = JSON.parse(await page.evaluate('JSON.stringify(__beacons)')), own = new URL(srv.url).host; await page.close()
    const hosts = {}; for (const r of req.values()) { if (!r.host) continue; const h = r.host === own ? '(own)' : r.host; const o = hosts[h] ||= { n: 0, kb: 0 }; o.n++; o.kb = round(o.kb + r.bytes / 1024); if (r.blocked) o.blocked = r.blocked }
    return { atLoad, total: req.size, secs, hosts, beacons: { n: beacons.length, bytes: beacons.reduce((a, b) => a + b[1], 0), at: beacons.map(b => b[2]) }, events }
  }
}
if (!sections[section]) { console.error('sections: ' + Object.keys(sections).join(' ')); process.exit(2) }
try { console.log(JSON.stringify({ section, url: srv.url.startsWith('http://127') ? 'local' : srv.url, load1: round((await import('node:os')).loadavg()[0]), ...await sections[section]() })) } finally { srv.close() }
process.exit(0)
