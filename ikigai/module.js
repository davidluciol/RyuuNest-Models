import { home, list, popular, latest, search, filters, details, pages } from './bin/site.js';

export default function create(host) {
  return {
    home: () => home(host),
    list: (id, page) => list(host, id, page),
    popular: page => popular(host, page),
    latest: page => latest(host, page),
    search: (query, page, values) => search(host, query, page, values),
    filters: () => filters(host),
    details: id => details(host, id),
    pages: (chapterId, releaseId) => pages(host, chapterId, releaseId),
  };
}
