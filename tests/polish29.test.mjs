// NH-POLISH29 (2026-12-17): codexEntries mid 12 rule segments + weapon
// codex 25 mark terms -> _NH_CODEX_MID/_nhCodexMidTag + _NH_WEAPON_MARKS/
// _nhWeaponMarkTag data tables + runners; order/separators/LANG-vs-noarg/
// multi-fire exact, rule fns only for matching rows/flags.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const src = Object.fromEntries(["nh-a.js", "nh-b.js", "nh-c.js"].map((f) => [f, readFileSync(join(play, f), "utf8")]));
const all = Object.values(src).join("\n");
const c = src["nh-c.js"];

const MARKS = [["garuda","garudaRuleLine"],["mist","mistRuleLine"],["geas","geasRuleLine"],["eshu","bargainRuleLine"],["anansi","taleRuleLine"],["echo","echoRuleLine"],["twin","twinRuleLine"],["nightmark","nightRuleLine"],["barong","danceRuleLine"],["dragon","ascendRuleLine"],["ghostclub","phantomRuleLine"],["venombane","venomRuleLine"],["featherbow","featherRuleLine"],["divebane","diveRuleLine"],["terracemark","terraceRuleLine"],["songmark","songRuleLine"],["sampomark","sampoRuleLine"],["windmark","windRuleLine"],["pairmark","pairRuleLine"],["stormmark","sandstormRuleLine"],["wishmark","wishRuleLine"],["auroramark","auroraRuleLine"],["chillmark","chillRuleLine"],["tidemark","floodRuleLine"],["seamark","floodRuleLine"]];

test("codex mid + weapon marks: tables/runners present, old chains gone", () => {
  assert.ok(c.includes("NH-POLISH29"));
  assert.ok(c.includes("const _NH_CODEX_MID=["));
  assert.ok(c.includes("function _nhCodexMidTag(tag,k,d)"));
  assert.ok(c.includes("tag=_nhCodexMidTag(tag,k,d); /* NH-POLISH29 */"));
  assert.ok(c.includes("const _NH_WEAPON_MARKS=["));
  assert.ok(c.includes("function _nhWeaponMarkTag(d)"));
  assert.ok(c.includes("+_nhWeaponMarkTag(d)"));
  // old mid segment heads gone from codexEntries region
  const i = c.indexOf("function codexEntries(){");
  const seg = c.slice(i, i + 6000);
  assert.ok(!seg.includes('STEPPE_IDS.indexOf(k)'), "mid STEPPE segment gone");
  assert.ok(!seg.includes('k==="barong"'), "mid barong segments gone");
  assert.ok(!seg.includes("((d.garuda)?"), "weapon mark chain gone");
  assert.ok(!seg.includes("((d.seamark)?"), "weapon mark chain tail gone");
  // mark pairs exact order in table
  const m = c.match(/const _NH_WEAPON_MARKS=\[(.+?)\];/s);
  assert.ok(m);
  const pairs = [...m[1].matchAll(/\["(\w+)",(\w+)\]/g)].map((x) => [x[1], x[2]]);
  assert.deepEqual(pairs, MARKS);
  // every rule fn defined once somewhere
  for (const [, fn] of MARKS) assert.equal(all.split(`function ${fn}(`).length - 1, 1, `${fn} defined once`);
  for (const fn of ["windRuleLine","pairRuleLine","sandstormRuleLine","wishRuleLine","leakPackRuleLine","beatRuleLine","nightRuleLine","mazeRuleLine"])
    assert.equal(all.split(`function ${fn}(`).length - 1, 1, `${fn} defined once`);
});

test("stub equivalence: runner semantics (order, separators, LANG/noarg, multi-fire)", () => {
  let log = [];
  const stub = (name) => (...a) => { log.push([name, ...a]); return `<${name}>`; };
  const names = ["windRuleLine","pairRuleLine","sandstormRuleLine","wishRuleLine","danceRuleLine","leakPackRuleLine","beatRuleLine","nightRuleLine","mazeRuleLine","garudaRuleLine"];
  const env = { LANG: "zht", STEPPE_IDS: ["rangda"], DESERT_IDS: [], JINN_IDS: ["tiamat"] };
  for (const n of names) env[n] = stub(n);
  const a = c.indexOf("/* NH-POLISH29");
  const b = c.indexOf("function codexEntries(){");
  const block = c.slice(a, b);
  // weapon table references fns not in env; stub them too
  for (const [, fn] of MARKS) if (!env[fn]) env[fn] = stub(fn);
  const make = new Function(...Object.keys(env), block + "; return {_nhCodexMidTag,_nhWeaponMarkTag,_NH_CODEX_MID,_NH_WEAPON_MARKS};");
  const { _nhCodexMidTag, _nhWeaponMarkTag, _NH_CODEX_MID, _NH_WEAPON_MARKS } = make(...Object.values(env));
  assert.equal(_NH_CODEX_MID.length, 12);
  assert.equal(_NH_WEAPON_MARKS.length, 25);
  // barong: beat() + leakPack() then dance/night/maze(LANG)
  log = [];
  assert.equal(_nhCodexMidTag("T", "barong", {}), "T ・ <beatRuleLine> ・ <leakPackRuleLine> ・ <danceRuleLine> ・ <nightRuleLine> ・ <mazeRuleLine>");
  assert.deepEqual(log, [["beatRuleLine"],["leakPackRuleLine"],["danceRuleLine","zht"],["nightRuleLine","zht"],["mazeRuleLine","zht"]]);
  // rangda in STEPPE_IDS: wind + dance + leakPack/beat multi-fire
  log = [];
  assert.equal(_nhCodexMidTag("T", "rangda", {}), "T ・ <windRuleLine> ・ <danceRuleLine> ・ <leakPackRuleLine> ・ <beatRuleLine>");
  // tiamat in JINN_IDS: wish + literal
  log = [];
  const tt = _nhCodexMidTag("T", "tiamat", {});
  assert.ok(tt.startsWith("T ・ <wishRuleLine> ・ 災變母題第一格"));
  // motifChain row + unknown clean
  log = [];
  assert.equal(_nhCodexMidTag("T", "unknown", { motifChain: "world_serpent" }), "T ・ <garudaRuleLine>");
  assert.equal(_nhCodexMidTag("T", "constructor", {}), "T");
  assert.equal(_nhCodexMidTag("T", "__proto__", {}), "T");
  // weapon: none / all / flood twice
  log = []; assert.equal(_nhWeaponMarkTag({}), ""); assert.equal(log.length, 0);
  log = [];
  const allD = Object.fromEntries(MARKS.map(([f]) => [f, 1]));
  const out = _nhWeaponMarkTag(allD);
  assert.equal(log.length, 25);
  assert.deepEqual(log.map((x) => x[0]), MARKS.map(([, fn]) => fn));
  assert.ok(log.every((x) => x[1] === "zht"));
  assert.ok(out.startsWith(" ・ <garudaRuleLine>"));
});
