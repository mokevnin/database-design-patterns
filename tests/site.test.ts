import assert from 'node:assert/strict';
import { test } from 'node:test';

import { editionsOf } from '../src/book/files.ts';
import { titleOf } from '../src/book/loader.ts';
import {
  alternatesOf,
  describe,
  type HeadTag,
  jsonLd,
  pageHead,
  replaceMetadata,
  structuredData,
  summarize
} from '../src/book/seo.ts';
import { BASE, DEFAULT_LOCALE, LOCALES, ROOT } from '../src/book/site.ts';
import { sitemapItem } from '../src/book/sitemap.ts';
import { mergeSummaries, parseSummary, readSidebar } from '../src/book/summary.ts';
import { renderChapter } from './render.ts';

const find = (head: HeadTag[], attributes: Record<string, string>) =>
  head.find(({ attrs = {} }) =>
    Object.entries(attributes).every(([key, value]) => attrs[key] === value)
  )?.attrs;

const chapter = {
  locale: 'ru',
  page: 'soft-delete',
  title: 'Мягкое удаление',
  siteName: 'Паттерны',
  description: 'Суть.',
  editions: ['en', 'ru']
} as const;

const en = parseSummary(
  '* [Home](README.md)\n\n## Identity\n\n* [Key](key.md)\n* [Merge](merge.md)\n\n## Next\n\n* [Ideas](ideas.md)',
  'en'
);

test('locales share one sidebar with translated labels', () => {
  const ru = parseSummary(
    '* [Начало](README.md)\n\n## Идентификация\n\n* [Ключ](key.md)\n* [Слияние](merge.md)\n\n## Дальше\n\n* [Идеи](ideas.md)',
    'ru'
  );
  assert.deepEqual(mergeSummaries({ en, ru }, 'en').slice(0, 2), [
    { label: 'Home', translations: { en: 'Home', ru: 'Начало' }, link: '/' },
    {
      label: 'Identity',
      translations: { en: 'Identity', ru: 'Идентификация' },
      items: [
        { label: 'Key', translations: { en: 'Key', ru: 'Ключ' }, link: '/key' },
        { label: 'Merge', translations: { en: 'Merge', ru: 'Слияние' }, link: '/merge' }
      ]
    }
  ]);
});

test('an unfinished edition translates only what it has', () => {
  const es = parseSummary('* [Inicio](README.md)\n\n## Próximos\n\n* [Ideas](ideas.md)', 'es');
  const [home, identity, next] = mergeSummaries({ en, es }, 'en');
  assert.equal(home.translations.es, 'Inicio');
  assert.equal(identity.translations.es, undefined);
  assert.equal(next.translations.es, 'Próximos');
});

test('an edition cannot reorder chapters or add its own', () => {
  const swapped = parseSummary('* [B](merge.md)\n* [A](key.md)', 'ru');
  const extra = parseSummary('* [A](key.md)\n* [X](extra.md)', 'ru');
  assert.throws(() => mergeSummaries({ en, ru: swapped }, 'en'), /merge\.md/);
  assert.throws(() => mergeSummaries({ en, ru: extra }, 'en'), /extra\.md/);
});

test('every edition lists each chapter it has', () => {
  type Item = ReturnType<typeof readSidebar>[number];
  const leaves = (item: Item): Item[] => ('link' in item ? [item] : item.items.flatMap(leaves));
  const items = readSidebar('book', LOCALES, DEFAULT_LOCALE).flatMap(leaves);
  assert.ok(items.length > 0);
  for (const item of items) {
    const page = 'link' in item ? item.link.slice(1) || 'README' : '';
    assert.deepEqual(Object.keys(item.translations).toSorted(), editionsOf(page).toSorted(), page);
  }
});

test('links between files become page URLs', async () => {
  const html = await renderChapter(
    '[a](soft-delete.md) [b](decision-atlas.md#графы) [c](README.md) [d](../assets/soft-delete/soft-delete.sql) [e](https://example.org/x.md)',
    'ru/preface.md'
  );
  assert.deepEqual(
    [...html.matchAll(/href="([^"]+)"/g)].map((match) => decodeURI(match[1])),
    [
      `${BASE}/ru/soft-delete.html`,
      `${BASE}/ru/decision-atlas.html#графы`,
      `${BASE}/ru/`,
      `${BASE}/assets/soft-delete/soft-delete.sql`,
      'https://example.org/x.md'
    ]
  );
  await assert.rejects(renderChapter('[a](no-such.md)', 'ru/preface.md'), /broken link/);
});

test('a mermaid fence becomes a diagram element with its source intact', async () => {
  const html = await renderChapter('```mermaid\nflowchart TB\n  a["x"] --> b\n```', 'ru/x.md');
  assert.match(
    html,
    /<mermaid-diagram [^>]*code="flowchart TB&#10; {2}a\[&quot;x&quot;\] --&gt; b"/
  );
});

