// Pruebas con datos inventados; usa el parser del repositorio principal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import create from '../module.js';

const repo = process.env.RYUUNEST_REPO;
const manga = '11111111-1111-4111-8111-111111111111';
const chapter = '22222222-2222-4222-8222-222222222222';
const page = '33333333-3333-4333-8333-333333333333';
const fixture = name => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const card = fixture('list.html');
const recent = fixture('recent.html');
const detail = fixture('details.html');
const controls = fixture('controls.html');
const chapters = fixture('chapters.json');

function host(requests) {
  const require = createRequire(`${repo}/packages/core/package.json`);
  const {parseDocument} = require('htmlparser2');
  const {selectAll} = require('css-select');
  const textOf = n => n.type === 'text' ? n.data : (n.children ?? []).map(textOf).join('');
  const view = node => ({attr: name => node.attribs?.[name], text: () => textOf(node), select: selector => selectAll(selector, node).map(view)});
  return {html: html => view(parseDocument(html)), fetch: async (url, init = {}) => {
    requests.push({url, ...init});
    const body = url.includes('getRecentChapters') ? recent : url.includes('getall?') ? chapters : url.includes('chapterIndexControls') ? controls : url.includes('/ver/manga/') ? detail : card;
    return {status:200, text:async () => body};
  }};
}

test('InManga: contrato, búsqueda, capítulos y actualizaciones sin duplicados', {skip: !repo}, async () => {
  const requests = [];
  const mod = create(host(requests));
  const id = `Serie-Inventada/${manga}`;
  assert.equal((await mod.popular(1)).items[0].id, id);
  assert.deepEqual((await mod.latest(1)).items.map(x => x.id), [id]);
  assert.equal((await mod.search('inventada', 1)).items[0].id, id);
  const result = await mod.details(id);
  assert.equal(result.title, 'Serie Inventada');
  assert.equal(result.chapters.length, 1);
  assert.equal((await mod.pages(result.chapters[0].id)).images[0].url, `https://cdn1.intomanga.com/i/m/${manga}/c/${chapter}/o/${page}.jpg`);
  assert.equal(requests.find(r => r.url.includes('getMangasConsultResult')).method, 'POST');
  assert.equal(requests.find(r => r.url.includes('getRecentChapters')).headers['X-Requested-With'], 'XMLHttpRequest');
  assert.deepEqual(await mod.latest(2), {items: [], hasNext: false});
  const sections = (await mod.home()).sections;
  assert.deepEqual(sections.map(s => s.id), ['latest', 'popular']);
  assert.equal(sections[0].items.length, 1);
});

test('InManga: errores HTTP y respuestas de capítulos inválidas son explícitos', {skip: !repo}, async () => {
  const base = host([]);
  const blocked = create({...base, fetch: async () => ({status: 429, text: async () => ''})});
  await assert.rejects(blocked.latest(1), error => error.name === 'ModuleError' && error.code === 'RATE_LIMITED');
  const broken = create({...base, fetch: async url => ({status: 200, text: async () => url.includes('getall?') ? '{}' : detail})});
  await assert.rejects(broken.details(`Serie-Inventada/${manga}`), error => error.name === 'ModuleError' && error.code === 'PARSE');
  await assert.rejects(base && create(base).pages('invalido'), error => error.code === 'NOT_FOUND');
});
