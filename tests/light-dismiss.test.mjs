// Popups close on a press outside them (conv-679). Real Chrome, real pointer input, 320x640 touch screen.
// NH_URL=https://… judges a deployed copy; NH_SHOTS=<dir> keeps a picture of every open popup.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { root } from './lib/play-src.mjs'
import { openPage, serveDir } from './lib/cdp.mjs'

const sleep = ms => new Promise(r => setTimeout(r, ms))
let srv, page
const js = body => page.evaluate(`JSON.stringify((()=>{${body}})()??null)`).then(JSON.parse)
before(async () => {
  srv = process.env.NH_URL ? { url: process.env.NH_URL, close () {} } : await serveDir(root)
  page = await openPage(srv.url.replace(/\/(play\/)?$/, '') + '/play/', { width: 320, height: 640 })
  await page.waitFor('document.readyState==="complete" && window.__nhReady')
}, { timeout: 90000 })
after(async () => { await page?.close(); srv?.close() })

const isOpen = id => js(`return document.getElementById("${id}").classList.contains("on")`)
const mouse = (type, p) => page.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 })
const press = async (from, to = from) => { await mouse('mousePressed', from); if (to !== from) await mouse('mouseMoved', to); await mouse('mouseReleased', to); await sleep(80) }
const tap = async p => { await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] }); await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(80) }
// a point on the shade, and a point on the box that is no control; the inside one is 12px clear of the edge, which can still settle by a pixel
const points = id => js(`const o=document.getElementById("${id}"), sheet=!o.classList.contains("overlay"); let out=null, inside=null;
  for(let y=3;y<innerHeight && !(out&&inside);y+=6) for(let x=3;x<innerWidth;x+=9){ const e=document.elementFromPoint(x,y); if(!e) continue;
    const shade=q=>sheet ? !o.contains(q) : q===o, clear=[[-12,0],[12,0],[0,-12],[0,12]].map(d=>document.elementFromPoint(x+d[0],y+d[1])).filter(Boolean);
    if(!out && shade(e) && (!sheet || clear.every(shade))) out=[x,y];
    if(!inside && !shade(e) && clear.length===4 && !clear.some(shade) && !e.closest("button,a,input,select,textarea,canvas,[data-find-idx]")) inside=[x,y]; }
  return {out, inside}`)

const RUN = 'SAVE.totals.runs=5; SAVE.tut.state="done"; SAVE.skills.unlocked=skillChainIds(); newGame(); launchRun(); hideAll(); G.mode="play";'
const LEAVE = { // popup → how it opens, and what its own close button leaves behind
  pauseOverlay: ['openPause()', 'G.mode==="play" && !document.querySelector(".overlay.on")'],
  mapOverlay: ['openMap("play")', 'G.mode==="play" && !document.querySelector(".overlay.on")'],
  pvpOverlay: ['openPvp()', 'G.mode==="menu" && $("menuOverlay").classList.contains("on")'],
  milestoneOverlay: ['hideAll(); G.mode="milestone"; $("milestoneOverlay").classList.add("on")', 'G.mode==="shop" && $("shopOverlay").classList.contains("on")'],
  prepOverlay: ['G.mode="menu"; showPrep()', 'G.mode==="menu" && $("menuOverlay").classList.contains("on")'],
  detailOverlay: ['openPause(); openConsumDetail("bloodbig")', 'G.mode==="pause" && $("pauseOverlay").classList.contains("on")'],
  itemSheet: ['openPause(); $("restartBtn2").click()', 'G.mode==="pause" && $("pauseOverlay").classList.contains("on")'],
}
const open = async (id, how) => { await js(`${RUN} ${how}; return 1`); await sleep(450); assert.equal(await isOpen(id), true, id + ' opened'); const p = await points(id); if (process.env.NH_SHOTS) await page.screenshot(`${process.env.NH_SHOTS}/${id}.png`); return p }

