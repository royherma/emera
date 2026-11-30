import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import worker from "../src/worker.js";
import { isKnownRoute } from "../src/appRoutes.js";

const PUBLIC = fileURLToPath(new URL("../public", import.meta.url));
const APP_DIR = fileURLToPath(new URL("../../mobile/src/app", import.meta.url));
const SHELL = "<!doctype html><title>app shell</title>";

const ASSETS = {
  async fetch(request) {
    const path = decodeURIComponent(new URL(request.url).pathname);
    const file = PUBLIC + (path.endsWith("/") ? `${path}index.html` : path);
    if (!existsSync(file) || !statSync(file).isFile()) return new Response("missing", { status: 404 });
    const type = file.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream";
    return new Response(readFileSync(file), { headers: { "content-type": type } });
  },
};

globalThis.HTMLRewriter ??= class {
  on() { return this; }
  transform(res) { return res; }
};

const APP = {
  async fetch(request) {
    if (new URL(request.url).pathname === "/sw.js") return new Response("//", { headers: { "content-type": "text/javascript" } });
    if (request.headers.has("if-none-match")) return new Response(null, { status: 304 });
    return new Response(SHELL, { headers: { "content-type": "text/html; charset=utf-8", etag: '"a"' } });
  },
};

const get = (path, init) => worker.fetch(new Request(`https://emera.social${path}`, init), { ASSETS, APP, FUNDING: "on" }, { waitUntil() {} });

test("unknown paths are 404 noindex and still carry the app shell", async () => {
  for (const path of ["/zz-404-probe-x", "/zz/404/probe", "/feed/zz", "/u", "/p/a/b", "/@", "/.well-known/zz"]) {
    const res = await get(path);
    assert.equal(res.status, 404, path);
    assert.equal(res.headers.get("x-robots-tag"), "noindex", path);
    assert.equal(await res.text(), SHELL, path);
  }
});

test("a cached copy of an unknown path still answers 404", async () => {
  assert.equal((await get("/zz-404-probe-x", { headers: { "if-none-match": '"a"' } })).status, 404);
  assert.equal((await get("/zz-404-probe-x", { method: "HEAD" })).status, 404);
});

test("home, handles, app routes and app files keep 200", async () => {
  for (const path of ["/", "/@someone", "/%40someone", "/p/abc123", "/feed", "/feed/", "/sign-in", "/u/someone", "/fund/2026-11", "/(tabs)/feed", "/offline", "/sw.js"]) {
    assert.equal((await get(path)).status, 200, path);
  }
  assert.equal((await get("/", { headers: { cookie: "em_in=1" } })).status, 200);
});

test("every sitemap URL is 200", async () => {
  const urls = [...readFileSync(`${PUBLIC}/sitemap.xml`, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  assert.ok(urls.length > 0);
  for (const path of urls) assert.equal((await get(path)).status, 200, path);
});

test("every app screen file is a known route", () => {
  const routes = readdirSync(APP_DIR, { recursive: true })
    .filter((f) => /\.tsx$/.test(f) && !/(^|\/)(_|\+)/.test(f))
    .map((f) => `/${f.replace(/\.tsx$/, "").replace(/(^|\/)index$/, "").replace(/\[[^\]]+\]/g, "x")}`);
  assert.ok(routes.length > 30);
  for (const route of routes) {
    assert.ok(isKnownRoute(route), `add ${route} to src/appRoutes.js`);
    assert.ok(isKnownRoute(route.replace(/\/\((auth|tabs)\)/, "")), `add ${route} to src/appRoutes.js`);
  }
});
