// The sitemap plugin guesses URLs and translations from the build output. This
// lists the canonical URLs, the editions each page really has, and git dates.

import { editionsOf, fileOf, modifiedAt } from './files.ts';
import { alternatesOf, isNoindex } from './seo.ts';
import { BASE, LOCALES, ORIGIN, pagePath, ROOT } from './site.ts';

/** Sitemap entry of a built page, or nothing for one that stays out of search. */
export function sitemapItem({ url }: { url: string }) {
  const [name = '', page = 'README'] = url
    .slice(ORIGIN.length + BASE.length)
    .replace(/^\/|\/$|\.html$/g, '')
    .split('/');
  const locale = LOCALES.find((candidate) => candidate === name);
  const editions = editionsOf(page);
  if ((name && !locale) || (locale && !editions.includes(locale)) || isNoindex(page)) {
    return undefined;
  }
  return {
    url: locale ? ORIGIN + pagePath(locale, page) : ROOT,
    lastmod: modifiedAt(fileOf(locale, page))?.toISOString(),
    links: alternatesOf({ page, editions })
  };
}
