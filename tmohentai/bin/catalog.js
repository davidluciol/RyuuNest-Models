import { BASE, document, fail, image, pageNumber } from './common.js';

const sections = [
  ['top_weekly', 'Top 7 días'], ['top_monthly', 'Top 30 días'],
  ['top_today', 'Populares'], ['latest', 'Últimas subidas'],
];
const cardSelector = 'a.manga-card';
function cards(root) {
  const seen = new Set();
  return root.select(cardSelector).map((link) => {
    const match = /^https:\/\/(?:www\.)?tmohentai\.app(\/library\/(?:hentai|manga|doujinshi|comic)\/\d+\/[a-z0-9-]+)$/.exec(link.attr('href') || '');
    const title = (link.attr('title') || '').trim();
    if (!match || !title || seen.has(match[1])) return undefined;
    seen.add(match[1]);
    const cover = image(link.select('img.manga-card__cover')[0]?.attr('src'));
    return { id: match[1], title, ...(cover ? { cover } : {}) };
  }).filter(Boolean);
}
function result(doc, selector, page) {
  const root = doc.select(selector)[0];
  if (!root) throw fail('PARSE', 'No se encontró la lista del sitio', { selector });
  const hasNext = root?.select('a[href*="page="]').some((link) => new RegExp(`[?&]page=${page + 1}(?:&|$)`).test(link.attr('href') || '')) || false;
  return { items: root ? cards(root) : [], hasNext };
}
export async function home(host) {
  const doc = await document(host, `${BASE}/`);
  return { sections: sections.map(([id, title]) => ({ id, title, kind: 'list', ...result(doc, id === 'latest' ? '#latest-results-container' : `#${id}`, 1) })) };
}
export async function list(host, id, page) {
  const n = pageNumber(page);
  if (!sections.some((section) => section[0] === id) || (id !== 'latest' && n > 1)) return { items: [], hasNext: false };
  const doc = await document(host, `${BASE}/?page=${id === 'latest' ? n : 1}`);
  return result(doc, id === 'latest' ? '#latest-results-container' : `#${id}`, n);
}
export const popular = (host, page) => list(host, 'top_weekly', page);
export const latest = (host, page) => list(host, 'latest', page);
export async function search(host, query, page, filters = {}) {
  const n = pageNumber(page);
  const params = new URLSearchParams({ page: String(n) });
  if (String(query || '').trim()) params.set('title', String(query).trim());
  for (const key of ['content', 'order_item', 'order_dir']) if (typeof filters[key] === 'string' && /^[a-z-]+$/.test(filters[key])) params.set(key, filters[key]);
  if (Array.isArray(filters.tags)) for (const tag of filters.tags) if (/^\d+$/.test(String(tag))) params.append('tags[]', String(tag));
  const doc = await document(host, `${BASE}/biblioteca?${params}`);
  return result(doc, '#library-results', n);
}
export async function filters(host) {
  const doc = await document(host, `${BASE}/biblioteca`);
  const options = (selector) => doc.select(selector).map((node) => ({ value: node.attr('value') || '', label: node.text().trim() })).filter((option) => option.value && option.label);
  const tags = doc.select('#tag-pill-grid label').map((node) => ({ value: node.select('input')[0]?.attr('value') || '', label: node.attr('data-tag-name') || '' })).filter((option) => /^\d+$/.test(option.value) && option.label);
  return [
    { id: 'content', label: 'Contenido', type: 'select', options: options('#f-content option') },
    { id: 'tags', label: 'Etiquetas', type: 'multi', options: tags },
    { id: 'order_item', label: 'Ordenar por', type: 'select', options: options('#order_item_select option') },
    { id: 'order_dir', label: 'Dirección', type: 'select', options: options('#order_dir_select option') },
  ];
}
