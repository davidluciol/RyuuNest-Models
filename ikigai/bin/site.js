import { pageState, table } from './qwik.js';

const BASE = 'https://visualikigai.cmpunjabrashancard.pk';
const COVERS = 'https://image2.ikigaimangas.cloud';
// El sitio manda (302) los capítulos adultos a este otro dominio suyo; cambia con el tiempo, como BASE.
const ADULT = 'https://viralikigai.radiot.space';
// shortcut: hashes de las funciones de servidor del sitio; si un despliegue los cambia, búsqueda y filtros dan error hasta actualizarlos (ver NOTES.md).
const RPC_SERIES = 'dijYfob0hJw';
const RPC_FILTERS = '92noNgRC3HA';
const SEARCH_SIZE = 20;
const ORDERS = [
  ['last_chapter_date', 'Actualización más reciente'], ['view_count', 'Número de vistas'], ['bookmark_count', 'Número de favoritos'],
  ['rating_count', 'Número de valoraciones'], ['created_at', 'Fecha de alta'], ['name', 'Nombre'],
];
const seriesCache = new WeakMap();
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
async function request(host, url, init) {
  let response = await host.fetch(url, init);
  // La app ya sigue las redirecciones; esto cubre un host que no lo haga, y solo hacia ADULT.
  for (let hop = 0; hop < 2 && (response.status === 301 || response.status === 302); hop += 1) {
    const location = response.headers?.location ?? '';
    const next = location.startsWith('/') && url.startsWith(ADULT) ? `${ADULT}${location}` : location;
    if (!next.startsWith(`${ADULT}/`)) break;
    url = next;
    response = await host.fetch(url, init);
  }
  if (response.status < 200 || response.status >= 300) {
    const code = response.status === 404 ? 'NOT_FOUND' : response.status === 429 ? 'RATE_LIMITED' : [401, 403].includes(response.status) ? 'BLOCKED' : 'NETWORK';
    throw fail(code, `El sitio respondió ${response.status}`, { url, status: response.status });
  }
  return response.text();
}
async function load(host, path) {
  const html = await request(host, `${BASE}${path}`, { headers: { ...HEADERS } });
  return { doc: host.html(html), state: pageState(html) };
}
// El estado de la página dice, por slug, si una obra es novela o adulta.
function seriesInfo(state) {
  const info = new Map();
  for (const record of state?.records ?? []) {
    if (!('slug' in record) || !('type' in record)) continue;
    info.set(state.value(record.slug), { type: state.value(record.type), mature: state.value(record.is_mature) === true });
  }
  return info;
}
async function rpc(host, hash) {
  const url = `${BASE}/series/?qfunc=${hash}`;
  const body = JSON.stringify({ _entry: '1', _objs: [`\x02_#s_${hash}`, ['0']] });
  const headers = { ...HEADERS, Origin: BASE, 'Content-Type': 'application/qwik-json', 'X-QRL': hash };
  const text = await request(host, url, { method: 'POST', headers, body });
  try {
    const data = JSON.parse(text), state = table(data._objs);
    return { state, entry: state.value(data._entry) };
  } catch {
    throw fail('PARSE', 'La respuesta del buscador no es válida', { url });
  }
}
function summary(link) {
  const id = /^\/series\/([a-z0-9-]+)\/$/u.exec(link.attr('href') ?? '')?.[1];
  const title = text(link, 'h2, h3') || link.select('img')[0]?.attr('alt')?.trim();
  if (!id || !title) return undefined;
  const cover = image(link.select('img')[0]?.attr('src'));
  const hint = text(link, '.card-body p > span');
  return { id, title, ...(cover ? { cover } : {}), ...(hint ? { hint } : {}) };
}
function summaries({ doc, state }, selector) {
  const seen = new Set(), items = [], info = seriesInfo(state);
  for (const link of doc.select(selector)) {
    const item = summary(link);
    // Las novelas no tienen páginas de imagen: no se listan.
    if (item && !seen.has(item.id) && info.get(item.id)?.type !== 'novel') { seen.add(item.id); items.push(item); }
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
  for (const [key, value] of Object.entries(params)) {
    for (const item of [].concat(value ?? [])) parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(item)}`);
  }
  return parts.length ? `?${parts.join('&')}` : '';
}
async function catalog(host, page, params = {}, content) {
  const n = pageNumber(page);
  const loaded = await load(host, `/series/${query({ 'tipos[]': 'comic', ...params, pagina: n > 1 ? n : undefined })}`);
  if (!loaded.doc.select('#archive-heading').length) throw fail('PARSE', 'No se encontró el catálogo', { selector: '#archive-heading' });
  let items = summaries(loaded, SELECTORS.catalog);
  if (content === 'safe' || content === 'mature') {
    // El servidor no filtra por clasificación: se filtra la página recibida (puede traer menos de 20).
    const info = seriesInfo(loaded.state);
    items = items.filter(item => info.get(item.id)?.mature === (content === 'mature'));
  }
  return { items, hasNext: hasNext(loaded.doc, n) };
}
async function chapters(host, id, page) {
  const n = pageNumber(page);
  const loaded = await load(host, `/${query({ new_chapters: CATEGORY[id], pagina: n > 1 ? n : undefined })}`);
  if (!loaded.doc.select('#new-chapters-heading').length) throw fail('PARSE', 'No se encontró la sección de capítulos', { selector: '#new-chapters-heading' });
  return { items: summaries(loaded, SELECTORS.chapters), hasNext: hasNext(loaded.doc, n) };
}
function frontSection(loaded, id) {
  const selector = SELECTORS[id];
  if (!loaded.doc.select(selector).length) throw fail('PARSE', 'No se encontró la sección de la portada', { selector });
  return { items: summaries(loaded, selector), hasNext: id === 'new-popular' || id === 'completed' };
}
export async function list(host, id, page) {
  if (CATEGORY[id]) return chapters(host, id, page);
  if (id === 'catalog') return catalog(host, page);
  if (id === 'new-popular') return catalog(host, page, { ordenar: 'created_at', direccion: 'desc' });
  if (id === 'completed') return catalog(host, page, { 'estados[]': '906409532796731395' });
  if (!SELECTORS[id]) throw fail('UNSUPPORTED', 'Sección desconocida');
  if (pageNumber(page) > 1) return { items: [], hasNext: false };
  return frontSection(await load(host, '/'), id);
}
export const popular = (host, page) => catalog(host, page, { ordenar: 'view_count' });
export const latest = (host, page) => chapters(host, 'chapters-all', page);
const fold = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
async function fetchSeries(host) {
  const { state, entry } = await rpc(host, RPC_SERIES);
  if (!Array.isArray(entry) || !entry.length) throw fail('PARSE', 'El buscador no devolvió la lista de series');
  const list = [];
  for (const ref of entry) {
    const record = state.value(ref) ?? {};
    if (state.value(record.type) !== 'comic') continue;
    const id = state.value(record.slug), title = state.value(record.name);
    if (!/^[a-z0-9-]+$/u.test(id ?? '') || !title) continue;
    const others = (state.value(record.other_names) ?? []).map(state.value);
    const path = state.value(record.cover);
    const cover = typeof path === 'string' && path.startsWith('/') ? image(`${COVERS}${path}`) : undefined;
    list.push({
      item: { id, title, ...(cover ? { cover } : {}) },
      names: [title, ...others].map(fold),
      mature: state.value(record.is_mature) === true,
      views: Number(state.value(record.view_count)) || 0,
    });
  }
  return list.sort((a, b) => b.views - a.views);
}
// La lista completa pesa unos 3 MB: se descarga una vez por instancia del módulo.
function allSeries(host) {
  let pending = seriesCache.get(host);
  if (!pending) {
    pending = fetchSeries(host).catch(error => { seriesCache.delete(host); throw error; });
    seriesCache.set(host, pending);
  }
  return pending;
}
const ids = value => [].concat(value ?? []).map(String).filter(id => /^\d+$/u.test(id));
export async function search(host, term, page, filters = {}) {
  const needle = fold(term), n = pageNumber(page), content = filters.content;
  if (!needle) {
    return catalog(host, n, {
      'estados[]': ids(filters.status),
      'generos[]': ids(filters.genres),
      ordenar: ORDERS.some(([value]) => value === filters.order) ? filters.order : undefined,
      direccion: filters.direction === 'asc' || filters.direction === 'desc' ? filters.direction : undefined,
    }, content);
  }
  // Como en el sitio, la búsqueda por texto es local y solo admite el filtro de contenido.
  const matches = (await allSeries(host)).filter(entry => {
    if (content === 'safe' && entry.mature) return false;
    if (content === 'mature' && !entry.mature) return false;
    return entry.names.some(name => name.includes(needle));
  });
  return { items: matches.slice((n - 1) * SEARCH_SIZE, n * SEARCH_SIZE).map(entry => entry.item), hasNext: matches.length > n * SEARCH_SIZE };
}
export async function filters(host) {
  const { state, entry } = await rpc(host, RPC_FILTERS);
  const options = ref => (state.value(ref) ?? []).map(itemRef => {
    const record = state.value(itemRef) ?? {};
    return { value: String(state.value(record.id) ?? ''), label: String(state.value(record.name) ?? '').trim() };
  }).filter(option => /^\d+$/u.test(option.value) && option.label);
  const genres = options(entry?.genres), statuses = options(entry?.statuses);
  if (!genres.length || !statuses.length) throw fail('PARSE', 'No se encontraron los géneros y estados');
  const pairs = list => list.map(([value, label]) => ({ value, label }));
  return [
    { id: 'content', label: 'Contenido', type: 'select', options: pairs([['all', 'Todos'], ['safe', 'Seguro'], ['mature', '+18']]) },
    { id: 'order', label: 'Ordenar por (sin texto)', type: 'select', options: pairs(ORDERS) },
    { id: 'direction', label: 'Dirección (sin texto)', type: 'select', options: pairs([['desc', 'Descendente'], ['asc', 'Ascendente']]) },
    { id: 'status', label: 'Estado (sin texto)', type: 'multi', options: statuses },
    { id: 'genres', label: 'Géneros (sin texto)', type: 'multi', options: genres },
  ];
}
export async function home(host) {
  const front = await load(host, '/');
  const sections = [];
  for (const [id, title] of SECTIONS) {
    let result;
    if (id === 'catalog') result = await catalog(host, 1);
    else if (CATEGORY[id]) result = id === 'chapters-all' ? { items: summaries(front, SELECTORS.chapters), hasNext: hasNext(front.doc, 1) } : await chapters(host, id, 1);
    else result = frontSection(front, id);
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
  const path = `/series/${id}/`, { doc } = await load(host, path);
  const title = text(doc, 'article h1');
  if (!title) throw fail('PARSE', 'No se encontró la ficha', { selector: 'article h1' });
  const cover = image(doc.select('article figure img')[0]?.attr('src'));
  const description = text(doc, 'article .card-body p');
  const genres = doc.select('article a[href*="generos[]="]').map(a => a.text().trim()).filter(Boolean);
  const statusText = text(doc, 'article a[href*="estados[]="]');
  const status = /curso/iu.test(statusText) ? 'ongoing' : /terminad|complet/iu.test(statusText) ? 'completed'
    : /hiatus/iu.test(statusText) ? 'hiatus' : /cancelad|abandonad/iu.test(statusText) ? 'cancelled' : 'unknown';
  const items = [], seen = new Set();
  let current = doc, page = 1;
  while (true) {
    chaptersFrom(current, items, seen);
    if (!hasNext(current, page)) break;
    if (page >= 1000) throw fail('PARSE', 'La ficha supera el límite de páginas de capítulos');
    page += 1;
    current = (await load(host, `${path}?pagina=${page}`)).doc;
  }
  return { id, title, ...(cover ? { cover } : {}), ...(description ? { description } : {}), genres, status, altTitles: [], extra: {}, nsfw: genres.some(g => /\+18|adult|yaoi|smut/iu.test(g)), chapters: items };
}
export async function pages(host, chapterId, releaseId) {
  const id = String(releaseId || chapterId || '');
  if (!/^\d+$/u.test(id)) throw fail('NOT_FOUND', 'Identificador de capítulo inválido');
  const { state } = await load(host, `/capitulo/${id}/`);
  // Las páginas ya no vienen como <img>: están, en orden, en el estado de la página (con anuncios intercalados).
  const chapter = state?.records.find(record => 'pages' in record && 'series_id' in record);
  const pattern = new RegExp(`^https://image[23]\\.ikigaimangas\\.cloud/series/\\d+/${id}/[^?#]+$`, 'u');
  const images = (state?.value(chapter?.pages) ?? []).map(ref => state.value(ref)).filter(url => pattern.test(url ?? ''))
    // Algunos archivos traen espacios y acentos sin codificar.
    .map(url => image(/%[0-9a-f]{2}/iu.test(url) ? url : encodeURI(url)));
  if (!images.length) throw fail('PARSE', 'El capítulo no contiene imágenes', { selector: 'script[type="qwik/json"]' });
  return { images };
}
