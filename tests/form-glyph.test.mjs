// The first-draft lesson and the literacy panel teach a weapon form or element with the very icon the card wears (design-lint T23,
// conv-484/485: one registered glyph per meaning, no private map). Real Chrome at 320x640; NH_URL=https://… judges a deployed copy.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { openPlay } from './lib/play-page.mjs'

const FORMS = ['環繞', '地效', '脈衝', '連鎖', '斬擊', '追蹤', '投射'] // save keys: SAVE.literacy already holds them, never rename
const ELEMS = ['metal', 'wood', 'water', 'fire', 'earth', 'liao', 'rong', 'ci', 'lei', 'wuzhang'] // five elements, five fusions
let game, page, js
before(async () => { game = await openPlay(); ({ page, js } = game) }, { timeout: 90000 })
after(() => game?.close())

test('every form is taught with a real icon, and no form is lost from the save', async () => {
  const r = await js(`const d=Object.fromEntries(glyphDict().map(x=>[x.id,x.glyph])); const shape=h=>(h.match(/<svg[^>]*>(.*)<\\/svg>/)||[])[1];
    SAVE.literacy={}; const added=teachGlyphs(${JSON.stringify(FORMS)}); const kept=Object.keys(normalizeSave(JSON.parse(JSON.stringify(SAVE))).literacy);
    return {added, kept, same:${JSON.stringify(FORMS)}.map(f=>[f, !!shape(d[f]||'') && shape(d[f])===shape(iconSvg(FORM_ICON[f]))])}`)
  assert.deepEqual(r.same, FORMS.map(f => [f, true]))
  assert.equal(r.added, FORMS.length)
  assert.deepEqual(r.kept.sort(), [...FORMS].sort())
})

test('first draft: the lesson shows the same form icon as the card it explains', async () => {
  const r = await js(`SAVE.totals.runs=5; SAVE.tut.state="done"; SAVE.skills.unlocked=skillChainIds(); newGame(); launchRun(); hideAll(); G.mode="play";
    SAVE.literacy={}; SAVE.firsts={}; const key=Object.keys(WEAPONS).find(k=>weaponForm(k)==="環繞"); G.draftOffered=[{kind:"weapon",key,name:WEAPONS[key].name,col:"#fff",glyph:"",ds:""}]; openDraft();
    const shapes=q=>[...document.querySelectorAll(q)].map(s=>s.innerHTML); const want=document.createElement("div"); want.innerHTML=iconSvg(FORM_ICON["環繞"],16);
    return {want:want.firstChild.innerHTML, lesson:shapes("#draftLesson .gchip svg"), card:shapes("#draftCards .gchip svg"), text:document.getElementById("draftLesson").textContent}`)
  assert.ok(r.lesson.includes(r.want), 'the lesson draws the form icon')
  assert.ok(r.card.includes(r.want), 'the card wears the same icon')
  if (process.env.NH_SHOTS) await page.screenshot(`${process.env.NH_SHOTS}/form-lesson.png`)
})

test('every element, fusions included, has its own drawn icon and the dictionary teaches it', async () => {
  const r = await js(`const d=Object.fromEntries(glyphDict().map(x=>[x.id,x.glyph])); const shape=h=>(h.match(/<svg[^>]*>(.*)<\\/svg>/)||[])[1];
    return {ids:[...Object.keys(ELEMENTS),...Object.keys(FUSION_ELEMENTS)], shapes:${JSON.stringify(ELEMS)}.map(e=>ELEM_ICON[e]&&shape(iconSvg(ELEM_ICON[e]))||null), taught:${JSON.stringify(ELEMS)}.map(e=>shape(d[e]||'')||null), gem:shape(iconSvg("gem"))}`)
  assert.deepEqual(r.ids, ELEMS, 'a new element needs a registered icon and a row here')
  assert.ok(r.shapes.every(Boolean), 'every element id points at a real icon')
  assert.equal(new Set([...r.shapes, r.gem]).size, ELEMS.length + 1, 'no two elements share a mark, none falls back to the jade shard')
  assert.deepEqual(r.taught, r.shapes)
})

test('first draft: for every element the lesson shows exactly the marks on the card', async () => {
  for (const e of ELEMS) {
    const r = await js(`SAVE.totals.runs=5; SAVE.tut.state="done"; SAVE.skills.unlocked=skillChainIds(); newGame(); launchRun(); hideAll(); G.mode="play";
      SAVE.literacy={}; SAVE.firsts={}; const key=FUSION_WEAPON_OF_ELEM[${JSON.stringify(e)}]||Object.keys(WEAPONS).find(k=>effElement(k)===${JSON.stringify(e)}); if(!key) return null;
      G.draftOffered=[{kind:"weapon",key,name:WEAPONS[key].name,col:"#fff",glyph:"",ds:""}]; openDraft();
      const marks=q=>[...document.querySelectorAll(q)].map(c=>{const s=c.querySelector("svg"); return s?s.innerHTML:"text:"+c.textContent}).sort();
      const want=document.createElement("div"); want.innerHTML=iconSvg(ELEM_ICON[${JSON.stringify(e)}],16);
      return {label:cardLabel(G.draftOffered[0]), name:(ELEMENTS[${JSON.stringify(e)}]||FUSION_ELEMENTS[${JSON.stringify(e)}]).name, want:want.firstChild.innerHTML, lesson:marks("#draftLesson .gchip"), card:marks("#draftCards .tag-corner .gchip")}`)
    assert.ok(r, `${e}: a weapon carries it`)
    if (process.env.NH_SHOTS) await page.screenshot(`${process.env.NH_SHOTS}/lesson-${e}.png`)
    assert.ok(r.card.includes(r.want), `${e}: the card wears the element icon`)
    assert.ok(r.label.split(' ・ ').includes(r.name), `${e}: the card's spoken name says the same element`)
    assert.deepEqual(r.lesson, r.card, `${e}: lesson marks = card marks`)
  }
})

