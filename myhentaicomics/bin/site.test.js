import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import create from "../module.js";

const repo = process.env.RYUUNEST_REPO;
const require = repo ? createRequire(`${repo}/packages/core/package.json`) : undefined;
const { parseDocument } = require ? require("htmlparser2") : {};
const { selectAll } = require ? require("css-select") : {};
const text = (node) => node.type === "text" ? node.data : (node.children ?? []).map(text).join("");
const view = (node) => ({ attr: (key) => node.attribs?.[key], text: () => text(node), select: (s) => selectAll(s, node).map(view) });
const fixture = (name) => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), "utf8");

test("listas, búsqueda, ficha y lector usan las rutas y estructuras observadas", { skip: !repo }, async () => {
  const requests = [];
  const host = { html: (html) => view(parseDocument(html)), fetch: async (url) => {
    requests.push(url);
    const path = new URL(url).pathname;
    const file = /\/gallery\/show\/123\/\d+$/.test(path) ? "reader" : path === "/gallery/thumbnails/123" ? "detail" : "list";
    return { status: 200, text: async () => fixture(file) };
  } };
  const module = create(host);
  const latest = await module.latest(1);
  assert.equal(latest.items[0].title, "Galería inventada");
  assert.equal(latest.hasNext, true);
  await module.latest(2);
  assert.equal(requests.at(-1), "https://myhentaicomics.com/gallery/2");
  const search = await module.search("demo", 1);
  assert.equal(search.hasNext, true);
  await module.search("a b", 2);
  assert.equal(requests.at(-1), "https://myhentaicomics.com/search/2?query=a%20b");
  const details = await module.details("gallery/thumbnails/123");
  const guards = await import(pathToFileURL(`${repo}/packages/core/dist/runtimes/contractShape.js`).href);
  assert.equal(guards.detailsShapeViolation(details), undefined);
  assert.equal(guards.pageShapeViolation(latest), undefined);
  assert.equal(details.chapters.length, 1);
  assert.deepEqual(details.genres, []);
  assert.equal(details.status, "unknown");
  assert.deepEqual(details.altTitles, []);
  assert.deepEqual(details.extra, {});
  const pages = await module.pages("gallery/thumbnails/123");
  assert.equal(pages.images.length, 2);
  assert.equal(guards.pagesShapeViolation(pages), undefined);
  assert.deepEqual(requests.slice(-2), ["https://myhentaicomics.com/gallery/show/123/1", "https://myhentaicomics.com/gallery/show/123/2"]);
  await assert.rejects(module.details("https://attacker.invalid/"), { code: "NOT_FOUND" });
});

test("errores HTTP y lector sin imagen se comunican al host", { skip: !repo }, async () => {
  let status = 200;
  let reader = fixture("reader");
  const host = { html: (html) => view(parseDocument(html)), fetch: async (url) => ({
    status,
    text: async () => /\/gallery\/show\/123\/\d+$/.test(new URL(url).pathname) ? reader : fixture("detail"),
  }) };
  const module = create(host);
  for (const [httpStatus, code] of [[401, "BLOCKED"], [403, "BLOCKED"], [404, "NOT_FOUND"], [429, "RATE_LIMITED"], [500, "NETWORK"]]) {
    status = httpStatus;
    await assert.rejects(module.details("gallery/thumbnails/123"), { name: "ModuleError", code });
  }
  status = 200;
  reader = '<ul class="gallery-slide"><img src="https://example.invalid/image.jpg"></ul>';
  await assert.rejects(module.pages("gallery/thumbnails/123"), { name: "ModuleError", code: "PARSE" });
});

test("búsqueda sin resultados y páginas ordenadas", { skip: !repo }, async () => {
  const host = { html: (html) => view(parseDocument(html)), fetch: async (url) => {
    const path = new URL(url).pathname;
    let html = '<div class="pagination"></div>';
    if (path === '/gallery/thumbnails/123') html = fixture('detail');
    if (path.startsWith('/gallery/show/123/')) {
      const number = path.split('/').at(-1);
      html = `<ul class="gallery-slide"><li><img src="https://cdn.myhentaicomics.com/demo/${number}.jpg"></li></ul>`;
    }
    return { status: 200, text: async () => html };
  } };
  const module = create(host);
  assert.deepEqual(await module.search('sin resultados', 1), { items: [], hasNext: false });
  const pages = await module.pages('gallery/thumbnails/123');
  assert.deepEqual(pages.images.map((image) => image.url), [
    'https://cdn.myhentaicomics.com/demo/1.jpg',
    'https://cdn.myhentaicomics.com/demo/2.jpg',
  ]);
});
