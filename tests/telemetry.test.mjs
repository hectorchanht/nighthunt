// Production errors reach us only through the page's own error channel, and a player can switch it off. If either half
// breaks, nothing on screen changes. Reads what window.DA hands to sendBeacon; the stub keeps it, so nothing is sent. NH_URL=https://… judges the deployed game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openPlay } from "./lib/play-page.mjs";

let game;
const js = body => game.js(body);
before(async () => {
  game = await openPlay();
  await js(`DA.flush(); window.SENT=[]; navigator.sendBeacon=(u,b)=>{ SENT.push(b); return true };
    window.E={ err(msg,line){ window.dispatchEvent(new ErrorEvent("error",{message:msg,filename:location.origin+"/play/nh-c.js?v=1",lineno:line||1,colno:2,error:new Error(msg)})); } };`);
});
/** Every event handed over since the last call. */
const sent = () => game.page.evaluate(`Promise.all(SENT.splice(0).map(b=>b.text())).then(l=>JSON.stringify(l.flatMap(t=>JSON.parse(t).batch)))`, { awaitPromise: true }).then(JSON.parse);
const errors = async () => (await sent()).filter(e => e.event === "error").map(e => e.properties);
after(() => game?.close());

test("an uncaught error is sent at once and only once, with where it happened and without personal text", async () => {
  await js(`E.err("boom for player@example.com"); E.err("boom for player@example.com")`);
  const got = await errors(); assert.equal(got.length, 1); const r = { p: got[0] };
  assert.equal(r.p.game, "nighthunt"); assert.ok(r.p.game_version);
  const text = JSON.stringify(r.p);
  assert.match(text, /nh-c\.js/); assert.match(text, /boom/); assert.doesNotMatch(text, /player@example|\?v=1/);
  assert.deepEqual([r.p.$ip, r.p.$process_person_profile], ["0.0.0.0", false]);
});

test("a storm of different errors is capped at the page limit", async () => {
  await js(`for(let i=0;i<50;i++) E.err("storm "+"x".repeat(i),i+2)`);
  assert.equal((await errors()).length, (await js("return DA._state.errorLimit")) - 1, "the first test used one");
});

test("the settings switch turns collection off: nothing is queued, the id is gone, and a new visit stays silent", async () => {
  const r = await js(`refreshPauseSettings(); $("setAnalyticsBtn").click(); const n=SENT.length, before=NH_TEL.total; DA.track("run_start",{}); DA._state.errorsSent=0; E.err("after opt-out",99); DA.flush();
    return {sent:SENT.length-n,queued:DA._state.queue.length,local:NH_TEL.total-before,id:localStorage.getItem("dawn-anon-id"),off:localStorage.getItem("dawn-analytics-off")}`);
  assert.deepEqual(r, { sent: 0, queued: 0, local: 0, id: null, off: "1" });
  await js("window.__old=1; setTimeout(()=>location.reload(),0)");
  await game.page.waitFor('!window.__old && document.readyState==="complete" && window.__nhReady');
  assert.deepEqual(await js(`return {on:DA._state.enabled,queue:DA._state.queue.length,id:localStorage.getItem("dawn-anon-id")}`), { on: false, queue: 0, id: null });
});
