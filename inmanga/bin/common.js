export const BASE = 'https://inmanga.com';
export const CDN = 'https://cdn1.intomanga.com';
export const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
export const seriesPattern = new RegExp(`^([a-zA-Z0-9%._~-]+)\/(${UUID})$`);
export const chapterPattern = new RegExp(`^([a-zA-Z0-9%._~-]+)\/(${UUID})\/([0-9.]+)\/(${UUID})$`);
export const imageHeaders = () => ({ Referer: `${BASE}/`, 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36' });

export function fail(code, message, details) {
  const error = new Error(message);
  error.name = 'ModuleError';
  error.code = code;
  if (details !== undefined) error.details = details;
  return error;
}

export async function fetchText(host, path, options = {}) {
  const url = `${BASE}${path}`;
  const response = await host.fetch(url, { ...options, headers: { ...imageHeaders(), 'X-Requested-With': 'XMLHttpRequest', ...options.headers } });
  if (response.status < 200 || response.status >= 300) {
    const code = response.status === 404 ? 'NOT_FOUND' : response.status === 429 ? 'RATE_LIMITED' : response.status === 401 || response.status === 403 ? 'BLOCKED' : 'NETWORK';
    throw fail(code, `InManga respondió ${response.status}`, {url, status: response.status});
  }
  return response.text();
}

export const text = (node, selector) => node.select(selector)[0]?.text().replace(/\s+/g, ' ').trim() ?? '';
export const coverOf = id => ({url: `${CDN}/i/m/${id.toLowerCase()}/t/o/${id.toLowerCase()}.jpg`, headers: imageHeaders()});