// A draft with no press on the details button. onScreen = every lesson mark is painted, inside the window, nothing on top of it.
const draft = (setup, n = 3) => `SAVE.totals.runs=5; SAVE.tut.state="done"; SAVE.skills.unlocked=skillChainIds(); newGame(); launchRun(); hideAll(); G.mode="play"; G.pendingLevels=1; SAVE.literacy={}; SAVE.firsts={}; ${setup};
  G.draftOffered=["環繞","連鎖","斬擊","追蹤"].slice(0,${n}).map(f=>{const key=Object.keys(WEAPONS).find(k=>weaponForm(k)===f); return {kind:"weapon",key,name:WEAPONS[key].name,col:"#fff",glyph:"",ds:""}}); openDraft();`
const SEEN = `const offered=draftOfferGlyphIds(G.draftOffered).sort(); const chips=[...document.querySelectorAll("#draftLesson .gchip")];
  const onScreen=chips.length>0&&chips.every(c=>{const r=c.getBoundingClientRect(); return r.width>0&&r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&c.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))});`
// The plaque slides in (CSS animation) while the world stands still. Wait for the slide to end, not for a fixed time: a machine
// without a GPU needs longer. In mid-slide the marks can be in view while the line is not, and a pick then rightly marks nothing.
const lessonIn = () => page.waitFor(`(()=>{const el=document.getElementById("draftLesson"); if(document.getAnimations().some(a=>a.playState!=="finished"&&a.effect?.target?.contains?.(el))) return false; ${SEEN} return onScreen})()`, 8000)
  .catch(() => {}) // the test's own assert reports a miss
const PICK = `document.querySelector("#draftCards .card").click(); document.getElementById("isConfirm").click(); const learned=Object.keys(SAVE.literacy).sort();`

test('first draft: the lesson is on screen without a press, and the pick marks exactly what it showed', async () => {
  for (const [height, n] of [[640, 3], [640, 4], [568, 4]]) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 320, height, deviceScaleFactor: 1, mobile: true })
    await js(draft('', n)); await lessonIn()
    const open = await js(`${SEEN} return {onScreen, marks:chips.length, offered, label:document.getElementById("draftLesson").getAttribute("aria-label"), details:getComputedStyle(document.getElementById("draftMeta")).display}`)
    if (process.env.NH_SHOTS) await page.screenshot(`${process.env.NH_SHOTS}/first-${height}-${n}.png`)
    assert.equal(open.details, 'none', 'the details stay closed')
    assert.equal(open.onScreen, true, `320x${height}, ${n} cards: the lesson is in view`)
    assert.equal(open.marks, open.offered.length)
    assert.match(open.label, /新字/)
    assert.deepEqual((await js(`${PICK} return {learned}`)).learned, open.offered)
  }
  await page.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1, mobile: true })
})

test('a lesson that waits behind another hint is still shown and marked', async () => {
  await js(draft('SAVE.firsts.draftTeach=1; SAVE.tut={state:"active",step:1,jit:{}}; G.jit.active="move"; G.jit.queue=["draft"]')); await lessonIn()
  const r = await js(`${SEEN} ${PICK} return {onScreen, offered, learned}`)
  assert.equal(r.onScreen, true)
  assert.deepEqual(r.learned, r.offered)
})

test('a lesson that is not on screen marks nothing', async () => {
  const r = await js(`${draft('')} const el=document.getElementById("draftLesson"); if(el) el.style.display="none"; ${PICK} if(el) el.style.display=""; return {learned}`)
  assert.deepEqual(r.learned, [])
})

test('later drafts carry no lesson line and mark nothing', async () => {
  const r = await js(`${draft('SAVE.firsts.draftTeach=1')} const el=document.getElementById("draftLesson"); const h=el?el.getBoundingClientRect().height:-1; ${PICK} return {h, learned}`)
  assert.deepEqual(r, { h: 0, learned: [] })
})

test('literacy panel: every learned mark is drawn, none is a character', async () => {
  const all = [...ELEMS, ...FORMS]
  const r = await js(`SAVE.literacy={}; teachGlyphs(${JSON.stringify(all)}); renderLiteracy(); return [...document.querySelectorAll("#literacyPanel .lit-cell.known")].map(c=>[c.querySelectorAll("svg").length, c.textContent])`)
  assert.deepEqual(r, all.map(() => [1, '']))
  if (process.env.NH_SHOTS) { await js(`hideAll(); const p=document.getElementById("literacyPanel"); document.body.append(p); p.style.cssText="position:fixed;inset:0;z-index:99999;background:#14100c;padding:12px"; return 1`); await page.screenshot(`${process.env.NH_SHOTS}/literacy.png`) }
})

test('a sign drawn before the shared lib arrives holds its size, and becomes the sign when it does', async () => {
  const r = await js(`const lib=window.DawnGlyph, box=document.createElement("div"); document.body.append(box); try{ window.DawnGlyph=undefined; box.innerHTML=iconSvg("leaf",20); } finally { window.DawnGlyph=lib; }
    const w=box.firstChild.getBoundingClientRect(), early=[box.querySelectorAll("svg").length,w.width,w.height]; nhSignsReady(); const late=!!box.querySelector("svg[data-glyph=elem-wood]")&&!box.querySelector(".nh-sign-wait"); box.remove(); return {early,late,sign:iconSvg("leaf",20).includes('data-glyph="elem-wood"')}`)
  assert.deepEqual(r, { early: [0, 20, 20], late: true, sign: true })
})
