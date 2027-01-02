// The seven biomes are grounds of the shared Dawn Map Lib: its names, colours, glyphs and meanings, this game's numbers.
// What a pill prints must be what the game does. Real Chrome at 320px; NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";
import { openPage, serveDir } from "./lib/cdp.mjs";
import { playSrc, root } from "./lib/play-src.mjs";

const IDS = { wild: "grass", swamp: "swamp", fogwood: "fogwood", frost: "ice", thorn: "thorn", lava: "lava", vale: "vale" };
const EMOJI = /\u{1F33E}|\u{1F7E4}|\u{1F335}|\u{1F30B}|\u26F0|\u2744/u; // the six private biome icons (fog is also a weather sign)
let game;
const js = body => game.js(body);
before(async () => { game = await openPlay(); await game.page.waitFor("!!(window.DawnMap&&window.DawnGlyph)"); });
after(() => game?.close());
const START = `SAVE=normalizeSave({...defaultSave(),totals:{runs:1},tut:{state:"done"}}); newGame(); launchRun(); hideAll(); G.mode="play"; G.weather={type:"clear",t:999};`;

test("both libs load by URL, async, and no biome keeps a private name, icon or colour", () => {
  const html = playSrc("index.html"), code = playSrc("nh-a.js") + playSrc("nh-c.js");
  for (const lib of ["dawn-glyph", "dawn-map"]) assert.match(html, new RegExp(`<script src="https://dawnstudio\\.app/lib/${lib}/v1/${lib}\\.js\\?v=[\\d.]+" async`), lib);
  assert.doesNotMatch(code, /\bTERRAINS\b|\bFLOOR_PAINT\b|\{wild:"#/);
  for (const row of code.match(/const BIOMES = \[[\s\S]*?\n\];/)[0].match(/\{ id:.*/g)) assert.doesNotMatch(row, /name:|icon:/);
});

test("the save keys stay, each on its fleet ground, and the numbers keep every fleet meaning", async () => {
  const r = await js("return {ids:GROUND_ID, keys:BIOMES.map(b=>b.id).sort(), errs:DawnMap.checkTuning(GROUND_NUM), flipped:DawnMap.checkTuning({...GROUND_NUM,swamp:{groundSpeedMul:1.2}}).length}");
  assert.deepEqual(r.ids, IDS);
  assert.deepEqual(r.keys, Object.keys(IDS).sort());
  assert.deepEqual(r.errs, []);
  assert.equal(r.flipped, 1, "the check would see a flipped meaning");
});

test("the lists show the lib's glyph, number and name, never a biome emoji", async () => {
  const r = await js(`${START} const out={}; selMode="calamity"; selCalamity=3; renderMenu(); out.cards=$("modeGrid").innerHTML; out.cal=$("calLabel").textContent;
    openPause(); out.pause=$("pauseMapInfo").innerHTML; openMap("pause"); out.map=$("mapList").innerHTML; out.mastery=biomeMasteryHtml(); closeMap(); return out;`);
  for (const k of ["cards", "pause", "map", "mastery"]) { assert.match(r[k], /class="nh-ground[^>]*>.*?<svg/, k); assert.doesNotMatch(r[k], EMOJI, k); }
  assert.match(r.cal, /荊棘地/);
  for (const g of Object.values(IDS)) for (const k of ["map", "mastery"]) assert.ok(r[k].includes(`data-terrain="${g}"`), `${k}: ${g}`);
  assert.match(r.mastery, /−45%/);
});

test("a tap on a pill opens its words, a second tap closes them", async () => {
  const r = await js(`openMap("play"); const b=document.querySelector('#mapList [data-ground="swamp"]'), d=b.querySelector(".gd"), s=()=>getComputedStyle(d).display+b.getAttribute("aria-expanded");
    const box=b.getBoundingClientRect(), a=s(); b.click(); const o=s(), words=d.textContent; b.click(); const z=s(); closeMap(); return {a,o,z,words,tall:box.height>=44&&box.width>=44};`);
  assert.deepEqual(r, { a: "nonefalse", o: "blocktrue", z: "nonefalse", words: "沼澤：地面單位速度 −45%", tall: true });
});

test("a swamp slows the beasts as much as the hunter, from the first wave", async () => {
  const r = await js(`${START} const pt=G.patches.find(p=>p.kind==="mud"), type=Object.keys(ENEMIES).find(k=>ENEMIES[k].behaviour==="chaser"&&!ENEMIES[k].boss);
    const walk=(mud,who)=>{ G.patches=mud?[{x:300,y:300,r:400,kind:"mud"}]:[]; G.walls=[]; G.cracks=[]; G.pits=[]; G.lairs=[]; G.aiTier=0; G.sk={}; G.projs=[]; G.eprojs=[];
      const p=G.player; p.x=300; p.y=who==="e"?480:300; p.hp=p.maxHp=9999; G.enemies=[]; spawnEnemy(type); const e=G.enemies[G.enemies.length-1]; G.enemies=[e];
      Object.assign(e,{x:300,y:180,hp:9999,maxHp:9999,elite:false,spd:60}); const y0=e.y; for(let i=0;i<20;i++){ e.stunT=e.freezeT=0; G.enemies=[e]; update(1/60); } return e.y-y0; };
    return {dry:walk(false,"e"), wet:walk(true,"e")};`);
  assert.ok(r.dry > 5, `the beast walks: ${r.dry}`);
  assert.ok(Math.abs(r.wet / r.dry - 0.55) < 0.08, `slowed to ${r.wet / r.dry}`);
});

test("lava burns a beast, never a fire beast", async () => {
  const r = await js(`${START} const hit=elem=>{ G.patches=[]; G.walls=[]; G.lairs=[]; const type=Object.keys(ENEMIES).find(k=>ENEMIES[k].element===elem&&ENEMIES[k].behaviour==="chaser"&&!ENEMIES[k].boss);
      G.enemies=[]; spawnEnemy(type); const e=G.enemies[G.enemies.length-1]; Object.assign(e,{x:200,y:200,hp:9999,maxHp:9999,elite:false}); G.enemies=[e]; G.player.x=900; G.player.y=900;
      const seen=[], d=window.damageEnemy; window.damageEnemy=(o,n,c,src,...a)=>{ if(src==="lava") seen.push(monElem(o)); return d(o,n,c,src,...a); };
      G.cracks=[{x:150,y:193,w:100,h:14,t:LAVA_CYCLE.glow+0.01,state:0}]; try{ update(1/60); } finally { window.damageEnemy=d; } return seen; };
    return {water:hit("water"), fire:hit("fire")};`);
  assert.deepEqual(r, { water: ["water"], fire: [] });
});

test("the thorn and lava pills print what the hunter really loses in a second", async () => {
  const r = await js(`${START} G.enemies=[]; G.walls=[]; G.cracks=[]; G.lairs=[]; const p=G.player; p.hp=p.maxHp=9999; G.patches=[{x:p.x,y:p.y,r:300,kind:"thorn"}]; let n=0, last=p.hp;
    for(let i=0;i<60*6;i++){ G.enemies=[]; G.eprojs=[]; update(1/60); if(p.hp<last-1) n+=Math.round(last-p.hp); last=p.hp; }
    return {thorn:n/6, lava:LAVA_HIT/(LAVA_CYCLE.glow+LAVA_CYCLE.erupt+LAVA_CYCLE.cool)};`);
  assert.ok(Math.abs(r.thorn - 2) < 0.35, `thorn ${r.thorn}/s`);
  assert.ok(Math.abs(r.lava - 3) < 0.1, `lava ${r.lava}/s`);
});

test("with the shared libs unreachable the game still plays and says what is missing", { skip: !!process.env.NH_URL }, async () => {
  const srv = await serveDir(root), page = await openPage(srv.url + "play/", { width: 320, height: 640, blockedUrls: ["*dawnstudio.app/lib/dawn-map*", "*dawnstudio.app/lib/dawn-glyph*"] });
  try {
    await page.waitFor("window.__nhReady");
    const r = JSON.parse(await page.evaluate(`JSON.stringify((()=>{${START} for(let i=0;i<30;i++) update(1/60); render(); openMap("play"); return {lib:!!window.DawnMap, t:G.time>0, sign:/aria-label="地形資料未載入"/.test($("mapList").innerHTML)}})())`));
    assert.deepEqual(r, { lib: false, t: true, sign: true });
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); srv.close(); }
});
