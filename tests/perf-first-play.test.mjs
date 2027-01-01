// The load path and the frame shortcuts of the 2026-12-31 performance round (.planning/audits/perf-2026-12-31.md).
// Each shortcut must give what the slow way gave. NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { openPlay } from "./lib/play-page.mjs";
import { playSrc } from "./lib/play-src.mjs";

let game;
const js = body => game.js(body);
before(async () => { game = await openPlay(); });
after(() => game?.close());

test("nothing but the game itself loads before it can be played: fonts come after, Pixi not at all", async () => {
  await game.page.waitFor('!!document.getElementById("nhFonts")', 10000);
  await game.page.waitFor('performance.getEntriesByType("resource").some(e=>e.name.includes("fonts.googleapis.com"))', 15000);
  const r = await js(`const e=performance.getEntriesByType("resource"), c=e.find(x=>x.name.includes("/play/nh-c.js")), f=e.filter(x=>/fonts\\.(googleapis|gstatic)\\.com/.test(x.name));
    return {early:f.filter(x=>x.startTime<c.responseEnd).length, pixi:e.filter(x=>/pixi/i.test(x.name)).length}`);
  assert.deepEqual(r, { early: 0, pixi: 0 });
});

test("the title counts as painted at once: its fades do not start fully invisible", () => {
  for (const name of ["sheetUp", "nhScreenIn"]) {
    const from = playSrc("index.html").match(new RegExp(`@keyframes ${name}\\s*\\{\\s*from\\s*\\{([^}]*)\\}`))?.[1];
    assert.match(from ?? "", /opacity:\.01\b/, name);
  }
});

test("sprites are painted when first used, and then they have pixels", async () => {
  const r = await js(`const raw=k=>Object.getOwnPropertyDescriptor(SPR,k).value, keys=Object.keys(SPR), waiting=keys.filter(k=>raw(k)._bake);
    const k=waiting[0], c=SPR[k], d=c.getContext("2d").getImageData(0,0,c.width,c.height).data; let ink=0; for(let i=3;i<d.length;i+=4) if(d[i]) ink++;
    return {all:keys.length>4000,waiting:waiting.length>3500,ink:ink>0,same:SPR[k]===c&&!c._bake}`);
  assert.deepEqual(r, { all: true, waiting: true, ink: true, same: true });
});

test("the pill shortcut draws what asking all 227 rows drew, also when a pill first shows up late", async () => {
  const r = await js(`SAVE=normalizeSave({...defaultSave(),totals:{runs:1},tut:{state:"done"}}); newGame(); launchRun(); hideAll(); G.mode="play";
    const [t1,t2]=Object.keys(ENEMIES).filter(k=>!ENEMIES[k].boss).slice(0,2), mk=(type,x,o)=>({type,x,y:300,r:14,...o});
    const E=[mk(t1,10),mk(t1,20),mk(t2,30),mk(t2,40),mk(t1,50),mk(t1,60,{elite:true}),mk(t2,70,{boss:true})];
    const names=["wailakiBodyPill290","trinidadBodyPill140","apacheBodyPill139","swissBodyPill117"], keep=names.map(n=>window[n]), frame0=_nfFrame, text=ctx.fillText;
    window[names[0]]=e=>e.type===t1?"A"+e.x:null; window[names[1]]=e=>e.type===t2&&_nfFrame-frame0>150?"B"+e.x:null; window[names[2]]=e=>e.elite?"C"+e.x:null; window[names[3]]=e=>_nfFrame-frame0>40?"D"+e.x:null;
    const rows=window._nhPillRows; let short=0;
    const run=fast=>{ window._nhPillRows=fast?e=>{ const x=rows(e); if(x) short++; return x; }:()=>null; _nhPillRel.clear(); _nhPillProbe.clear(); const out=[]; ctx.fillText=(s,x)=>out.push(_nfFrame+s+x);
      for(let f=0;f<400;f++){ _nfFrame=frame0+f; for(const e of E){ _nhPillDrawRun(e,0,205); _nhPillDrawRun(e,205,225); _nhPillDrawRun(e,225,227); } } return out; };
    try{ const slow=run(false), fast=run(true); return {same:JSON.stringify(slow)===JSON.stringify(fast),drawn:["A","B","C","D"].every(k=>slow.filter(s=>s.includes(k)).length>300),late:slow.some(s=>s.includes("B")),used:short>1000}; }
    finally{ names.forEach((n,i)=>window[n]=keep[i]); window._nhPillRows=rows; ctx.fillText=text; _nfFrame=frame0; _nhPillRel.clear(); _nhPillProbe.clear(); }`);
  assert.deepEqual(r, { same: true, drawn: true, late: true, used: true });
});

test("a floor that failed to paint is still thrown away, a good one stays", async () => {
  const look = () => js("return floorCanvas===null"), wait = () => new Promise(r => setTimeout(r, 1600));
  await js("window.__f=floorLooksBlank; window.floorLooksBlank=()=>true; buildFloorCache(); return 1"); await wait();
  const bad = await look();
  await js("window.floorLooksBlank=__f; buildFloorCache(); return 1"); await wait();
  assert.deepEqual({ bad, good: await look() }, { bad: true, good: false });
});

test("a GPU reset that the floor check mistakes for a failed floor still gives the floor back", async () => {
  await js("window.__f=floorLooksBlank; window.floorLooksBlank=()=>true; buildFloorCache(); return 1");
  await game.page.waitFor("floorCanvas===null", 10000); // the check ran while the reset had the canvas transparent
  await js("window.floorLooksBlank=__f; return 1");
  await game.page.send("HeapProfiler.collectGarbage"); // the phone may collect the dropped canvas before the browser restores it
  await game.page.send("Browser.crashGpuProcess").catch(() => {});
  await game.page.waitFor("!!floorCanvas && !floorLooksBlank(floorCanvas)", 60000);
});

test("a test file that never closes its server still ends", () => {
  const lib = new URL("./lib/cdp.mjs", import.meta.url).href;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", `import { serveDir } from ${JSON.stringify(lib)}; await serveDir("/tmp")`], { timeout: 15000 });
  assert.equal(r.status, 0);
});

test("no uncaught page error", () => assert.deepEqual(game.page.errors, []));
