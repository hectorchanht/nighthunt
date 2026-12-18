// NH-POLISH47 (2026-12-18): 157 BlastResolve + 181 twin Burst + 149 twin
// Echo uniform bodies -> 3 shared helpers; names/call sites/strings/
// evaluation order verbatim, bespoke variants untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const play = join(dirname(fileURLToPath(import.meta.url)), "..", "play");
const b = readFileSync(join(play, "nh-b.js"), "utf8");
const c = readFileSync(join(play, "nh-c.js"), "utf8");
const count = (s, sub) => s.split(sub).length - 1;

test("helpers defined once in nh-b, marker present, call counts exact", () => {
  assert.ok(b.includes("NH-POLISH47"));
  for (const h of ["_nhBlastResolve", "_nhTwinBurst", "_nhTwinEcho"]) {
    assert.equal(count(b, `function ${h}(`), 1, h);
    assert.equal(count(c, `function ${h}(`), 0, h);
  }
  assert.equal(count(b, "return _nhBlastResolve("), 157);
  assert.equal(count(b, "return _nhTwinBurst("), 181);
  assert.equal(count(b, "return _nhTwinEcho("), 149);
});

test("uniform bodies gone, sentinels + bespoke intact", () => {
  assert.equal(count(b, "c.stoneT=Math.max(c.stoneT||0,"), 1); // helper only
  assert.equal(count(b, "if(c) c.bursting=1;"), 1); // helper only
  assert.equal(count(b, "c.echoing=1; o.hp-=echo;"), 1); // helper only
  assert.ok(b.includes('function liaoBlastResolve290(st,p){ return _nhBlastResolve(st,p,()=>liaoBlastInside290(st,p),()=>wailakiState290(),()=>WAILAKI290.liaotide290,"漻裂擊","緩速","#fff3e0",()=>wailakiHurt290(liaoBlastDmg290(),"漻裂擊","#fff3e0")); }'));
  assert.ok(b.includes('function dualtideBlastResolve189(st,p){ return _nhBlastResolve(st,p,()=>dualtideBlastInside189(st,p),()=>kwakState189(),()=>KWAK189.dualtide189,"雙首石瞳","石化","#f7e8d8",()=>kwakHurt189(dualtideBlastDmg189(),"雙首石瞳","#f7e8d8")); }'));
  assert.ok(b.includes('function twinwailakiresoBurst290(){ return _nhTwinBurst(()=>wailakiState290(),()=>twinwailakiresoBurstRadius290(),()=>twinwailakiresoBurstDmg290(),"雙漻裂擊","#fffaf0"); }'));
  assert.ok(b.includes('function wailakiEcho290(e,dmg){ return _nhTwinEcho(e,dmg,()=>wailakiState290(),()=>wailakiOther290(e),()=>hasRuneCond("twinwailakiresoWard290")?WAILAKI290.twinwailakireso290.runeEchoPct:WAILAKI290.twinwailakireso290.echoPct,"雙漻迴響"); }'));
  // bespoke variants stay verbatim
  assert.ok(b.includes("function totemtideBlastResolve188(st,p){"));
  assert.ok(b.includes("function phantomBurst(e){"));
  assert.ok(b.includes("function enemyInEcho(e){"));
});

test("helper semantics: guards, order, throw paths", () => {
  const src = ["_nhBlastResolve", "_nhTwinBurst", "_nhTwinEcho"]
    .map(h => b.match(new RegExp("function " + h + "[^\\n]*"))[0]).join("\n");
  const log = [];
  const G = { player: { x: 0, y: 0 }, enemies: [
    { x: 0, y: 0, r: 14, hp: 100, dead: false },
    { x: 999, y: 999, r: 14, hp: 50, dead: false } ] };
  const { _nhBlastResolve, _nhTwinBurst, _nhTwinEcho } = new Function(
    "G", "dmgNum", "killEnemy",
    src + "\nreturn {_nhBlastResolve,_nhTwinBurst,_nhTwinEcho};")(
    G, (...a) => log.push(["dmgNum", ...a]),
    e => { log.push(["kill", e.hp]); e.dead = true; });
  // BlastResolve hit: stoneT raised, label, hurt result returned
  const st = { stoneT: 1 };
  const r1 = _nhBlastResolve({ x: 0, y: 0 }, { x: 5, y: 6 },
    () => true, () => st, () => ({ petrifyS: 2.5, petrifySpdMul: 0.5 }),
    "漻裂擊", "緩速", "#fff3e0", () => 34);
  assert.equal(r1, 34); assert.equal(st.stoneT, 2.5);
  assert.deepEqual(log.at(-1), ["dmgNum", 5, -58, "漻裂擊・緩速 2.5 秒（移速 ×0.5）", "#fff3e0", true]);
  // miss + null guards never touch state/hurt
  const boom = () => { throw new Error("boom"); };
  assert.equal(_nhBlastResolve({ x: 0, y: 0 }, { x: 5, y: 6 },
    () => false, boom, boom, "n", "緩速", "#c", boom), 0);
  assert.equal(_nhBlastResolve(null, { x: 0, y: 0 }, boom, boom, boom, "n", "w", "#c", boom), 0);
  // Burst: radius gate, bursting flag reset, kill path
  const cState = {};
  assert.equal(_nhTwinBurst(() => cState, () => 100, () => 200, "雙漻裂擊", "#fffaf0"), 1);
  assert.equal(cState.bursting, 0);
  assert.equal(G.enemies[0].dead, true); assert.equal(G.enemies[1].hp, 50);
  // Echo: pct applied, echoing reset; guards short-circuit before other/pct
  const eState = {}; const other = { x: 1, y: 2, r: 14, hp: 100, dead: false };
  assert.equal(_nhTwinEcho({}, 40, () => eState, () => other, () => 0.25, "雙漻迴響"), 10);
  assert.equal(other.hp, 90); assert.equal(eState.echoing, 0);
  assert.equal(_nhTwinEcho({}, 40, () => ({ echoing: 1 }), boom, boom, "x"), 0);
  assert.equal(_nhTwinEcho({}, 0, () => ({}), boom, boom, "x"), 0);
  assert.equal(_nhTwinEcho({}, 40, () => ({}), () => null, boom, "x"), 0);
});
