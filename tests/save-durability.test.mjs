// The save is the only thing a player owns, and it lives in one localStorage key. What must hold:
// every field the game writes survives a reload, a broken save falls back to the last good one, a migration keeps the
// original, a full disk is reported and not swallowed, and a save code brings everything back.
// Drives the real loadSave / persistSave / normalizeSave and the real 匯出／匯入 buttons. NH_URL=https://… judges the live game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";
import { playSrc } from "./lib/play-src.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`window.D={
    put(main,backup){ for(const [k,v] of [[SAVE_KEY,main],[SAVE_BACKUP_KEY,backup]]) v==null?localStorage.removeItem(k):localStorage.setItem(k,v); },
    main(){ return localStorage.getItem(SAVE_KEY); }, backup(){ return localStorage.getItem(SAVE_BACKUP_KEY); },
    good(bank){ return JSON.stringify({...defaultSave(),bank}); },
    // the first n writes of the main save fail the way a full disk does
    full(n,body){ const real=Storage.prototype.setItem; let left=n; Storage.prototype.setItem=function(k,v){ if(k===SAVE_KEY&&left-->0) throw new DOMException("full","QuotaExceededError"); return real.call(this,k,v); };
      try{ return body(); } finally{ Storage.prototype.setItem=real; } } };`);
});
after(() => game?.close());

// A field whose content is checked on load needs a value the game itself could have written.
const SHAPED = {
  biomeMastery: "{[BIOMES[0].id]:{kills:3,hunts:1}}", investigations: "{[LAIRS[0].id]:{done:true}}",
  meikiTrial: "{[Object.keys(MEIKI)[0]]:{n:1,done:true}}", vaultGear: "[{key:W,stars:2,god:null,tag:''}]", vault: "[W]",
  runes: "{owned:{[RUNES[0].key]:2},socketed:[RUNES[0].key]}", affinity: "{metal:5}", pathPicks: "['hunt.a']",
  procBind: "{'hunt.a':'dash'}", packsOwned: "[GIFT_PACKS[0].key]", literacy: "{[glyphDict().map(g=>g.id||g).find(glyphIdKnown)]:true}",
  skills: "{unlocked:['dash'],uses:{dash:4},taught:{dash:1}}", settings: "{lang:'ja'}", history: "[{wave:3}]",
  skillUse: "{dash:4}", heroCalamity: "{yuling:2}", tut: "{state:'done'}", skillLv: "{dash:3}", skillCeil: "{dash:3}",
  skillBookSeen: "{dash:1}", speciesKills: "{[Object.keys(ENEMIES)[0]]:4}", marks: "{qilin:2}", zoneClear: "{[ZONES[0].id]:true}",
  zoneFails: "{[ZONES[0].id]:2}", fusionOwned: "[F]", lore: "{shards:[LORE_SHARDS[0].lair]}", runewordsFound: "[RUNEWORDS[0].id]",
  weaponPerm: "{[W]:2}", affixMarks: "{[GOD_AFFIXES[0].id]:2}", weaponGodPerm: "{[W]:GOD_AFFIXES[0].id}", yyTokens: "{yang:2,yin:1}",
  skillAlloc: "{dash:2}", skillMut: "{dash:{m3:'scar',m5:null}}", profession: "PROFESSIONS[0].id", quenched: "{[W]:'x'}",
  patrolClaimed: "[2]", permMods: "{[W]:{split:1}}", sockets: "{[W]:'fire'}", socketedEver: "['fire']", dashStyle: "DASH_STYLES.find(d=>d.id!=='base').id",
  intel: "{deaths:2,by:{luwu:2}}",
  fusionSockets: "{[W]:F}", yyAttune: "{[W]:'yang'}", pvp: "{wins:1,losses:2,draws:3}",
};

test("every save field the game writes survives a reload", async () => {
  const all = ["nh-a.js", "nh-b.js", "nh-c.js"].map(playSrc).join("\n");
  const loader = all.slice(all.indexOf("function normalizeSave("), all.indexOf("function backupRawSave("));
  assert.ok(loader.length > 1000, "normalizeSave not found: the scan below would prove nothing");
  const written = [...new Set([...all.replace(loader, "").matchAll(/\bSAVE\.([A-Za-z_$][\w$]*)\s*(?:=(?!=)|\+\+|--|\+=|-=|\|\|=)/g)].map(m => m[1]))].filter(f => f !== "schemaVersion");
  assert.ok(written.length > 500, `only ${written.length} written fields found: did the save object get a new name?`);
  const lost = await js(`const W=Object.keys(WEAPONS)[0], F=Object.keys(FUSION_ELEMENTS)[0], S=JSON.stringify, base=normalizeSave(defaultSave());
    const shaped={${Object.entries(SHAPED).map(([k, v]) => `${k}:()=>(${v})`).join(",")}};
    const reload=(k,v)=>normalizeSave(JSON.parse(S({...defaultSave(),[k]:v})))[k];
    return ${JSON.stringify(written)}.filter(k=>!(shaped[k]?[shaped[k]()]:[7,1,true,"moon",{a:1},{x:{n:1}},["a"]]).some(v=>S(reload(k,v))!==S(base[k])));`);
  assert.deepEqual(lost, [], "written by the game, dropped by normalizeSave: the player loses it on the next visit");
});

test("a broken save falls back to the last good one, and the main copy is repaired", async () => {
  for (const broken of ['{"bank":9', "null", "7"]) {
    const r = await js(`D.put(${JSON.stringify(broken)},D.good(321)); const s=loadSave(); return {bank:s.bank, main:JSON.parse(D.main()).bank}`);
    assert.deepEqual(r, { bank: 321, main: 321 }, `broken save ${broken}`);
  }
});

test("with no good copy left the game still starts, and the broken text is kept for rescue", async () => {
  const r = await js(`D.put("{broken","{also broken"); const s=loadSave(); return {bank:s.bank, runs:s.totals.runs, kept:D.backup()}`);
  assert.deepEqual(r, { bank: 0, runs: 0, kept: "{broken" });
});

test("an old save is migrated with the original kept; a newer one keeps its known fields", async () => {
  const r = await js(`const old='{"schemaVersion":1,"bestWave":9,"bank":50}'; D.put(old,null); const a=loadSave(); const v1={wave:a.best.wave,bank:a.bank,kept:D.backup()===old,now:JSON.parse(D.main()).schemaVersion===SAVE_VERSION};
    const next=JSON.stringify({...defaultSave(),schemaVersion:SAVE_VERSION+1,bank:60}); D.put(next,null); const b=loadSave(); return {v1, v5:{bank:b.bank,kept:D.backup()===next}}`);
  assert.deepEqual(r, { v1: { wave: 9, bank: 50, kept: true, now: true }, v5: { bank: 60, kept: true } });
});

test("saving keeps the previous good save as backup, at most every 30 s, and never a broken one", async () => {
  const r = await js(`const o={}; D.put(D.good(1),null); _lastRotate=0; SAVE.bank=2; persistSave(); o.first=JSON.parse(D.backup()).bank;
    SAVE.bank=3; persistSave(); o.soon=JSON.parse(D.backup()).bank; o.main=JSON.parse(D.main()).bank;
    D.put("{broken",D.good(8)); _lastRotate=0; persistSave(); o.broken=JSON.parse(D.backup()).bank; o.healed=JSON.parse(D.main()).bank; return o`);
  assert.deepEqual(r, { first: 1, soon: 1, main: 3, broken: 8, healed: 3 });
});

test("a full disk: history is trimmed and saved, a second failure raises the flag, the next good save lowers it", async () => {
  const r = await js(`const o={}; SAVE.history=Array.from({length:20},(_,i)=>({wave:i})); SAVE.bank=44;
    D.full(1,persistSave); const m=JSON.parse(D.main()); o.trimmed={n:m.history.length,bank:m.bank,flag:window.__saveError};
    D.full(9,persistSave); o.failed=window.__saveError; persistSave(); o.after=window.__saveError; return o`);
  assert.deepEqual(r, { trimmed: { n: 5, bank: 44, flag: false }, failed: true, after: false });
});

test("save code: export then import brings the record back and backs up the one it replaces", async () => {
  const r = await js(`SAVE=normalizeSave({...defaultSave(),bank:777,best:{wave:12},profile:{name:"夜獵者"},totals:{runs:3}}); $("exportBtn").click(); const code=$("saveCodeArea").value;
    SAVE=normalizeSave({...defaultSave(),bank:5}); persistSave(); _lastRotate=Date.now();
    $("saveCodeArea").value="  "+code+"\\n"; $("importConfirmBtn").click(); const m=JSON.parse(D.main());
    return {bank:SAVE.bank,wave:SAVE.best.wave,runs:SAVE.totals.runs,stored:m.bank,old:JSON.parse(D.backup()).bank}`);
  assert.deepEqual(r, { bank: 777, wave: 12, runs: 3, stored: 777, old: 5 });
});

test("a damaged save code changes nothing", async () => {
  const r = await js(`SAVE=normalizeSave({...defaultSave(),bank:70}); persistSave(); const code=encodeSaveCode(), before=D.main(), out=[];
    for(const bad of ["", "NH1.", "hello", code.slice(0,code.length>>1), "NH1."+btoa("null")]){ $("saveCodeArea").value=bad; $("importConfirmBtn").click(); out.push(SAVE.bank===70&&D.main()===before); } return out`);
  assert.deepEqual(r, [true, true, true, true, true]);
});

// Known gap, first found on svelte-mvp 2026-12-07: the second load adds keys the first one left out (unlocks, flags, civ).
// The engine reads them with a fallback, so no value is wrong today. Drop the todo when normalizeSave gives one shape.
test("loading a save twice gives the same save", { todo: "product gap: normalizeSave is not idempotent" }, async () => {
  assert.deepEqual(await js(`const a=normalizeSave({bank:5}), b=normalizeSave(JSON.parse(JSON.stringify(a))); return Object.keys(b).filter(k=>!/At$/.test(k)&&JSON.stringify(a[k])!==JSON.stringify(b[k]))`), []);
});

// last: it reloads the page
test("the real page boots from the backup when the main save is broken", async () => {
  await js(`D.put("{broken",JSON.stringify({...defaultSave(),bank:4321,best:{wave:6}})); window.__old=1; setTimeout(()=>location.reload(),0)`);
  await game.page.waitFor('!window.__old && document.readyState==="complete" && window.__nhReady');
  assert.deepEqual(await js("return {bank:SAVE.bank,wave:SAVE.best.wave}"), { bank: 4321, wave: 6 });
  assert.deepEqual(game.page.errors, []);
});
