import { popular, latest, search, home, list, filters } from './bin/catalog.js';
import { details, pages } from './bin/reader.js';

export default function create(host) {
  return {
    popular: (page) => popular(host, page),
    latest: (page) => latest(host, page),
    search: (query, page, activeFilters) => search(host, query, page, activeFilters),
    home: () => home(host),
    list: (section, page) => list(host, section, page),
    filters: () => filters(host),
    details: (id) => details(host, id),
    pages: (id) => pages(host, id),
  };
}
