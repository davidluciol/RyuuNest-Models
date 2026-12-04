import { API, BASE, SLUG, UUID, fail, image, json, summary, text } from './common.js';

export async function pages(host, id) {
  if (!UUID.test(String(id))) throw fail('NOT_FOUND', 'Identificador de capítulo inválido');
  const data = await json(host, `/manga/chapter/${id}`);
  if (!Array.isArray(data.pages) || !data.pages.length || data.pages.length !== data.totalPages) throw fail('PARSE', 'El capítulo no contiene todas sus páginas');
  const images = data.pages.map(image);
  if (images.some(item => !item)) throw fail('UNSUPPORTED', 'El capítulo usa un dominio de imágenes no verificado', { url: API + `/manga/chapter/${id}` });
  return { images };
}

export async function details(host, id) {
  if (!SLUG.test(String(id))) throw fail('NOT_FOUND', 'Identificador de obra inválido');
  const url = BASE + `/manga/${id}`;
  const document = host.html(await text(host, url));
  const link = document.select('a[href^="/chapter/"]')[0]?.attr('href') || '';
  const chapterId = link.slice('/chapter/'.length);
  if (!UUID.test(chapterId)) throw fail('PARSE', 'La ficha no contiene un capítulo verificable', { url });
  const sample = await json(host, `/manga/chapter/${chapterId}`);
  const manga = sample.manga;
  if (!manga || manga.slug !== id || !UUID.test(manga.id || '') || !manga.title) throw fail('PARSE', 'Datos de obra incompletos', { url });
  const chapters = [];
  for (let page = 1; page <= 100; page += 1) {
    const data = await json(host, `/manga/${manga.id}/chapters?page=${page}&limit=500&sort=asc`);
    if (!Array.isArray(data.chapters) || typeof data.hasMore !== 'boolean') throw fail('PARSE', 'Lista de capítulos incompleta', { url });
    for (const chapter of data.chapters) {
      if (!UUID.test(chapter.id || '')) throw fail('PARSE', 'Identificador de capítulo inválido', { url });
      const number = Number(chapter.number);
      chapters.push({ id: chapter.id, title: chapter.title || `Capítulo ${chapter.number}`, ...(Number.isFinite(number) ? { number } : {}), releases: [{ id: chapter.id }] });
    }
    if (!data.hasMore) break;
    if (page === 100) throw fail('PARSE', 'Demasiadas páginas de capítulos', { url });
  }
  return { ...summary(manga), description: document.select('meta[name="description"]')[0]?.attr('content') || '', genres: (manga.genres || []).map(g => g.name).filter(Boolean), status: manga.status?.slug || 'unknown', altTitles: manga.altTitles || [], extra: {}, chapters: chapters.reverse() };
}
