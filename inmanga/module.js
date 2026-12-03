import { popular, latest, search, home, list } from './bin/catalog.js';
import { details, pages } from './bin/reader.js';

export default function create(host) {
  return {
    popular: page => popular(host, page),
    latest: page => latest(host, page),
    search: (query, page) => search(host, query, page),
    details: id => details(host, id),
    pages: id => pages(host, id),
    home: () => home(host),
    list: (id, page) => list(host, id, page),
  };
}
