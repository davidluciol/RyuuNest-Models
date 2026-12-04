import { BASE, document, fail, image, text } from './common.js';

export async function details(host, id) {
  const path = String(id || '');
  if (!/^\/library\/(?:hentai|manga|doujinshi|comic)\/\d+\/[a-z0-9-]+$/.test(path)) throw fail('NOT_FOUND', 'Identificador de obra inválido');
  const doc = await document(host, BASE + path);
  const title = text(doc, '#md-title');
  if (!title) throw fail('PARSE', 'No se encontró el título de la obra', { url: BASE + path, selector: '#md-title' });
  const cover = image(doc.select('#md-cover')[0]?.attr('src'));
  const reader = doc.select('a.md-preview-read-btn')[0]?.attr('href') || '';
  const match = /^https:\/\/tmohentai\.app\/view_uploads\/(\d+)$/.exec(reader);
  const description = text(doc, '.md-info-row--synopsis .md-info-row__value');
  return { id: path, title, ...(cover ? { cover } : {}), nsfw: true, ...(description ? { description } : {}), genres: doc.select('#md-tags-list a').map((node) => node.text().trim()).filter(Boolean), status: 'unknown', altTitles: [], extra: {}, chapters: match ? [{ id: match[1], title: 'Lectura', releases: [{ id: match[1] }] }] : [] };
}
export async function pages(host, id) {
  const chapter = String(id || '');
  if (!/^\d+$/.test(chapter)) throw fail('NOT_FOUND', 'Identificador de lectura inválido');
  const url = `${BASE}/view_uploads/${chapter}`;
  const doc = await document(host, url);
  const images = doc.select('.reader-img-wrap img').map((node) => image(node.attr('data-src') || node.attr('src'))).filter(Boolean);
  if (!images.length) throw fail('PARSE', 'No se encontraron páginas en el lector', { url, selector: '.reader-img-wrap img' });
  return { images };
}
