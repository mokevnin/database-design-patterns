// Builds the sidebar from each locale's SUMMARY.md, so the book's grouping
// keeps living in one Markdown file per language:
//
//   * [Title](file.md)   a chapter; README.md is the locale's home page
//   ## Heading           a sidebar group
//   ### Heading          a group nested in the current `##` group
//
// The `#` title and anything else in the file are ignored.

import { readFileSync } from 'node:fs';

export type Item = { label: string; page: string } | { label: string; items: Item[] };
type Group = Extract<Item, { items: Item[] }>;

export type SidebarItem = { label: string; translations: Record<string, string> } & (
  | { link: string }
  | { items: SidebarItem[] }
);

const LINK = /^\s*[*-]\s+\[([^\]]+)\]\(([^)]+)\.md\)\s*$/;
const HEADING = /^(#{2,3})\s+(.+?)\s*$/;

export function parseSummary(source: string, locale: string): Item[] {
  const items: Item[] = [];
  let group: Group | null = null;
  let subgroup: Group | null = null;

  for (const line of source.split('\n')) {
    const heading = HEADING.exec(line);
    if (heading) {
      const item: Group = { label: heading[2], items: [] };
      if (heading[1] === '##') {
        group = item;
        subgroup = null;
        items.push(group);
      } else {
        if (group === null) {
          throw new Error(`SUMMARY.md (${locale}): "### ${heading[2]}" comes before any "##"`);
        }
        subgroup = item;
        group.items.push(subgroup);
      }
      continue;
    }
    const link = LINK.exec(line);
    if (link) {
      (subgroup ?? group ?? { items }).items.push({ label: link[1], page: link[2] });
    }
  }
  return items;
}

const pagesOf = (item: Item): string[] =>
  'page' in item ? [item.page] : item.items.flatMap(pagesOf);

/** Every item of a summary, groups included, at any depth. */
const flatten = (items: Item[]): Item[] =>
  items.flatMap((item) => ('page' in item ? [item] : [item, ...flatten(item.items)]));

/**
 * One sidebar out of every locale's: the structure and labels of the default
 * locale, with the other locales' labels as translations. A locale may lack
 * chapters it has not translated yet, but not reorder them or add its own.
 */
export function mergeSummaries(byLocale: Record<string, Item[]>, main: string): SidebarItem[] {
  const order = byLocale[main].flatMap(pagesOf);
  for (const [locale, items] of Object.entries(byLocale)) {
    const pages = items.flatMap(pagesOf);
    const expected = order.filter((page) => pages.includes(page));
    const wrong = pages.find((page, index) => page !== expected[index]);
    if (wrong) {
      throw new Error(
        `SUMMARY.md (${locale}): ${wrong}.md is missing or placed differently in ${main}`
      );
    }
  }

  function translate(item: Item): SidebarItem {
    const pages = pagesOf(item);
    const translations: Record<string, string> = {};
    for (const [locale, items] of Object.entries(byLocale)) {
      // A group is the same one if it holds any of the same chapters.
      const same = flatten(items).findLast(
        (other) =>
          'page' in other === 'page' in item && pagesOf(other).some((page) => pages.includes(page))
      );
      if (same) {
        translations[locale] = same.label;
      }
    }
    const { label } = item;
    return 'page' in item
      ? { label, translations, link: item.page === 'README' ? '/' : `/${item.page}` }
      : { label, translations, items: item.items.map(translate) };
  }
  return byLocale[main].map(translate);
}

export function readSidebar(root: string, locales: readonly string[], main: string) {
  const summaries = locales.map((locale) => [
    locale,
    parseSummary(readFileSync(`${root}/${locale}/SUMMARY.md`, 'utf8'), locale)
  ]);
  return mergeSummaries(Object.fromEntries(summaries), main);
}
