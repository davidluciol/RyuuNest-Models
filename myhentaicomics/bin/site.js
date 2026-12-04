const BASE = "https://myhentaicomics.com";
const HEADERS = { Referer: `${BASE}/`, "Accept-Language": "en-US,en;q=0.9" };

function fail(code, message, details) {
  const error = new Error(message);
  error.name = "ModuleError";
  error.code = code;
  if (details !== undefined) error.details = details;
  return error;
}

function number(page) {
  const value = Number(page);
  return Number.isSafeInteger(value) && value > 0 ? value : 1;
}

function galleryId(id) {
  const match = /^gallery\/thumbnails\/(\d+)$/.exec(String(id));
  if (!match) throw fail("NOT_FOUND", "Identificador de galería no válido");
  return match[1];
}

async function document(host, path) {
  const url = `${BASE}${path}`;
  const response = await host.fetch(url, { headers: { ...HEADERS } });
  if (response.status < 200 || response.status >= 300) {
    const code = response.status === 404 ? "NOT_FOUND" : response.status === 429 ? "RATE_LIMITED" : [401, 403].includes(response.status) ? "BLOCKED" : "NETWORK";
    throw fail(code, `El sitio respondió ${response.status}`, { url, status: response.status });
  }
  return host.html(await response.text());
}

function image(src) {
  if (!/^https:\/\/cdn\.myhentaicomics\.com\//i.test(src || "")) return undefined;
  return { url: src, headers: { ...HEADERS } };
}

function entries(doc) {
  const items = [];
  for (const card of doc.select(".comic-inner")) {
    const href = card.select("a")[0]?.attr("href") || "";
    const match = /^\/gallery\/thumbnails\/(\d+)$/.exec(href);
    const title = card.select(".comic-name")[0]?.text().trim();
    if (!match || !title) continue;
    const cover = image(card.select("img")[0]?.attr("src"));
    items.push({ id: `gallery/thumbnails/${match[1]}`, title, ...(cover ? { cover } : {}), kind: "manga", nsfw: true });
  }
  return items;
}

async function listing(host, path, nextPath) {
  const doc = await document(host, path);
  const items = entries(doc);
  const hasNext = doc.select(".pagination a").some((a) => (a.attr("href") || "").split("?")[0] === nextPath);
  return { items, hasNext };
}

export function latest(host, page) {
  const n = number(page);
  return listing(host, n === 1 ? "/" : `/gallery/${n}`, `/gallery/${n + 1}`);
}

export function search(host, query, page) {
  const n = number(page);
  const path = n === 1 ? "/search" : `/search/${n}`;
  return listing(host, `${path}?query=${encodeURIComponent(String(query ?? ""))}`, `/search/${n + 1}`);
}

export async function details(host, id) {
  const gid = galleryId(id);
  const doc = await document(host, `/gallery/thumbnails/${gid}`);
  const title = doc.select("h1")[0]?.text().trim();
  const links = doc.select(".comic-inner a").map((a) => a.attr("href") || "");
  const valid = links.filter((href) => new RegExp(`^/gallery/show/${gid}/[0-9]+$`).test(href));
  if (!title || !valid.length) throw fail("PARSE", "La ficha no contiene páginas", { url: `${BASE}/gallery/thumbnails/${gid}` });
  const cover = image(doc.select(".comic-inner img")[0]?.attr("src"));
  const chapterId = `gallery/thumbnails/${gid}`;
  return { id: chapterId, title, ...(cover ? { cover } : {}), kind: "manga", nsfw: true, genres: [], status: "unknown", altTitles: [], extra: {}, chapters: [{ id: chapterId, title: "Galería", number: 1, releases: [{ id: chapterId }] }] };
}

export async function pages(host, id) {
  const gid = galleryId(id);
  const doc = await document(host, `/gallery/thumbnails/${gid}`);
  const numbers = [];
  for (const node of doc.select(".comic-inner a")) {
    const match = new RegExp(`^/gallery/show/${gid}/([0-9]+)$`).exec(node.attr("href") || "");
    if (match && !numbers.includes(Number(match[1]))) numbers.push(Number(match[1]));
  }
  if (!numbers.length) throw fail("PARSE", "La galería no contiene páginas", { url: `${BASE}/gallery/thumbnails/${gid}` });
  numbers.sort((a, b) => a - b);
  const images = [];
  for (const n of numbers) {
    const reader = await document(host, `/gallery/show/${gid}/${n}`);
    const found = image(reader.select(".gallery-slide img")[0]?.attr("src"));
    if (!found) throw fail("PARSE", "El lector no contiene una imagen válida", { url: `${BASE}/gallery/show/${gid}/${n}`, selector: ".gallery-slide img" });
    images.push(found);
  }
  return { title: "Galería", images };
}
