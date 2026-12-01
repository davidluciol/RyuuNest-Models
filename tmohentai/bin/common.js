export const BASE = 'https://tmohentai.app';
export const headers = () => ({ Referer: `${BASE}/`, 'Accept-Language': 'es-ES,es;q=0.9' });
export function fail(code, message, details) {
  const error = new Error(message);
  error.name = 'ModuleError';
  error.code = code;
  if (details !== undefined) error.details = details;
  return error;
}
export async function document(host, url) {
  const response = await host.fetch(url, { headers: headers() });
  if (response.status < 200 || response.status >= 300) {
    const code = response.status === 404 ? 'NOT_FOUND' : response.status === 429 ? 'RATE_LIMITED' : [401, 403].includes(response.status) ? 'BLOCKED' : 'NETWORK';
    throw fail(code, `El sitio respondió ${response.status}`, { url, status: response.status });
  }
  return host.html(await response.text());
}
export const text = (node, selector) => node.select(selector)[0]?.text().replace(/\s+/g, ' ').trim() || '';
export const image = (url) => /^https:\/\/storage\.tmohentai\.app\//.test(url || '') ? { url, headers: headers() } : undefined;
export const pageNumber = (page) => Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;
