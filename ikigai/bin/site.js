const BASE = 'https://visualikigai.cmpunjabrashancard.pk';
const HEADERS = { Referer: `${BASE}/`, 'Accept-Language': 'es-ES,es;q=0.9' };
const SECTIONS = [
  ['trends-today', 'Tendencias hoy'], ['trends-week', 'Tendencias semanal'],
  ['trends-month', 'Tendencias mensual'], ['rated', 'Mejor valoradas'],
  ['new-popular', 'Últimos añadidos populares'], ['completed', 'Completadas'],
  ['chapters-all', 'Nuevos capítulos'], ['chapters-shoujo', 'Nuevos capítulos: shoujo'],
  ['chapters-shonen', 'Nuevos capítulos: shonen'], ['chapters-adult', 'Nuevos capítulos: adultos/BL'],
  ['catalog', 'Explorar catálogo'],
];
const SELECTORS = {
  'trends-today': '#trends-tab-weekly-content a[href^="/series/"]',
  'trends-week': '#trends-tab-monthly-content a[href^="/series/"]',
  'trends-month': '#trends-tab-all-content a[href^="/series/"]',
  rated: 'section[aria-labelledby="top-rated-heading"] > ul > li > a',
  'new-popular': 'section[aria-labelledby="popular-news-heading"] > ul > li > a',
  completed: 'section[aria-labelledby="completed-heading"] > ul > li > a',
  chapters: 'section[aria-labelledby="new-chapters-heading"] > ul:nth-of-type(2) > li > a',
  catalog: 'section[aria-labelledby="archive-heading"] > ul > li > a',
};
const CATEGORY = { 'chapters-all': 'all', 'chapters-shoujo': 'shoujo', 'chapters-shonen': 'shonen', 'chapters-adult': 'adultos' };

