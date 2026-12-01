import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import create from '../module.js';

const require = createRequire(`${process.env.RYUUNEST_REPO}/packages/core/package.json`);
const { parseDocument } = require('htmlparser2');
const { selectAll } = require('css-select');
const shapes = require(`${process.env.RYUUNEST_REPO}/packages/core/dist/runtimes/contractShape.js`);
const view = (node) => ({ attr: (name) => node.attribs?.[name], text: () => node.type === 'text' ? node.data : (node.children || []).map((child) => view(child).text()).join(''), select: (selector) => selectAll(selector, node).map(view) });
const fixture = (name) => readFileSync(new URL(`fixtures/${name}.html`, import.meta.url), 'utf8');
const requests = [];
const host = { html: (html) => view(parseDocument(html)), fetch: async (url) => { requests.push(url); const name = url.includes('view_uploads') ? 'reader' : url.includes('/library/') ? 'detail' : url.includes('/biblioteca') ? 'library' : 'home'; return { status: 200, text: async () => fixture(name) }; } };
test('catálogo, búsqueda y paginación', async () => {
  const mod = create(host);
  assert.equal((await mod.home()).sections.length, 4);
  assert.equal(shapes.homeShapeViolation(await mod.home()), undefined);
  assert.equal((await mod.popular(1)).items[0].title, 'Serie inventada');
  assert.equal((await mod.latest(1)).hasNext, true);
  assert.equal((await mod.search('serie', 2, { tags: ['123'] })).items.length, 1);
  assert.match(requests.at(-1), /tags%5B%5D=123/);
  assert.equal((await mod.filters())[1].options[0].value, '123');
});
test('ficha y lectura respetan el orden', async () => {
  const mod = create(host);
  const detail = await mod.details('/library/hentai/1/serie-inventada');
  assert.equal(shapes.detailsShapeViolation(detail), undefined);
  assert.equal(detail.chapters[0].id, '1');
  const result = await mod.pages('1');
  assert.equal(shapes.pagesShapeViolation(result), undefined);
  assert.deepEqual(result.images.map((item) => item.url), ['https://storage.tmohentai.app/mangas/1/1.webp', 'https://storage.tmohentai.app/mangas/1/2.webp']);
});
