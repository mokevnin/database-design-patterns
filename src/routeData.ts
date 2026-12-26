import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';

import { editionsOf, fileOf, modifiedAt, siteNameOf } from './book/files.ts';
import { describe, type HeadTag, replaceMetadata } from './book/seo.ts';
import { BASE, DEFAULT_LOCALE, LOCALES } from './book/site.ts';

type Sidebar = StarlightRouteData['sidebar'];

/** `/base/es/soft-delete.html` → `soft-delete`; an edition's own page is its README. */
const pageOf = (href: string) =>
  href
    .slice(BASE.length)
    .split('/')[2]
    ?.replace(/\.html$/, '') || 'README';

/** An edition lists only the chapters it has. */
function only(items: Sidebar, has: (href: string) => boolean): Sidebar {
  return items
    .map((item) => (item.type === 'group' ? { ...item, entries: only(item.entries, has) } : item))
    .filter((item) => (item.type === 'group' ? item.entries.length > 0 : has(item.href)));
}

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  if (route.id === '404') {
    route.head.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex, follow' } });
    return;
  }
  // The language picker belongs to no edition, though Starlight gives it one.
  const [folder, page = 'README'] = route.id.split('/');
  const edition = LOCALES.find((locale) => locale === folder);
  route.siteTitleHref = edition ? `${BASE}/${edition}/` : `${BASE}/`;

  // Starlight shows an untranslated chapter in the default language with a
  // notice. To search engines it is the original; site search leaves it out.
  const locale = route.isFallback ? DEFAULT_LOCALE : edition;
  if (route.isFallback) {
    route.entry = { ...route.entry, data: { ...route.entry.data, pagefind: false } };
  }
  if (edition) {
    const has = (href: string) => editionsOf(pageOf(href)).includes(edition);
    route.sidebar = only(route.sidebar, has);
    const { prev, next } = route.pagination;
    route.pagination = {
      prev: prev && has(prev.href) ? prev : undefined,
      next: next && has(next.href) ? next : undefined
    };
  }

  const modified = modifiedAt(fileOf(locale, page));
  route.lastUpdated = edition && modified;
  route.head = replaceMetadata(route.head as HeadTag[], {
    locale,
    page,
    title: route.entry.data.title,
    siteName: siteNameOf(locale),
    description: route.entry.data.description || describe(route.entry.rendered?.html ?? ''),
    editions: editionsOf(page),
    modified
  }) as typeof route.head;
});