function fail(code, message, details) {
  const error = new Error(message);
  error.name = 'ModuleError'; error.code = code;
  if (details !== undefined) error.details = details;
  return error;
}
function pageNumber(value) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : 1;
}
function text(node, selector) { return (node.select(selector)[0]?.text() ?? '').replace(/\s+/gu, ' ').trim(); }
function image(url) {
  if (!/^https:\/\/image[23]\.ikigaimangas\.cloud\//u.test(url ?? '')) return undefined;
  return { url, headers: { Referer: `${BASE}/` } };
}
async function document(host, path) {
  const url = `${BASE}${path}`;
  const response = await host.fetch(url, { headers: { ...HEADERS } });
  if (response.status < 200 || response.status >= 300) {
    const code = response.status === 404 ? 'NOT_FOUND' : response.status === 429 ? 'RATE_LIMITED' : [401, 403].includes(response.status) ? 'BLOCKED' : 'NETWORK';
    throw fail(code, `El sitio respondió ${response.status}`, { url, status: response.status });
  }
  return host.html(await response.text());
}
function summary(link) {
  const id = /^\/series\/([a-z0-9-]+)\/$/u.exec(link.attr('href') ?? '')?.[1];
  const title = text(link, 'h2, h3') || link.select('img')[0]?.attr('alt')?.trim();
  if (!id || !title) return undefined;
  const cover = image(link.select('img')[0]?.attr('src'));
  const hint = text(link, '.card-body p');
  return { id, title, ...(cover ? { cover } : {}), ...(hint ? { hint } : {}) };
}
function summaries(doc, selector) {
  const seen = new Set(), items = [];
  for (const link of doc.select(selector)) {
    const item = summary(link);
    if (item && !seen.has(item.id)) { seen.add(item.id); items.push(item); }
  }
  return items;
}
function hasNext(doc, page) {
  return doc.select('a[href*="pagina="]').some(a => {
    const href = a.attr('href') ?? '';
    return new RegExp(`[?&]pagina=${page + 1}(?:[&#]|$)`, 'u').test(href);
  });
}
function query(params) {
  const parts = [];
  for (const [key, value] of Object.entries(params)) if (value !== undefined) parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  return parts.length ? `?${parts.join('&')}` : '';
}
async function catalog(host, page, params = {}) {
  const n = pageNumber(page);
  const doc = await document(host, `/series/${query({ ...params, pagina: n > 1 ? n : undefined })}`);
  if (!doc.select('#archive-heading').length) throw fail('PARSE', 'No se encontró el catálogo', { selector: '#archive-heading' });
  return { items: summaries(doc, SELECTORS.catalog), hasNext: hasNext(doc, n) };
}
async function chapters(host, id, page) {
  const n = pageNumber(page);
  const doc = await document(host, `/${query({ new_chapters: CATEGORY[id], pagina: n > 1 ? n : undefined })}`);
  if (!doc.select('#new-chapters-heading').length) throw fail('PARSE', 'No se encontró la sección de capítulos', { selector: '#new-chapters-heading' });
  return { items: summaries(doc, SELECTORS.chapters), hasNext: hasNext(doc, n) };
}
function frontSection(doc, id) {
  const selector = SELECTORS[id];
  if (!doc.select(selector).length) throw fail('PARSE', 'No se encontró la sección de la portada', { selector });
  return { items: summaries(doc, selector), hasNext: id === 'new-popular' || id === 'completed' };
}
export async function list(host, id, page) {
  if (CATEGORY[id]) return chapters(host, id, page);
  if (id === 'catalog') return catalog(host, page);
  if (id === 'new-popular') return catalog(host, page, { ordenar: 'created_at', direccion: 'desc' });
  if (id === 'completed') return catalog(host, page, { 'estados[]': '906409532796731395' });
  if (!SELECTORS[id]) throw fail('UNSUPPORTED', 'Sección desconocida');
  if (pageNumber(page) > 1) return { items: [], hasNext: false };
  return frontSection(await document(host, '/'), id);
}
export const popular = (host, page) => catalog(host, page, { ordenar: 'view_count' });
export const latest = (host, page) => chapters(host, 'chapters-all', page);
export async function search() { throw fail('UNSUPPORTED', 'La búsqueda de IKAGAI aún no está verificada'); }
export async function home(host) {
  const doc = await document(host, '/');
  const sections = [];
  for (const [id, title] of SECTIONS) {
    let result;
    if (id === 'catalog') result = await catalog(host, 1);
    else if (CATEGORY[id]) result = id === 'chapters-all' ? { items: summaries(doc, SELECTORS.chapters), hasNext: hasNext(doc, 1) } : await chapters(host, id, 1);
    else result = frontSection(doc, id);
    sections.push({ id, title, kind: 'list', ...result });
  }
  return { sections };
}
function chaptersFrom(doc, items, seen) {
  for (const link of doc.select('a[href^="/capitulo/"]')) {
    const id = /^\/capitulo\/(\d+)\/$/u.exec(link.attr('href') ?? '')?.[1];
    const title = text(link, 'h3.card-title');
    if (!id || !title || seen.has(id)) continue;
    seen.add(id);
    const number = /(?:cap[ií]tulo|cap\.)\s*(\d+(?:\.\d+)?)/iu.exec(title)?.[1];
    items.push({ id, title, ...(number ? { number: Number(number) } : {}), releases: [{ id }] });
  }
}
export async function details(host, id) {
  if (!/^[a-z0-9-]+$/u.test(String(id ?? ''))) throw fail('NOT_FOUND', 'Identificador de serie inválido');
  const path = `/series/${id}/`, doc = await document(host, path);
  const title = text(doc, 'article h1');
  if (!title) throw fail('PARSE', 'No se encontró la ficha', { selector: 'article h1' });
  const cover = image(doc.select('article figure img')[0]?.attr('src'));
  const description = text(doc, 'article .card-body p');
  const genres = doc.select('article a[href*="generos[]="]').map(a => a.text().trim()).filter(Boolean);
  const statusText = text(doc, 'article a[href*="estados[]="]');
  const status = /curso/iu.test(statusText) ? 'ongoing' : /terminad|complet/iu.test(statusText) ? 'completed' : 'unknown';
  const items = [], seen = new Set();
  let current = doc, page = 1;
  while (true) {
    chaptersFrom(current, items, seen);
    if (!hasNext(current, page)) break;
    if (page >= 1000) throw fail('PARSE', 'La ficha supera el límite de páginas de capítulos');
    page += 1;
    current = await document(host, `${path}?pagina=${page}`);
  }
  return { id, title, ...(cover ? { cover } : {}), ...(description ? { description } : {}), genres, status, altTitles: [], extra: {}, nsfw: genres.some(g => /\+18|adult|yaoi|smut/iu.test(g)), chapters: items };
}
export async function pages(host, chapterId, releaseId) {
  const id = String(releaseId || chapterId || '');
  if (!/^\d+$/u.test(id)) throw fail('NOT_FOUND', 'Identificador de capítulo inválido');
  const doc = await document(host, `/capitulo/${id}/`), images = [];
  const pattern = new RegExp(`^https://image3\\.ikigaimangas\\.cloud/series/\\d+/${id}/[^?#]+`, 'u');
  for (const img of doc.select('img[src]')) {
    const src = img.attr('src') ?? '';
    if (pattern.test(src)) images.push(image(src));
  }
  if (!images.length) throw fail('PARSE', 'El capítulo no contiene imágenes', { selector: 'img[src]' });
  return { images };
}
