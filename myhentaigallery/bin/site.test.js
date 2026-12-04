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
    const file = /\/a\/123\/\d+$/.test(path) ? "reader" : path === "/a/123" ? "detail" : "list";
    return { status: 200, text: async () => fixture(file) };
  } };
  const module = create(host);
  const latest = await module.latest(1);
  assert.equal(latest.items[0].title, "Galería inventada");
  assert.equal(latest.hasNext, true);
  await module.latest(2);
  assert.equal(requests.at(-1), "https://myhentaigallery.com/gpage/2");
  const search = await module.search("demo", 1);
  assert.equal(search.hasNext, true);
  await module.search("a b", 2);
  assert.equal(requests.at(-1), "https://myhentaigallery.com/search/2?query=a%20b");
  const details = await module.details("a/123");
  const guards = await import(pathToFileURL(`${repo}/packages/core/dist/runtimes/contractShape.js`).href);
  assert.equal(guards.detailsShapeViolation(details), undefined);
  assert.equal(guards.pageShapeViolation(latest), undefined);
  assert.equal(details.chapters.length, 1);
  assert.deepEqual(details.genres, []);
  assert.equal(details.status, "unknown");
  assert.deepEqual(details.altTitles, []);
  assert.deepEqual(details.extra, {});
  const pages = await module.pages("a/123");
  assert.equal(pages.images.length, 2);
  assert.equal(guards.pagesShapeViolation(pages), undefined);
  assert.deepEqual(requests.slice(-2), ["https://myhentaigallery.com/a/123/1", "https://myhentaigallery.com/a/123/2"]);
  await assert.rejects(module.details("https://attacker.invalid/"), { code: "NOT_FOUND" });
});

test("errores HTTP y lector sin imagen se comunican al host", { skip: !repo }, async () => {
  let status = 200;
  let reader = fixture("reader");
  const host = { html: (html) => view(parseDocument(html)), fetch: async (url) => ({
    status,
    text: async () => /\/a\/123\/\d+$/.test(new URL(url).pathname) ? reader : fixture("detail"),
  }) };
  const module = create(host);
  for (const [httpStatus, code] of [[401, "BLOCKED"], [403, "BLOCKED"], [404, "NOT_FOUND"], [429, "RATE_LIMITED"], [500, "NETWORK"]]) {
    status = httpStatus;
    await assert.rejects(module.details("a/123"), { name: "ModuleError", code });
  }
  status = 200;
  reader = '<ul class="gallery-slide"><img src="https://example.invalid/image.jpg"></ul>';
  await assert.rejects(module.pages("a/123"), { name: "ModuleError", code: "PARSE" });
});
