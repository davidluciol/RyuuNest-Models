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
const fixture = name => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');
const wrap = node => ({ attr: name => node.attribs?.[name], text: () => node.type === 'text' ? node.data : (node.children ?? []).map(n => wrap(n).text()).join(''), select: css => selectAll(css, node).map(wrap) });
function host(requests = []) {
  return { html: html => wrap(parseDocument(html)), fetch: async url => {
    requests.push(url);
    const u = new URL(url);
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
});
test('errores HTTP se clasifican', async () => {
  const h = host(); h.fetch = async () => ({ status: 403 });
  await assert.rejects(() => create(h).home(), e => e.name === 'ModuleError' && e.code === 'BLOCKED');
});
test('la búsqueda no verificada se declara no disponible', async () => {
  await assert.rejects(() => create(host()).search('sol', 1), e => e.code === 'UNSUPPORTED');
});
test('los resultados cumplen la forma validada por la app', async () => {
  const contract = await import(pathToFileURL(`${repo}/packages/core/src/runtimes/contractShape.ts`).href);
  const mod = create(host());
  assert.equal(contract.homeShapeViolation(await mod.home()), undefined);
  assert.equal(contract.pageShapeViolation(await mod.popular(1)), undefined);
  assert.equal(contract.detailsShapeViolation(await mod.details('serie-inventada')), undefined);
  assert.equal(contract.pagesShapeViolation(await mod.pages('1001', '1001')), undefined);
});
