// What the site reads from book/ itself: which editions have a page, when it
// last changed, and what an edition calls itself.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

import { titleOf } from './loader.ts';
import { BOOK_TITLE, type Locale, LOCALES } from './site.ts';

/** File of a page; without a locale it is the language picker. */
export const fileOf = (locale: Locale | undefined, page: string) =>
  locale ? `book/${locale}/${page}.md` : 'book/README.md';

/** Editions that have a page. */
export const editionsOf = (page: string) =>
  LOCALES.filter((locale) => existsSync(fileOf(locale, page)));

/** An edition's own name: the heading of its introduction. */
export const siteNameOf = (locale: Locale | undefined) =>
  titleOf(readFileSync(fileOf(locale, 'README'), 'utf8')) ?? BOOK_TITLE;

let dates: Map<string, Date> | undefined;

/** Date of the last commit that touched a file, if git knows one. */
export function modifiedAt(file: string) {
  if (!dates) {
    dates = new Map();
    const log = spawnSync('git', ['log', '--format=t:%ct', '--name-only', '--', 'book'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024
    });
    let date = new Date(0);
    for (const line of (log.stdout ?? '').split('\n')) {
      if (line.startsWith('t:')) {
        date = new Date(Number(line.slice(2)) * 1000);
      } else if (line && !dates.has(line)) {
        dates.set(line, date);
      }
    }
  }
  return dates.get(file);
}
