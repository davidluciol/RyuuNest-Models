import { BASE, SLUG, fail, image, json, summary, text } from './common.js';

const sections = [
  { id: 'popular', title: 'Populares', marker: 'MANGAS POPULARES' },
  { id: 'new', title: 'Obras nuevas', marker: 'OBRAS NUEVAS' },
  { id: 'recent', title: 'Recién añadidos', marker: 'RECIÉN AÑADIDOS' },
];

function card(node) {
  const slug = (node.attr('href') || '').replace(/^\/manga\//, '');
  const title = node.select('h3')[0]?.text().trim();
  if (/\bnovela\b/i.test(node.select('img')[0]?.attr('alt') || '')) return undefined;
  if (!SLUG.test(slug) || !title) return undefined;
  const cover = image(node.select('img')[0]?.attr('src'));
  return { id: slug, title, ...(cover ? { cover } : {}) };
}

export async function home(host) {
  const document = host.html(await text(host, BASE + '/'));
  const result = [];
  for (const section of sections) {
    const node = document.select('section').find(s => s.select('h2').some(h => h.text().replace(/\s+/g, ' ').trim().toUpperCase() === section.marker));
    if (!node) throw fail('PARSE', `No se encontró la sección ${section.title}`, { url: BASE + '/', selector: 'section h2' });
    const items = node.select('a[href^="/manga/"]').map(card).filter(Boolean);
    result.push({ id: section.id, title: section.title, kind: 'list', items, hasNext: false });
  }
  return { sections: result };
}

export async function list(host, id, page = 1) {
  if (!sections.some(s => s.id === id) || Number(page) > 1) return { items: [], hasNext: false };
  const section = (await home(host)).sections.find(s => s.id === id);
  return { items: section.items, hasNext: false };
}

export async function search(host, query, page = 1) {
  const current = Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;
  const data = await json(host, '/manga/catalog', { q: String(query ?? '').trim(), page: current, limit: 24 });
  if (!Array.isArray(data.items) || typeof data.hasMore !== 'boolean') throw fail('PARSE', 'Catálogo de Komiwa incompleto');
  const items = data.items.filter(item => SLUG.test(item.slug || '') && typeof item.title === 'string' && item.title && ['manga', 'manhwa', 'manhua'].includes(item.type?.slug)).map(summary);
  return { items, hasNext: data.hasMore };
}
