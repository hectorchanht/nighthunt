// sw.js decides which bytes a returning player gets. A mistake here is invisible to every test that opens a fresh page,
// and stays on phones after the site is fixed. Runs the shipped worker in a sandbox with a fake cache and network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { root } from "./lib/play-src.mjs";

const HOST = "https://nighthunt.dawnstudio.app";
const res = (body, ok = true) => ({ body, ok, status: ok ? 200 : 503, clone() { return res(body, ok); } });

/** The worker with its caches; net(url) answers the network or throws like a phone without signal. */
function worker(net, missing = () => false) {
  const stores = new Map(), on = {}, log = [];
  const key = r => (typeof r === "string" ? new URL(r, HOST).href : r.url);
  const open = async n => {
    if (!stores.has(n)) stores.set(n, new Map());
    const s = stores.get(n);
    return { put: async (r, v) => void s.set(key(r), v), addAll: async l => { if (l.some(u => missing(u))) throw new TypeError("Failed to fetch"); for (const u of l) s.set(key(u), res("core " + u)); } };
  };
  const caches = { open, keys: async () => [...stores.keys()], delete: async n => stores.delete(n), match: async r => { for (const s of stores.values()) if (s.has(key(r))) return s.get(key(r)); } };
  const self = { addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => log.push("skipWaiting"), clients: { claim: async () => log.push("claim") } };
  vm.runInNewContext(readFileSync(join(root, "sw.js"), "utf8"), { self, caches, URL, location: { origin: HOST }, fetch: async r => { log.push("net " + r.url); return net(r.url); } });
  const wait = async (type, ev = {}) => { let p; on[type]({ waitUntil: x => { p = x; }, ...ev }); await p; };
  const get = async (path, over = {}) => {
    let p; on.fetch({ request: { url: new URL(path, HOST).href, method: "GET", mode: "cors", ...over }, respondWith: x => { p = x; } });
    if (!p) return "browser"; // the worker left the request alone
    const r = await p; await new Promise(setImmediate); // let the background cache write land
    return r?.body;
  };
  return { stores, log, install: () => wait("install"), activate: () => wait("activate"), get };
}
const offline = () => { throw new TypeError("Failed to fetch"); };

test("install stores the whole core list, and every file on it is in the repo", async () => {
  const w = worker(offline); await w.install();
  const urls = [...[...w.stores.values()][0].keys()].filter(u => u.startsWith(HOST + "/")).map(u => new URL(u).pathname);
  assert.ok(urls.includes("/play/") && urls.length > 8, urls.join(" "));
  // addAll is all-or-nothing: one missing file and no player gets the new worker
  for (const u of urls) assert.ok(existsSync(join(root, u.endsWith("/") ? u + "index.html" : u)), `${u} is on the core list but not in the repo`);
  assert.ok(w.log.includes("skipWaiting"));
});

test("a new version removes the caches of the old ones", async () => {
  const w = worker(offline); w.stores.set("nighthunt-old", new Map()); await w.install(); await w.activate();
  assert.equal(w.stores.size, 1); assert.ok(!w.stores.has("nighthunt-old")); assert.ok(w.log.includes("claim"));
});

test("the game: newest from the network, and that copy is what plays offline", async () => {
  let net = () => res("build 2");
  const w = worker(u => net(u)); await w.install();
  assert.equal(await w.get("/play/", { mode: "navigate" }), "build 2");
  assert.equal(await w.get("/play/nh-a.js?v=new"), "build 2");
  net = offline;
  assert.equal(await w.get("/play/", { mode: "navigate" }), "build 2");
  assert.equal(await w.get("/play/nh-a.js?v=new"), "build 2");
});

test("offline straight after install: the page and every script it loads come from the cache", async () => {
  const w = worker(offline); await w.install();
  const scripts = [...readFileSync(join(root, "play/index.html"), "utf8").matchAll(/<script[^>]* src="(\/play\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(scripts.length >= 4);
  for (const u of ["/play/", ...scripts]) assert.equal(await w.get(u), "core " + u);
});

test("art comes from the cache first; other sites and posts are left to the browser", async () => {
  const w = worker(() => res("net")); await w.install();
  assert.equal(await w.get("/logo.png"), "core /logo.png");
  assert.equal(await w.get("/new.png"), "net"); assert.equal(await w.get("/new.png"), "net");
  assert.equal(w.log.filter(l => l.endsWith("/new.png")).length, 1, "the second read must not use the network");
  assert.equal(await w.get("https://us.i.posthog.com/batch/"), "browser");
  assert.equal(await w.get("/play/", { method: "POST" }), "browser");
});

// Known bug, reported in .planning/todos/pending/sw-caches-error-pages.md: neither branch looks at r.ok.
test("a server error never replaces the offline copy of the game", { todo: "product bug: sw.js caches a 503" }, async () => {
  let net = () => res("503 page", false);
  const w = worker(u => net(u)); await w.install(); await w.get("/play/", { mode: "navigate" }); net = offline;
  assert.equal(await w.get("/play/", { mode: "navigate" }), "core /play/");
});
test("a server error for a picture is not kept until the next version", { todo: "product bug: sw.js caches a 503" }, async () => {
  let net = () => res("503 page", false);
  const w = worker(u => net(u)); await w.install(); await w.get("/new.png"); net = () => res("picture");
  assert.equal(await w.get("/new.png"), "picture");
});

test("the shared Dawn libs: newest from the network, the saved copy offline, and a lib that is down does not stop the install", async () => {
  const libs = [...readFileSync(join(root, "play/index.html"), "utf8").matchAll(/<script src="(https:\/\/dawnstudio\.app\/lib\/dawn-(?:glyph|map)\/[^"]+)"/g)].map(m => m[1]);
  assert.equal(libs.length, 2);
  let net = () => res("lib 2");
  const w = worker(u => net(u)); await w.install();
  for (const u of libs) { net = offline; assert.equal(await w.get(u), "core " + u); net = () => res("lib 2"); assert.equal(await w.get(u), "lib 2"); net = offline; assert.equal(await w.get(u), "lib 2"); }
  const down = worker(offline, u => u.startsWith("https://dawnstudio.app/")); await down.install();
  assert.ok(down.log.includes("skipWaiting")); assert.equal(await down.get("/play/", { mode: "navigate" }), "core /play/");
});