test('the title moves out of the text and heading ids stay stable', async () => {
  const source = '# `Ключ` строки\n\n## Cómo votar\n\n### Пример\n\n### Пример\n';
  assert.equal(titleOf(source), 'Ключ строки');
  const html = await renderChapter(source, 'ru/x.md');
  assert.doesNotMatch(html, /<h1/);
  assert.deepEqual(
    [...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]),
    ['como-votar', 'пример', 'пример-1']
  );
});

test('the description is the first top-level paragraph', () => {
  assert.equal(
    describe('<h2>Intent</h2><ul><li><p>No.</p></li></ul><p>The intent.</p>'),
    'The intent.'
  );
  assert.equal(describe('<ul></ul>'), '');
});

test('a long description is cut at the first full sentence', () => {
  const first =
    'Soft delete marks a row as deleted instead of removing it, so the data can be restored.';
  const text = `${first} ${'The chapter shows the costs of that choice. '.repeat(5)}`;
  assert.equal(summarize(text), first);
});

test('a description without a sentence break is cut on a word boundary', () => {
  const result = summarize('word '.repeat(60));
  assert.ok(result.length <= 200);
  assert.match(result, /word…$/);
});

test('a short description is kept whole', () => {
  assert.equal(summarize('  A catalog\n of patterns. '), 'A catalog of patterns.');
});

test('head tags carry canonical, hreflang and x-default links', () => {
  const head = pageHead(chapter);
  assert.equal(find(head, { rel: 'canonical' })?.href, `${ROOT}ru/soft-delete.html`);
  assert.equal(find(head, { hreflang: 'x-default' })?.href, `${ROOT}en/soft-delete.html`);
  assert.equal(find(head, { hreflang: 'es' }), undefined);
  assert.equal(find(head, { property: 'og:image' })?.content, `${ROOT}assets/cover/og-ru.png`);
});

test('the language picker is the x-default of every introduction', () => {
  assert.deepEqual(alternatesOf({ page: 'README', editions: ['en', 'ru'] }), [
    { lang: 'en', url: `${ROOT}en/` },
    { lang: 'ru', url: `${ROOT}ru/` },
    { lang: 'x-default', url: ROOT }
  ]);
});

test("the book's metadata replaces Starlight's and leaves other tags alone", () => {
  const head = replaceMetadata(
    [
      { tag: 'title', content: 'Паттерны · Паттерны' },
      { tag: 'meta', attrs: { name: 'description', content: 'old' } },
      { tag: 'link', attrs: { rel: 'canonical', href: 'old' } },
      { tag: 'link', attrs: { rel: 'sitemap', href: '/sitemap-index.xml' } }
    ],
    { ...chapter, page: 'README', title: 'Паттерны' }
  );
  assert.ok(!JSON.stringify(head).includes('"old"'));
  assert.ok(find(head, { rel: 'sitemap' }));
  assert.equal(head[0].content, 'Паттерны');
});

test('the tables of contents stay out of search results', () => {
  const head = pageHead({ ...chapter, page: 'SUMMARY' });
  assert.equal(find(head, { name: 'robots' })?.content, 'noindex, follow');
  assert.equal(sitemapItem({ url: `${ROOT}en/SUMMARY` }), undefined);
});

test('the sitemap lists canonical URLs of the editions that have a page', () => {
  assert.equal(sitemapItem({ url: `${ROOT}ru` })?.url, `${ROOT}ru/`);
  assert.equal(sitemapItem({ url: ROOT })?.url, ROOT);
  const item = sitemapItem({ url: `${ROOT}ru/soft-delete` });
  assert.equal(item?.url, `${ROOT}ru/soft-delete.html`);
  assert.deepEqual(
    item?.links.map((link) => link.lang),
    ['en', 'ru', 'x-default']
  );
  // Starlight builds this page from the English chapter.
  assert.equal(sitemapItem({ url: `${ROOT}es/soft-delete` }), undefined);
});

test('a chapter is a TechArticle within its edition', () => {
  const graph = structuredData({
    kind: 'chapter',
    url: 'https://example.org/en/soft-delete.html',
    editionUrl: 'https://example.org/en/',
    siteUrl: 'https://example.org/',
    siteName: 'Database Design Patterns',
    lang: 'en',
    title: 'Soft Delete',
    description: undefined,
    image: 'https://example.org/og-en.png',
    author: { name: 'Author', url: 'https://example.org/author' },
    modified: '2026-11-11T12:07:43.000Z',
    editions: ['en', 'ru']
  });
  const [article, book, breadcrumbs] = graph['@graph'] as any[];
  assert.equal(article['@type'], 'TechArticle');
  assert.deepEqual(article.isPartOf, { '@id': 'https://example.org/en/#book' });
  assert.equal(book['@id'], 'https://example.org/en/#book');
  assert.deepEqual(
    breadcrumbs.itemListElement.map((item: any) => item.item),
    ['https://example.org/en/', 'https://example.org/en/soft-delete.html']
  );
  assert.ok(!('description' in JSON.parse(jsonLd(graph))['@graph'][0]));
});

test('JSON-LD cannot close its script element', () => {
  assert.equal(jsonLd({ text: '</script>' }), '{"text":"\\u003c/script>"}');
});
