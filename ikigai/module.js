import { home, list, popular, latest, search, details, pages } from './bin/site.js';

export default function create(host) {
  return {
    home: () => home(host),
    list: (id, page) => list(host, id, page),
    popular: page => popular(host, page),
    latest: page => latest(host, page),
    search: () => search(),
    details: id => details(host, id),
    pages: (chapterId, releaseId) => pages(host, chapterId, releaseId),
  };
}
