import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import create from '../module.js';

const require = createRequire(resolve('../RyuuNest/packages/core/package.json'));
const { parseDocument } = require('htmlparser2');
const { selectAll } = require('css-select');
const fixture = name => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const wrap = node => ({ attr: key => node.attribs?.[key], text: () => node.type === 'text' ? node.data : (node.children ?? []).map(n => wrap(n).text()).join(''), select: css => selectAll(css, node).map(wrap) });
function mock(calls = []) {
  return { html: text => wrap(parseDocument(text)), fetch: async (url, options = {}) => {
    calls.push({ url, options });
    const u = new URL(url);
    const file = u.pathname === '/' ? 'home.html' : u.pathname === '/manga/sol-inventado' ? 'details.html' : u.pathname === '/manga/catalog' ? 'catalog.json' : u.pathname.startsWith('/manga/chapter/') ? 'chapter.json' : 'chapters.json';
    return { status: 200, text: async () => fixture(file) };
  }};
}
test('home ofrece las tres secciones observadas', async () => {
  const sections = (await create(mock()).home()).sections;
  assert.deepEqual(sections.map(s => s.items[0].title), ['Sol inventado', 'Luna inventada', 'Estrella inventada']);
  assert.equal(sections[1].items.length, 1);
});
test('popular, latest y list devuelven la sección pedida', async () => {
  const mod = create(mock());
  assert.equal((await mod.popular(1)).items[0].id, 'sol-inventado');
  assert.equal((await mod.latest(1)).items[0].id, 'estrella-inventada');
  assert.equal((await mod.list('new', 1)).items[0].id, 'luna-inventada');
  assert.equal((await mod.list('new', 2)).hasNext, false);
});
test('search envía consulta y página al catálogo', async () => {
  const calls = [], result = await create(mock(calls)).search('sol', 2);
  assert.equal(result.items[0].title, 'Sol inventado');
  assert.equal(result.hasNext, true);
  assert.deepEqual(JSON.parse(calls[0].options.body), { q: 'sol', page: 2, limit: 24 });
});
test('details recoge la ficha y todos sus capítulos', async () => {
  const result = await create(mock()).details('sol-inventado');
  assert.equal(result.title, 'Sol inventado');
  assert.equal(result.chapters[0].id, '11111111-1111-4111-8111-111111111111');
  assert.equal(result.description, 'Una aventura inventada.');
});
test('pages exige el número completo y dominios autorizados', async () => {
  const mod = create(mock());
  assert.equal((await mod.pages('11111111-1111-4111-8111-111111111111')).images.length, 2);
  const h = mock(); h.fetch = async () => ({ status: 200, text: async () => JSON.stringify({ success: true, data: { pages: ['https://otro.invalid/1'], totalPages: 2 } }) });
  await assert.rejects(() => create(h).pages('11111111-1111-4111-8111-111111111111'), e => e.code === 'PARSE');
});
test('errores HTTP se comunican con código explícito', async () => {
  const h = mock(); h.fetch = async () => ({ status: 429, text: async () => '' });
  await assert.rejects(() => create(h).popular(1), e => e.name === 'ModuleError' && e.code === 'RATE_LIMITED');
});
test('los resultados cumplen el contrato de la app', async () => {
  const shape = await import(pathToFileURL(resolve('../RyuuNest/packages/core/src/runtimes/contractShape.ts')).href);
  const mod = create(mock());
  assert.equal(shape.homeShapeViolation(await mod.home()), undefined);
  assert.equal(shape.pageShapeViolation(await mod.popular(1)), undefined);
  assert.equal(shape.pageShapeViolation(await mod.latest(1)), undefined);
  assert.equal(shape.pageShapeViolation(await mod.search('sol', 1)), undefined);
  assert.equal(shape.detailsShapeViolation(await mod.details('sol-inventado')), undefined);
  assert.equal(shape.pagesShapeViolation(await mod.pages('11111111-1111-4111-8111-111111111111')), undefined);
});
