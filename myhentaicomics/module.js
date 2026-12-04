import { latest, search, details, pages } from "./bin/site.js";

export default function create(host) {
  return {
    latest: (page) => latest(host, page),
    search: (query, page) => search(host, query, page),
    details: (id) => details(host, id),
    pages: (id) => pages(host, id),
  };
}