for (const [id, [how, left]] of Object.entries(LEAVE)) {
  test(`${id}: inside and dragged presses keep it, an outside press closes it`, async () => {
    const { out, inside } = await open(id, how)
    assert.ok(out && inside, `${id} has an outside and an inside: ${JSON.stringify({ out, inside })}`)
    await press(inside); assert.equal(await isOpen(id), true, 'inside press')
    await press(inside, out); assert.equal(await isOpen(id), true, 'drag from the box to the shade')
    await press(out, inside); assert.equal(await isOpen(id), true, 'drag from the shade to the box')
    await press(out); assert.equal(await isOpen(id), false, 'outside press')
    assert.equal(await js(`return !!(${left})`), true, 'same place its close button leads to')
    const again = await open(id, how)
    await tap(again.out); assert.equal(await isOpen(id), false, 'outside tap (touch)')
  })
}

test('a popup that just appeared under a finger is not closed by that tap', async () => {
  await js(`${RUN} G.mode="milestone"; $("milestoneOverlay").classList.add("on"); return 1`); await sleep(450)
  const { out } = await points('milestoneOverlay')
  await js('hideAll(); G.mode="milestone"; $("milestoneOverlay").classList.add("on"); return 1')
  await press(out); assert.equal(await isOpen('milestoneOverlay'), true)
})

test('a press outside a sheet does not press what lies under it', async () => {
  await open('itemSheet', LEAVE.itemSheet[0])
  const p = await js(`const r=$("resumeBtn").getBoundingClientRect(), s=$("itemSheet"); for(let y=r.top+3;y<r.bottom;y+=4) for(let x=r.left+3;x<r.right;x+=4){ const e=document.elementFromPoint(x,y); if(e && e.closest("#resumeBtn") && !s.contains(e)) return [x,y]; }
    for(const b of document.querySelectorAll("#pauseOverlay button")){ const q=b.getBoundingClientRect(), x=q.left+q.width/2, y=q.top+q.height/2, e=document.elementFromPoint(x,y); if(e && b.contains(e)){ b.addEventListener("click",()=>{ window.__under=1 }); return [x,y]; } }`)
  assert.ok(p, 'a button shows beside the sheet')
  await press(p)
  assert.equal(await isOpen('itemSheet'), false)
  assert.deepEqual(await js('return [G.mode, window.__under||0]'), ['pause', 0], 'the button under it did nothing')
})

test('the chest ceremony settles on a tap', async () => {
  await js(`${RUN} startChestCeremony({ jade: 5 }); return 1`)
  assert.equal(await isOpen('ceremonyOverlay'), true)
  if (process.env.NH_SHOTS) await page.screenshot(`${process.env.NH_SHOTS}/ceremonyOverlay.png`)
  await press((await points('ceremonyOverlay')).out)
  assert.equal(await isOpen('ceremonyOverlay'), false)
  assert.equal(await js('return G.mode'), 'play')
})

for (const id of ['titleOverlay', 'storyOverlay', 'menuOverlay', 'draftOverlay', 'shopOverlay', 'nightOverlay', 'deathOverlay', 'endOverlay']) {
  test(`${id}: must be answered, says why, and an outside press leaves it`, async () => {
    const why = await js(`${RUN} hideAll(); G.mode="menu"; const o=document.getElementById("${id}"); o.classList.add("on"); return o.dataset.mustAnswer||""`)
    assert.ok(why.split(' ').length >= 3, 'reason: ' + why)
    await sleep(450)
    if (process.env.NH_SHOTS) await page.screenshot(`${process.env.NH_SHOTS}/${id}.png`)
    const { out } = await points(id)
    if (out) await press(out)
    assert.equal(await isOpen(id), true)
  })
}

test('every overlay is either closed from outside or marked', async () => {
  const loose = await js('return [...document.querySelectorAll(".overlay")].filter(o=>!o.dataset.mustAnswer && !OUTSIDE_CLOSE[o.id] && o.id!=="ceremonyOverlay").map(o=>o.id)')
  assert.deepEqual(loose, [])
})
