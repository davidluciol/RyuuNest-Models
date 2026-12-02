/**
 * Hitomi.la — módulo script de RyuuNest para `https://hitomi.la`.
 * El sitio es una SPA: las listas son archivos binarios `.nozomi` (IDs de 4 bytes) y cada
 * galería es un `galleries/<id>.js`. Todo va por `host.fetch` (`bytes()` para los binarios).
 * T45 · las listas devuelven tarjetas `pending` (solo el ID) y `summaries(ids)` las completa por
 * lotes cuando la app las muestra: así abrir una lista cuesta 1 petición, no 24. Pide app ≥ 1.2.0.
 */

import { popular, latest, search, home, list, filters, summaries } from "./bin/catalog.js";
import { details } from "./bin/details.js";
import { pages } from "./bin/pages.js";

export default function create(host) {
  return {
    popular: (page) => popular(host, page),
    latest: (page) => latest(host, page),
    search: (query, page, activeFilters) => search(host, query, page, activeFilters),
    home: () => home(host),
    list: (sectionId, page) => list(host, sectionId, page),
    filters: async () => filters(),
    summaries: (ids) => summaries(host, ids),
    details: (seriesId) => details(host, seriesId),
    pages: (chapterId) => pages(host, chapterId),
  };
}
