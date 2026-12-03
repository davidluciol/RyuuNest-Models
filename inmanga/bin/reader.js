import { BASE, CDN, UUID, seriesPattern, chapterPattern, imageHeaders, coverOf, fetchText, fail, text } from './common.js';

export async function details(host, id) {
  const match = seriesPattern.exec(String(id ?? ''));
  if (!match) throw fail('NOT_FOUND', 'Identificador de manga no válido');
  const [, slug, mangaId] = match;
  const url = `/ver/manga/${slug}/${mangaId}`;
  const doc = host.html(await fetchText(host, url));
  const title = text(doc, '.manga-index-sinopsis-detail-cover-photo-layout h1');
  if (!title) throw fail('PARSE', 'La página no es una ficha de InManga', {url: `${BASE}${url}`});
  const description = text(doc, '.manga-index-sinopsis-detail-cover-photo-layout .panel-body');
  let data;
  try {
    const response = JSON.parse(await fetchText(host, `/chapter/getall?mangaIdentification=${mangaId}`));
    data = JSON.parse(response.data);
  } catch (error) {
    if (error.name === 'ModuleError') throw error;
    throw fail('PARSE', 'No se pudo leer la lista de capítulos');
  }
  if (!data.success || !Array.isArray(data.result)) throw fail('PARSE', 'Lista de capítulos no válida');
  const chapters = [];
  const guid = new RegExp(`^${UUID}$`);
  for (const entry of data.result) {
    if (!guid.test(entry.Identification ?? '') || !/^[0-9.]+$/.test(String(entry.FriendlyChapterNumberUrl ?? ''))) continue;
    const chapterId = `${slug}/${mangaId}/${entry.FriendlyChapterNumberUrl}/${entry.Identification.toLowerCase()}`;
    chapters.push({id: chapterId, title: `Capítulo ${entry.FriendlyChapterNumber ?? entry.Number}`, number: Number(entry.Number), releases: [{id: chapterId}]});
  }
  chapters.sort((a, b) => b.number - a.number);
  const adult = doc.select('#IsAdultContent')[0]?.attr('value')?.toLowerCase() === 'true';
  const statusValue = doc.select('#broadcastStatusInput')[0]?.attr('value');
  return {id, title, cover: coverOf(mangaId), nsfw: adult, description, genres: [], status: statusValue === '1' ? 'ongoing' : statusValue === '2' ? 'completed' : 'unknown', altTitles: [], extra: {}, chapters};
}

export async function pages(host, id) {
  const match = chapterPattern.exec(String(id ?? ''));
  if (!match) throw fail('NOT_FOUND', 'Identificador de capítulo no válido');
  const [, , mangaId, , chapterId] = match;
  const path = `/chapter/chapterIndexControls?identification=${chapterId}`;
  const doc = host.html(await fetchText(host, path));
  const guid = new RegExp(`^${UUID}$`);
  const images = doc.select('img.ImageContainer[data-pagenumber]').map(img => img.attr('id')).filter(value => guid.test(value ?? '')).map(pageId => ({url: `${CDN}/i/m/${mangaId.toLowerCase()}/c/${chapterId.toLowerCase()}/o/${pageId.toLowerCase()}.jpg`, headers: imageHeaders()}));
  if (!images.length) throw fail('PARSE', 'No se encontraron páginas del capítulo', {url: `${BASE}${path}`, selector: 'img.ImageContainer[data-pagenumber]'});
  return {images};
}
