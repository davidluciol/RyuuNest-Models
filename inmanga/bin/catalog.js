import { UUID, seriesPattern, coverOf, fetchText, text, fail } from './common.js';

const chapterLink = new RegExp(`^/ver/manga/([a-zA-Z0-9%._~-]+)/[0-9.]+/(${UUID})$`);
const coverId = new RegExp(`/i/m/(${UUID})/`, 'i');
const pageNumber = page => Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;

function itemsFrom(doc) {
  const seen = new Set();
  const items = [];
  for (const link of doc.select('a[href*="/ver/manga/"]')) {
    const path = (link.attr('href') ?? '').replace(/^\/ver\/manga\//, '');
    const direct = seriesPattern.exec(path);
    const chapter = chapterLink.exec(link.attr('href') ?? '');
    const img = link.select('img')[0];
    const image = img?.attr('data-src') || img?.attr('src') || '';
    const id = direct ? `${direct[1]}/${direct[2].toLowerCase()}` : chapter && coverId.test(image) ? `${chapter[1]}/${coverId.exec(image)[1].toLowerCase()}` : '';
    const mangaId = id.split('/')[1];
    if (!id || seen.has(mangaId)) continue;
    const title = text(link, 'h4') || text(link, 'strong') || (img?.attr('alt') ?? '').replace(/ Manga Online.*$/i, '').trim();
    if (!title) continue;
    seen.add(mangaId);
    items.push({id, title, cover: coverOf(mangaId)});
  }
  return items;
}

async function fixedList(host, path, page) {
  if (pageNumber(page) > 1) return {items: [], hasNext: false};
  const doc = host.html(await fetchText(host, path));
  return {items: itemsFrom(doc), hasNext: false};
}
export const popular = (host, page) => fixedList(host, '/manga/getMostViewedMangas', page);
export const latest = (host, page) => fixedList(host, '/chapter/getRecentChapters', page);

export async function search(host, query, page) {
  const n = pageNumber(page);
  const body = `filter%5Bgeneres%5D%5B%5D=-1&filter%5BqueryString%5D=${encodeURIComponent(String(query ?? '').trim())}&filter%5Bskip%5D=${(n - 1) * 10}&filter%5Btake%5D=10&filter%5Bsortby%5D=5&filter%5BbroadcastStatus%5D=&filter%5BonlyFavorites%5D=false&d=`;
  const html = await fetchText(host, '/manga/getMangasConsultResult', {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'}, body});
  const items = itemsFrom(host.html(html));
  return {items, hasNext: items.length === 10};
}
export async function list(host, id, page) {
  if (id === 'latest') return latest(host, page);
  if (id === 'popular') return popular(host, page);
  throw fail('UNSUPPORTED', 'Sección desconocida');
}
export async function home(host) {
  const [recent, mostViewed] = await Promise.all([latest(host, 1), popular(host, 1)]);
  return {sections: [{id: 'latest', title: 'Últimas actualizaciones', kind: 'list', ...recent}, {id: 'popular', title: 'Mangas populares', kind: 'list', ...mostViewed}]};
}
