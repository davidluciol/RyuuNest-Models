export const BASE = 'https://www.komiwa.net';
export const API = 'https://b78sk.komiwa.net';
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SLUG = /^[a-z0-9-]{1,200}$/;

export function fail(code, message, details) {
  const error = new Error(message);
  error.name = 'ModuleError';
  error.code = code;
  if (details !== undefined) error.details = details;
  return error;
}

export async function text(host, url, options = {}) {
  const response = await host.fetch(url, options);
  if (response.status < 200 || response.status >= 300) {
    const status = response.status;
    const code = status === 404 ? 'NOT_FOUND' : status === 429 ? 'RATE_LIMITED' : status === 401 || status === 403 ? 'BLOCKED' : 'NETWORK';
    throw fail(code, `Komiwa respondió ${status}`, { url, status });
  }
  return response.text();
}

export async function json(host, path, body) {
  const url = API + path;
  const options = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const raw = await text(host, url, options);
  let result;
  try { result = JSON.parse(raw); } catch { throw fail('PARSE', 'La API no devolvió JSON válido', { url }); }
  if (result?.success !== true || !result.data) throw fail('PARSE', 'Respuesta incompleta de Komiwa', { url });
  return result.data;
}

export function image(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'images.komiwa.net' ? { url } : undefined;
  } catch { return undefined; }
}

export function summary(manga) {
  const cover = image(manga.cover);
  const kind = ['manga', 'manhwa', 'manhua'].includes(manga.type?.slug) ? manga.type.slug : 'manga';
  return { id: manga.slug, title: manga.title, kind, nsfw: manga.ageRating === 'EROTIC', ...(cover ? { cover } : {}) };
}
