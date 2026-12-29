// The site is the whole repo behind an allowlist (_routes.json) and a 404 function. The dawn-publish workflow checks it
// after a push, when it is already live; this checks the same rule before. A mirror push that drops one of the guard
// files fails here too, because they are read below.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { root } from "./lib/play-src.mjs";

const read = f => readFileSync(join(root, f), "utf8");
const routes = JSON.parse(read("_routes.json"));
// Pages bundles the two JSON imports; plain Node wants an import attribute, so they are handed in here.
const { onRequest } = await import("data:text/javascript," + encodeURIComponent(read("functions/_middleware.js")
  .replace(/^import routes from .*$/m, `const routes=${JSON.stringify(routes)};`)
  .replace(/^import config from .*$/m, `const config=${read("dawn-publish.json")};`)));

/** What a visitor gets: Pages serves an excluded path itself, everything else runs the function. */
async function visit(path, method = "GET") {
  const url = new URL(path, "https://nighthunt.dawnstudio.app");
  if (routes.exclude.some(r => (r.endsWith("*") ? url.pathname.startsWith(r.slice(0, -1)) : url.pathname === r))) return { status: 200 };
  const r = await onRequest({ request: new Request(url, { method }), next: async () => new Response("served"), env: { ASSETS: { fetch: async u => new Response("not found page " + new URL(u).pathname) } } });
  return { status: r.status, body: await r.text(), cache: r.headers.get("cache-control") };
}
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);

test("every repo-only file answers 404", async () => {
  const inner = tracked.filter(f => /^(\.|tests\/|tools\/|functions\/|logo-candidates\/|README|_|dawn-publish)/.test(f));
  assert.ok(inner.length > 80, `only ${inner.length} repo-only files found`);
  const served = [];
  for (const f of inner) if ((await visit("/" + f)).status !== 404) served.push(f);
  assert.deepEqual(served, []);
});

test("every file the game page, the manifest and the worker name is served", async () => {
  const named = new Set(["/", "/play/", "/robots.txt", "/sitemap.xml", "/manifest.webmanifest", "/sw.js"]);
  for (const f of ["index.html", "play/index.html", "sw.js", "manifest.webmanifest"]) for (const m of read(f).matchAll(/["'](\/(?!\/)[\w./-]+\.(?:js|png|ico|webmanifest)(?:\?[^"']*)?)["']/g)) named.add(m[1]);
  assert.ok(named.size > 12, [...named].join(" "));
  for (const p of named) assert.equal((await visit(p)).status, 200, p);
});

test("the short spellings of a public page work, a path that climbs out of it does not", async () => {
  for (const p of ["/index.html", "/play", "/play/index.html"]) assert.equal((await visit(p)).status, 200, p);
  for (const p of ["/play/../README.md", "/play/%2e%2e/tests/package.json", "/tests", "/tests/", "/.git/config", "/README"]) assert.equal((await visit(p)).status, 404, p);
});

test("the 404 shows the site's own page, is never cached, and HEAD has no body", async () => {
  assert.deepEqual(await visit("/tests/package.json"), { status: 404, body: "not found page /404", cache: "no-store" });
  assert.deepEqual(await visit("/tests/package.json", "HEAD"), { status: 404, body: "", cache: "no-store" });
});
