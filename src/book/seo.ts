// Search and link-preview metadata: meta description, canonical URL, hreflang
// alternates, Open Graph / Twitter tags and schema.org JSON-LD. They replace
// the tags Starlight writes.

import { isTag } from 'domhandler';
import { DomUtils, parseDocument } from 'htmlparser2';

import {
  AUTHOR_URL,
  AUTHORS,
  DEFAULT_LOCALE,
  type Locale,
  ORIGIN,
  pagePath,
  ROOT
} from './site.ts';

const DESCRIPTION_LIMIT = 200;

const OG_LOCALES: Record<Locale, string> = { en: 'en_US', ru: 'ru_RU', es: 'es_ES' };

export interface HeadTag {
  tag: 'title' | 'base' | 'link' | 'style' | 'meta' | 'script' | 'noscript' | 'template';
  attrs?: Record<string, string | boolean | undefined>;
  content?: string;
}

/**
 * Pages kept out of search results: each edition's SUMMARY.md duplicates the
 * sidebar. Readers still reach it from the introduction, and crawlers follow
 * its links.
 */
export const isNoindex = (page: string) => page === 'SUMMARY';

/**
 * Shorten text to a full first sentence, or cut it on a word boundary.
 */
export function summarize(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= DESCRIPTION_LIMIT) {
    return clean;
  }
  // A sentence ends at . ! ? … followed by a capital letter; "e.g. the" and
  // the ellipsis in "SELECT ... FOR UPDATE" do not end one.
  const sentence = /^.{60,}?(?<!\.)[.!?…](?=\s+["«(¿¡]?\p{Lu})/u.exec(clean);
  if (sentence && sentence[0].length <= DESCRIPTION_LIMIT) {
    return sentence[0];
  }
  const cut = clean.slice(0, DESCRIPTION_LIMIT - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:—–-]+$/, '')}…`;
}

/**
 * The description of a rendered page: its first top-level paragraph, which is a
 * pattern's Intent or the lead of an introduction or appendix. Anti-patterns
 * open with "Also known as" rather than an intent, so their chapters set
 * `description` in frontmatter.
 */
export function describe(html: string) {
  const paragraph = parseDocument(html)
    .children.filter(isTag)
    .find((block) => block.name === 'p' && DomUtils.textContent(block).trim());
  return paragraph ? summarize(DomUtils.textContent(paragraph)) : '';
}

export interface Page {
  locale?: Locale; // None: the language picker at the site root.
  page: string; // File name without .md; README is the edition's introduction.
  title: string;
  siteName: string; // The edition's own name.
  description: string;
  editions: readonly Locale[]; // Editions that have this page.
  modified?: Date;
}

/** Absolute URLs of a page in every edition that has it, and the x-default. */
export function alternatesOf({ page, editions }: Pick<Page, 'page' | 'editions'>) {
  const links = editions.map((lang) => ({
    lang: lang as string,
    url: ORIGIN + pagePath(lang, page)
  }));
  // The picker at the root is the alternate of every introduction.
  const fallback =
    page === 'README' ? ROOT : links.find((link) => link.lang === DEFAULT_LOCALE)?.url;
  return fallback ? [...links, { lang: 'x-default', url: fallback }] : links;
}

export function pageHead(page: Page): HeadTag[] {
  if (page.locale && isNoindex(page.page)) {
    return [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, follow' } }];
  }
  const { locale, title, siteName, description, editions } = page;
  const lang = locale ?? DEFAULT_LOCALE;
  const isIndex = page.page === 'README';
  const url = locale ? ORIGIN + pagePath(locale, page.page) : ROOT;
  const image = `${ROOT}assets/cover/og-${lang}.png`;
  const modified = page.modified?.toISOString();
  const alternates = editions.length > 1 || !locale ? alternatesOf(page) : [];

  const meta = (key: 'name' | 'property', name: string, content: string | undefined): HeadTag[] =>
    content ? [{ tag: 'meta', attrs: { [key]: name, content } }] : [];

  return [
    ...meta('name', 'description', description),
    { tag: 'link', attrs: { rel: 'canonical', href: url } },
    ...alternates.map((link): HeadTag => ({
      tag: 'link',
      attrs: { rel: 'alternate', hreflang: link.lang, href: link.url }
    })),
    ...meta('property', 'og:type', isIndex ? 'website' : 'article'),
    ...meta('property', 'og:site_name', siteName),
    ...meta('property', 'og:title', title),
    ...meta('property', 'og:description', description),
    ...meta('property', 'og:url', url),
    ...meta('property', 'og:locale', OG_LOCALES[lang]),
    ...editions
      .filter((other) => other !== lang)
      .flatMap((other) => meta('property', 'og:locale:alternate', OG_LOCALES[other])),
    ...meta('property', 'og:image', image),
    ...meta('property', 'og:image:width', '1200'),
    ...meta('property', 'og:image:height', '630'),
    ...meta('property', 'og:image:alt', siteName),
    ...meta('property', 'article:modified_time', modified),
    ...meta('name', 'twitter:card', 'summary_large_image'),
    {
      tag: 'script',
      attrs: { type: 'application/ld+json' },
      content: jsonLd(
        structuredData({
          kind: !locale ? 'root' : isIndex ? 'edition' : 'chapter',
          url,
          editionUrl: locale ? ORIGIN + pagePath(locale, 'README') : ROOT,
          siteUrl: ROOT,
          siteName,
          lang,
          title,
          description: description || undefined,
          image,
          author: { name: AUTHORS[lang], url: AUTHOR_URL },
          modified,
          editions
        })
      )
    }
  ];
}

const isOurs = ({ tag, attrs = {} }: HeadTag) =>
  (tag === 'link' && (attrs.rel === 'canonical' || attrs.rel === 'alternate')) ||
  (tag === 'meta' &&
    /^(description$|og:|twitter:)/.test(String(attrs.name ?? attrs.property ?? '')));

/** Swap the metadata Starlight wrote for the book's own. */
export function replaceMetadata(head: HeadTag[], page: Page): HeadTag[] {
  const kept = head
    .filter((tag) => !isOurs(tag))
    // An introduction is titled with the edition's own name: do not repeat it.
    .map((tag) =>
      tag.tag === 'title' && page.page === 'README' ? { ...tag, content: page.title } : tag
    );
  return [...kept, ...pageHead(page)];
}

interface StructuredPage {
  kind: 'root' | 'edition' | 'chapter';
  url: string;
  editionUrl: string; // The introduction of the page's edition.
  siteUrl: string;
  siteName: string;
  lang: string;
  title: string;
  description: string | undefined;
  image: string;
  author: { name: string; url: string } | undefined;
  modified: string | undefined; // ISO date of the last change.
  editions: readonly string[]; // Locales that have this page.
}

/**
 * schema.org graph of a page: the language picker is the WebSite, an edition's
 * introduction is the Book, a chapter is a TechArticle within it.
 */
export function structuredData(page: StructuredPage): Record<string, unknown> {
  const author = page.author ? { '@type': 'Person', ...page.author } : undefined;
  const website = { '@type': 'WebSite', '@id': `${page.siteUrl}#website`, url: page.siteUrl };
  const book = {
    '@type': 'Book',
    '@id': `${page.editionUrl}#book`,
    name: page.siteName,
    url: page.editionUrl,
    inLanguage: page.lang,
    bookFormat: 'https://schema.org/EBook',
    isAccessibleForFree: true,
    author,
    image: page.image
  };

  if (page.kind === 'root') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          ...website,
          name: page.title,
          description: page.description,
          inLanguage: page.editions
        }
      ]
    };
  }
  if (page.kind === 'edition') {
    return {
      '@context': 'https://schema.org',
      '@graph': [{ ...book, description: page.description, dateModified: page.modified }]
    };
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TechArticle',
        '@id': `${page.url}#article`,
        headline: page.title,
        description: page.description,
        url: page.url,
        mainEntityOfPage: page.url,
        inLanguage: page.lang,
        image: page.image,
        author,
        dateModified: page.modified,
        isPartOf: { '@id': book['@id'] }
      },
      book,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: page.siteName, item: page.editionUrl },
          { '@type': 'ListItem', position: 2, name: page.title, item: page.url }
        ]
      }
    ]
  };
}

/**
 * JSON for a `<script>` element: undefined fields drop out, and `<` is
 * escaped so text such as `</script>` cannot end the element.
 */
export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
