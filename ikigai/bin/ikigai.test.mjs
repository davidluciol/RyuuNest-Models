import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import create from '../module.js';

const repo = process.env.RYUUNEST_REPO || resolve('../RyuuNest');
const require = createRequire(`${repo}/packages/core/package.json`);
const { parseDocument } = require('htmlparser2');
const { selectAll } = require('css-select');
const fixture = (name, ext = 'html') => readFileSync(new URL(`./fixtures/${name}.${ext}`, import.meta.url), 'utf8');
const wrap = node => ({ attr: name => node.attribs?.[name], text: () => node.type === 'text' ? node.data : (node.children ?? []).map(n => wrap(n).text()).join(''), select: css => selectAll(css, node).map(wrap) });
function host(requests = []) {
  return { html: html => wrap(parseDocument(html)), fetch: async (url, init = {}) => {
    requests.push(url);
    const u = new URL(url);
    if (init.method === 'POST') return { status: 200, text: async () => fixture(u.searchParams.get('qfunc') === 'dijYfob0hJw' ? 'series' : 'filters', 'json') };
    const file = u.pathname.startsWith('/capitulo/') ? 'chapter' : u.pathname === '/series/serie-inventada/' ? (u.searchParams.get('pagina') === '2' ? 'details-2' : 'details') : u.pathname === '/series/' ? 'catalog' : 'home';
    return { status: 200, text: async () => fixture(file) };
  }};
}

test('home muestra secciones diferenciadas y catálogo', async () => {
  const sections = (await create(host()).home()).sections;
  assert.deepEqual(sections.slice(0, 3).map(s => s.items[0].title), ['Sol inventado', 'Luna inventada', 'Estrella inventada']);
  assert.ok(sections.some(s => s.title === 'Completadas' && s.items[0].title === 'Final inventado'));
  assert.equal(sections.find(s => s.id === 'completed').hasNext, true);
  assert.ok(sections.some(s => s.title === 'Explorar catálogo' && s.items[0].title === 'Catálogo inventado'));
});
test('últimos capítulos y catálogo conservan la paginación', async () => {
  const calls = [], mod = create(host(calls));
  assert.equal((await mod.latest(1)).items[0].id, 'capitulo-inventado');
  assert.equal((await mod.list('chapters-shoujo', 2)).hasNext, false);
  assert.match(calls[1], /new_chapters=shoujo/);
  assert.match(calls[1], /pagina=2/);
  assert.equal((await mod.popular(1)).hasNext, true);
  await mod.list('completed', 1);
  assert.match(calls.at(-1), /estados%5B%5D=906409532796731395/);
});
test('ficha reúne capítulos de todas sus páginas', async () => {
  const calls = [], data = await create(host(calls)).details('serie-inventada');
  assert.equal(data.title, 'Serie inventada');
  assert.deepEqual(data.extra, {});
  assert.deepEqual(data.chapters.map(c => c.id), ['1001', '1002']);
  assert.equal(calls.length, 2);
});
test('lector excluye anuncios y devuelve imágenes del capítulo', async () => {
  const data = await create(host()).pages('1001', '1001');
  assert.equal(data.images.length, 2);
  assert.match(data.images[0].url, /\/1001\/01\.webp$/);
  assert.match(data.images[1].url, /pagina%2002\.webp$/);
  const bare = host(); bare.fetch = async () => ({ status: 200, text: async () => '<p>sin estado</p>' });
  await assert.rejects(() => create(bare).pages('1001'), e => e.code === 'PARSE');
});
test('errores HTTP se clasifican', async () => {
  const h = host(); h.fetch = async () => ({ status: 403 });
  await assert.rejects(() => create(h).home(), e => e.name === 'ModuleError' && e.code === 'BLOCKED');
});
test('búsqueda por texto: sin acentos, nombres alternativos, sin novelas y con la lista cacheada', async () => {
  const calls = [], mod = create(host(calls));
  assert.deepEqual((await mod.search('SÓL', 1)).items.map(i => i.id), ['luna-inventada', 'sol-inventado']);
  assert.deepEqual((await mod.search('sol', 1, { content: 'safe' })).items.map(i => i.id), ['sol-inventado']);
  assert.deepEqual((await mod.search('sol', 1, { content: 'mature' })).items.map(i => i.id), ['luna-inventada']);
  assert.deepEqual(await mod.search('sol', 2), { items: [], hasNext: false });
  assert.equal(calls.length, 1);
});
test('búsqueda sin texto usa los filtros del catálogo', async () => {
  const calls = [], mod = create(host(calls));
  const page = await mod.search('', 2, { genres: ['101', 'x'], status: ['201'], order: 'name', direction: 'asc', content: 'mature' });
  assert.deepEqual(page.items.map(i => i.id), ['adulta-inventada']);
  const url = decodeURIComponent(calls[0]);
  for (const part of ['tipos[]=comic', 'generos[]=101', 'estados[]=201', 'ordenar=name', 'direccion=asc', 'pagina=2']) assert.ok(url.includes(part), part);
  assert.ok(!url.includes('=x'));
  assert.deepEqual((await mod.search('', 1, { content: 'safe' })).items.map(i => i.id), ['catalogo-inventado']);
});
test('filters expone géneros y estados del sitio', async () => {
  const list = await create(host()).filters();
  assert.deepEqual(list.map(f => f.id), ['content', 'order', 'direction', 'status', 'genres']);
  assert.deepEqual(list.at(-1).options, [{ value: '101', label: 'Aventura' }]);
});
test('las novelas no aparecen en la portada', async () => {
  const completed = (await create(host()).home()).sections.find(s => s.id === 'completed');
  assert.deepEqual(completed.items.map(i => i.id), ['final-inventado']);
});
test('un capítulo adulto sigue la redirección solo hacia el dominio adulto', async () => {
  const h = host(), base = h.fetch, calls = [];
  let target = 'https://viralikigai.radiot.space/capitulo/1001';
  h.fetch = async (url, init) => {
    calls.push(url);
    return url.startsWith('https://visualikigai') ? { status: 302, headers: { location: target } } : base(url, init);
  };
  assert.equal((await create(h).pages('1001')).images.length, 2);
  target = 'https://otro.invalid/capitulo/1001';
  await assert.rejects(() => create(h).pages('1001'), e => e.code === 'NETWORK');
  assert.ok(!calls.some(url => url.includes('otro.invalid')));
});
test('los resultados cumplen la forma validada por la app', async () => {
  const contract = await import(pathToFileURL(`${repo}/packages/core/src/runtimes/contractShape.ts`).href);
  const mod = create(host());
  assert.equal(contract.homeShapeViolation(await mod.home()), undefined);
  assert.equal(contract.pageShapeViolation(await mod.popular(1)), undefined);
  assert.equal(contract.detailsShapeViolation(await mod.details('serie-inventada')), undefined);
  assert.equal(contract.pagesShapeViolation(await mod.pages('1001', '1001')), undefined);
  assert.equal(contract.pageShapeViolation(await mod.search('sol', 1)), undefined);
  assert.equal(contract.filtersShapeViolation(await mod.filters()), undefined);
});
