// Android Chrome 154, 2026-12-24: rings, labels and the player were on screen, but every monster and the ground were
// missing. All 4,050 pre-painted sprite canvases had turned transparent, which is what a GPU process reset does to a
// GPU-backed 2D canvas. Art that is painted once must survive that reset.
//   NH_ROOT=<dir> node --test kept-art.test.mjs   another checkout (fails before the fix)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { openPage, serveDir } from "./lib/cdp.mjs";

const root = process.env.NH_ROOT || fileURLToPath(new URL("..", import.meta.url));
let srv, page;
const js = expr => page.evaluate(`JSON.stringify((()=>{${expr}})())`).then(x => x === undefined ? x : JSON.parse(x));
// "blank" = no visible pixel at all. All sprites are drawn into one sheet of 16 px cells and read back once: 4,050 separate
// readbacks took 95 s on a busy Mac. Touching SPR[k] also paints a sprite that was never used yet.
const BLANK = `const blank=c=>{const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i])return false;return true};
  const blankSprites=()=>{const K=Object.keys(SPR),N=64,s=document.createElement("canvas");s.width=N*16;s.height=Math.ceil(K.length/N)*16;const g=s.getContext("2d",{willReadFrequently:true});
    K.forEach((k,i)=>g.drawImage(SPR[k],i%N*16,(i/N|0)*16,16,16));const d=g.getImageData(0,0,s.width,s.height).data;
    return K.filter((k,i)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++)if(d[(((i/N|0)*16+y)*s.width+i%N*16+x)*4+3])return false;return true}).length};`;

before(async () => {
  srv = process.env.NH_URL ? null : await serveDir(root);
  page = await openPage((process.env.NH_URL || srv.url) + "play/", { width: 390, height: 844 });
  await page.waitFor('document.readyState==="complete" && window.__nhReady', 60000);
  await page.evaluate("newGame(); launchRun(); 0");
  await page.waitFor("!!floorCanvas", 10000);
});
after(async () => { await page?.close(); srv?.close(); });

test("after a GPU process crash every sprite and the floor still have pixels", async () => {
  assert.equal(await js(`${BLANK} return blankSprites()`), 0, "before the crash every sprite is painted");
  await js('window.__lost=0; for(const c of [SPR.yazhi, floorCanvas]) c.addEventListener("contextlost",()=>window.__lost++)');
  await page.send("Browser.crashGpuProcess").catch(() => {});
  // the browser hands 4,050 canvases back one by one; without a GPU (CI) that takes several seconds
  let r; const end = Date.now() + 240000; // 4-27 s measured at host load 16-29; one pass took 147 s at load 40
  do {
    await new Promise(r => setTimeout(r, 1000));
    r = await js(`${BLANK} return {n:Object.keys(SPR).length>4000, blank:blankSprites(), floor:!floorCanvas||blank(floorCanvas)}`);
  } while ((r.blank || r.floor || !(await js("return window.__lost"))) && Date.now() < end);
  assert.ok(await js("return window.__lost") > 0, "fixture: the crash never reached the page, so this run proves nothing");
  assert.deepEqual(r, { n: true, blank: 0, floor: false });
});
