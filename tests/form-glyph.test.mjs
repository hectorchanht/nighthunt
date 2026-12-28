// The first-draft lesson and the literacy panel teach a weapon form with the very icon the card wears (design-lint T23,
// conv-484/485: one registered glyph per meaning, no private map). Real Chrome at 320x640; NH_URL=https://… judges a deployed copy.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { root } from './lib/play-src.mjs'
import { openPage, serveDir } from './lib/cdp.mjs'

const FORMS = ['環繞', '地效', '脈衝', '連鎖', '斬擊', '追蹤', '投射'] // save keys: SAVE.literacy already holds them, never rename
let srv, page
const js = body => page.evaluate(`JSON.stringify((()=>{${body}})()??null)`).then(JSON.parse)
before(async () => {
  srv = process.env.NH_URL ? { url: process.env.NH_URL, close () {} } : await serveDir(root)
  page = await openPage(srv.url.replace(/\/(play\/)?$/, '') + '/play/', { width: 320, height: 640 })
  await page.waitFor('document.readyState==="complete" && window.__nhReady')
}, { timeout: 90000 })
after(async () => { await page?.close(); srv?.close() })

test('every form is taught with a real icon, and no form is lost from the save', async () => {
  const r = await js(`const d=Object.fromEntries(glyphDict().map(x=>[x.id,x.glyph])); const shape=h=>(h.match(/<svg[^>]*>(.*)<\\/svg>/)||[])[1];
    SAVE.literacy={}; const added=teachGlyphs(${JSON.stringify(FORMS)}); const kept=Object.keys(normalizeSave(JSON.parse(JSON.stringify(SAVE))).literacy);
    return {added, kept, same:${JSON.stringify(FORMS)}.map(f=>[f, !!shape(d[f]||'') && shape(d[f])===ICON_PATHS[FORM_ICON[f]]])}`)
  assert.deepEqual(r.same, FORMS.map(f => [f, true]))
  assert.equal(r.added, FORMS.length)
  assert.deepEqual(r.kept.sort(), [...FORMS].sort())
})

test('first draft: the lesson shows the same form icon as the card it explains', async () => {
  const r = await js(`SAVE.totals.runs=5; SAVE.tut.state="done"; SAVE.skills.unlocked=skillChainIds(); newGame(); launchRun(); hideAll(); G.mode="play";
    SAVE.literacy={}; SAVE.firsts={}; const key=Object.keys(WEAPONS).find(k=>weaponForm(k)==="環繞"); G.draftOffered=[{kind:"weapon",key,name:WEAPONS[key].name,col:"#fff",glyph:"",ds:""}]; openDraft();
    const shapes=q=>[...document.querySelectorAll(q)].map(s=>s.innerHTML); const want=document.createElement("div"); want.innerHTML=iconSvg(FORM_ICON["環繞"],16);
    return {want:want.firstChild.innerHTML, lesson:shapes("#draftLuck .gchip svg"), card:shapes("#draftCards .gchip svg"), text:document.getElementById("draftLuck").textContent}`)
  assert.ok(r.lesson.includes(r.want), 'the lesson draws the form icon')
  assert.ok(r.card.includes(r.want), 'the card wears the same icon')
  if (process.env.NH_SHOTS) await page.screenshot(`${process.env.NH_SHOTS}/form-lesson.png`)
})

test('literacy panel: learned forms are drawn, all seven', async () => {
  assert.equal(await js(`SAVE.literacy={}; teachGlyphs(${JSON.stringify(FORMS)}); renderLiteracy(); return document.querySelectorAll("#literacyPanel .lit-cell.known svg").length`), FORMS.length)
})
