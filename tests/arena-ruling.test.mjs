// Boss arena guard — Hector 2026-12-01 (仇恨唔准甩, no-shed aggro), first applied in fde38f1.
// Ruling: 1. wave-boss damage gate is 300 (was 340), the same radius as the engagement credit;
//         2. lair combat radius is 320, a number of its own, not derived from the wake radius 120;
//         3. a woken boss has no position leash: however far it drifts it is never sent home or healed.
//            Only the "stuck" fallback and the start of a new zone expedition may reset it;
//         4. a wake warning is cancelled by leaving the combat radius (320), not the wake circle (120).
// Why a test: wave exports replace play/ wholesale, and the last shipped gateSelfCheck still asserts the
// OLD leash reset (rows dot.cheese, kite.reset, lair.balance), so nothing else goes red on a revert.
// The engine's own functions run here against a stub world. If this is red after a wave: restore the
// behaviour in the export's source mirror too. Changes only on a new ruling from Hector; then update
// this file and .planning/rulings.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const play = new URL("../play/", import.meta.url);
// All engine chunks, so a function moving between nh-*.js files is not a failure.
const src = readdirSync(play).filter(f => /\.(js|html)$/.test(f)).sort()
  .map(f => readFileSync(new URL(f, play), "utf8")).join("\n");

function only(re, what) {
  const hits = [...src.matchAll(re)];
  assert.equal(hits.length, 1, `${what}: expected exactly 1 definition in play/, found ${hits.length}`);
  return hits[0];
}
function fnSrc(name) {
  const i = only(new RegExp(`^function ${name}\\(`, "gm"), name).index;
  for (let k = src.indexOf("{", i), depth = 0; k < src.length; k++) {
    if (src[k] === "{") depth++;
    else if (src[k] === "}" && --depth === 0) return src.slice(i, k + 1);
  }
  throw new Error(`${name}: unbalanced braces`);
}
const constSrc = name => only(new RegExp(`^const ${name} *= *[^;]+;`, "gm"), name)[0];

const CONSTS = ["LAIR_WAKE_R", "LAIR_LEASH_R", "BOSS_STUCK_S"];
const FNS = ["bossGateReason", "tickBossGate", "resetLairBoss", "lairWakeCheck", "lairWarnCancel",
  "lairWakeComplete", "wipeBossStatus", "lairById"];
const engine = new vm.Script([
  ...CONSTS.map(constSrc), ...FNS.map(fnSrc),
  `globalThis.api = { ${[...CONSTS, ...FNS].join(", ")} };`,
].join("\n"));

// One lair at (1000,1000), camp far away, main map (no zone run).
function world({ boss = {}, lair = {}, player = {} } = {}) {
  const l = { id: "L", name: "L", x: 1000, y: 1000, alive: true, woken: true, warnAt: null, wasIn: true, ...lair };
  const b = { type: "b", boss: true, lairId: "L", x: 1000, y: 1000, r: 20, hp: 500, maxHp: 1000,
    woken: true, engageT: 100, lastActNearT: 100, lastDmgT: 0, dashState: 0, ...boss };
  const G = { time: 100, wave: 9, zoneRun: null, player: { x: 1000, y: 1000, ...player },
    enemies: [b], lairs: [l], eprojs: [], rings: [] };
  const noop = () => {};
  const ctx = vm.createContext({ G, Math, WORLD: { w: 20000, h: 20000 }, CAMP_SAFE_R: 200, MONSTER_CORE: {},
    DORMANT: { hear_r: 180, aware_rate: 0, aware_decay: 0, noise_move: 1, noise_still: 0, rage_window_s: 2 },
    lairUnlocked: () => true, lairWarnStart: noop, spawnLairBoss: () => null,
    dmgNum: noop, announceEvent: noop, sfx: { boss: noop }, t: k => k });
  engine.runInContext(ctx);
  return { G, b, l, api: ctx.api };
}
const waveBoss = { lairId: null, waveBoss: true, homeX: 1000, homeY: 1000 };

test("wave boss takes damage up to 300 and none beyond", () => {
  for (const [d, want] of [[0, null], [300, null], [301, "outofarena"], [339, "outofarena"]]) {
    const { api, b } = world({ boss: waveBoss, player: { x: 1000 + d } });
    assert.equal(api.bossGateReason(b), want, `player ${d} from the wave boss`);
  }
});

test("wave boss engagement credit uses the same 300", () => {
  for (const [d, credited] of [[299, true], [301, false]]) {
    const { api, b, G } = world({ boss: { ...waveBoss, lastActNearT: 99 }, player: { x: 1000 + d } });
    api.tickBossGate(0.1);
    assert.equal(b.lastActNearT === G.time, credited, `credit at ${d}`);
  }
});

test("lair combat radius is 320, wake is 120, and neither is derived from the other", () => {
  const { api } = world();
  assert.equal(api.LAIR_LEASH_R, 320);
  assert.equal(api.LAIR_WAKE_R, 120);
  assert.match(constSrc("LAIR_LEASH_R"), /= *320;$/, "combat radius must stay a plain number");
});

test("lair boss takes damage with the player up to 320 from the lair and none beyond", () => {
  for (const [d, want] of [[121, null], [193, null], [320, null], [321, "outofarena"]]) {
    const { api, b } = world({ player: { x: 1000 + d } });
    assert.equal(api.bossGateReason(b), want, `player ${d} from the lair`);
  }
});

test("no leash: a woken lair boss far from its lair is not sent home, healed or put to sleep", () => {
  for (const d of [193, 321, 1000, 5000]) {
    const { api, b, l, G } = world({ boss: { x: 1000 + d }, player: { x: 1050 + d } });
    for (let i = 0; i < 300; i++) { G.time += 0.1; b.lastDmgT = G.time; api.tickBossGate(0.1); }
    assert.deepEqual([b.x, b.hp, b.woken, !!b.resetting, l.woken], [1000 + d, 500, true, false, true], `boss ${d} from the lair`);
  }
});

test("no leash: outrunning the boss does not reset it either", () => {
  const { api, b, G } = world({ boss: { x: 2000 }, player: { x: 9000 } });
  for (let i = 0; i < 300; i++) { G.time += 0.1; api.tickBossGate(0.1); }
  assert.deepEqual([b.x, b.hp, b.woken], [2000, 500, true]);
});

test("stuck fallback still resets (proves the no-leash tests can see a reset)", () => {
  const { api, b, G } = world({ boss: { x: 2000 }, player: { x: 9000 } });
  for (let i = 0; i < 100; i++) { G.time += 0.1; b.lastDmgT = G.time; api.tickBossGate(0.1); }
  assert.deepEqual([b.x, b.hp, b.woken, G.bossStuckResets], [1000, 1000, false, 1]);
});

test("only the stuck fallback and a new zone expedition call resetLairBoss", () => {
  const calls = [...src.matchAll(/(?<!function )\bresetLairBoss\(([^)]*)\)/g)].map(m => m[1].split(",").at(-1).trim());
  assert.deepEqual(calls.sort(), ['"stuck"', '"zone"']);
});

test("wake warning survives inside 320 and is cancelled beyond it", () => {
  for (const [d, kept] of [[121, true], [319, true], [321, false]]) {
    const { api, l } = world({ boss: { woken: false }, lair: { woken: false, warnAt: 103 }, player: { x: 1000 + d } });
    api.lairWakeCheck(l);
    assert.equal(l.warnAt === 103, kept, `player ${d} from the lair during the warning`);
  }
});
