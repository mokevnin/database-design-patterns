import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

import { siteNameOf } from './src/book/files.ts';
import { bookSite, sitemapAlias } from './src/book/integration.ts';
import { bookHast, bookMdast } from './src/book/markdown.ts';
import {
  BASE,
  BOOK_DESCRIPTION,
  DEFAULT_LOCALE,
  LOCALES,
  ORIGIN,
  REPO_URL
} from './src/book/site.ts';
import { sitemapItem } from './src/book/sitemap.ts';
import { readSidebar } from './src/book/summary.ts';

export default defineConfig({
  site: ORIGIN,
  base: BASE,
  // Keep the .html URLs the book has always had.
  trailingSlash: 'ignore',
  build: { format: 'file' },
  // Loaded on demand, so the dev server would only find it, and reload, on the first diagram.
  vite: { optimizeDeps: { include: ['mermaid'] } },
  markdown: {
    processor: satteri({
      mdastPlugins: [bookMdast],
      hastPlugins: [bookHast],
      // The chapters carry the punctuation of their own language.
      features: { smartPunctuation: false }
    })
  },
  integrations: [
    bookSite(),
    starlight({
      title: Object.fromEntries(LOCALES.map((locale) => [locale, siteNameOf(locale)])),
      titleDelimiter: '·',
      description: BOOK_DESCRIPTION,
      favicon: '/assets/cover/favicon.svg',
      head: [
        {
          tag: 'link',
          attrs: { rel: 'apple-touch-icon', href: `${BASE}/assets/cover/apple-touch-icon.png` }
        }
      ],
      defaultLocale: DEFAULT_LOCALE,
      // No root locale: the site root is the language picker.
      locales: {
        en: { label: 'English', lang: 'en' },
        ru: { label: 'Русский', lang: 'ru' },
        es: { label: 'Español', lang: 'es' }
      },
      sidebar: readSidebar('book', LOCALES, DEFAULT_LOCALE),
      social: [
        { icon: 'github', label: 'GitHub', href: REPO_URL },
        {
          icon: 'telegram',
          label: 'Organized Programming (Telegram)',
          href: 'https://t.me/orgprog'
        },
        {
          icon: 'youtube',
          label: 'Organized Programming (YouTube)',
          href: 'https://www.youtube.com/@mokevnin'
        }
      ],
      customCss: ['./src/styles/book.css'],
      // A comment on a sample's first line is part of it, not a file name.
      expressiveCode: { frames: { extractFileNameFromCode: false } },
      markdown: { processedDirs: ['./book'] },
      routeMiddleware: './src/routeData.ts'
    }),
    sitemap({ serialize: sitemapItem }),
    sitemapAlias()
  ]
});
