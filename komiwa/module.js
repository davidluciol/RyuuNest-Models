import { home, list, search } from './bin/catalog.js';
import { details, pages } from './bin/reader.js';

export default function create(host) {
  return {
    home: () => home(host),
    list: (id, page) => list(host, id, page),
    popular: page => list(host, 'popular', page),
    latest: page => list(host, 'recent', page),
    search: (query, page) => search(host, query, page),
    details: id => details(host, id),
    pages: id => pages(host, id),
  };
}
