// What the site and its metadata share. ORIGIN and BASE must match the
// deployed URL: canonical, hreflang, Open Graph and the sitemap use them.
export const ORIGIN = 'https://mokevnin.github.io';
export const BASE = '/database-design-patterns';
export const ROOT = `${ORIGIN}${BASE}/`;
export const BOOK_TITLE = 'Database Design Patterns';
export const BOOK_DESCRIPTION = 'Database design patterns in the spirit of the Gang of Four';
export const REPO_URL = 'https://github.com/mokevnin/database-design-patterns';
export const AUTHOR_URL = 'https://github.com/mokevnin';

// The order is the language menu's order.
export const LOCALES = ['en', 'ru', 'es'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export const AUTHORS: Record<Locale, string> = {
  en: 'Kirill Mokevnin',
  ru: 'Кирилл Мокевнин',
  es: 'Kirill Mokevnin'
};

/** Public path of a page inside a locale: `README` is the edition's introduction. */
export function pagePath(locale: string, page: string) {
  return page === 'README' ? `${BASE}/${locale}/` : `${BASE}/${locale}/${page}.html`;
}
