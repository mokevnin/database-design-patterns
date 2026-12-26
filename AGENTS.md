# AGENTS.md

Operating guide for agents (and humans) working in this repository.

## Language

- Book content lives in `book/<locale>/` (ru/en/es); localized chapter skeletons in `templates/<locale>/`.
- Everything else — READMEs, configs, CI, `src/`, and the `book/` files outside locale folders — is written in **English**.
- Book prose addresses the reader as «вы» in `ru` ("you" in `en`), never «ты». The `es` edition addresses the reader as «tú».

## Diagrams

- Use diagrams generously: a chapter has 3–5 of different types, each showing a real mechanism, never decoration. Schema is shown as `erDiagram`; besides it, typical ones are a `sequenceDiagram` of two sessions racing and where a constraint or lock stops one, the steps of a migration, a lifecycle as `stateDiagram-v2`, a decision flowchart leading to sibling patterns, and before/after schemas for anti-patterns. Each has a `title:` caption stating its point and a sentence or two after it saying what to notice.
- Diagrams are written as ```` ```mermaid ```` fences directly in the chapter, so the labels are translated together with the prose and GitHub renders them in the repo.
- `src/book/markdown.ts` turns the fences into a `<mermaid-diagram>` element, and `src/book/mermaid.ts` draws it in the browser and redraws it when the theme toggles. The build therefore does not catch Mermaid syntax errors: open the changed pages and look for a red source block (`[data-mermaid-error]`).
- Shared palette and theme live in `src/book/mermaid.light.json`. Use the `accent`, `warn` and `muted` classes (`node:::accent`) instead of per-diagram `classDef`.
- `src/book/mermaid.dark.json` holds only the keys that differ in dark mode and is merged over the light config. A new color in the light config needs its dark counterpart there. The `accent`/`warn`/`muted` classes and other rules Mermaid has no config key for are plain CSS in `src/styles/book.css`, with a `[data-theme='dark']` value for each color. Diagrams use the page font.
- Use the widest range of Mermaid diagram types the content allows; every type is allowed. `erDiagram` is the main one for this book: tables with key columns, PK/FK/UK markers and crow's-foot cardinalities wherever a chapter shows a schema. Beyond it, pick the type that fits the mechanism: `sequenceDiagram` for concurrent sessions and message flows, `stateDiagram-v2` for lifecycles, `flowchart` for decisions and migration steps, `timeline` and `gantt` for periods and validity over time, `block-beta` and `packet-beta` for physical layouts and bit layouts of identifiers, `gitGraph` for schema versions, `quadrantChart` for trade-off maps, `xychart-beta` and `pie` for measurements and shares, `sankey-beta` for flows of values, `mindmap` for families of patterns, `classDiagram` for the object-to-table mapping.
- `sankey-beta` accepts **ASCII only in node names** — quoting does not help, and Cyrillic or even Spanish accents raise a parse error. Its `title:` and `%%` comments do take non-ASCII. Where it is used, node labels stay English with a `%% TODO` to localize them once upstream is fixed.
- Types that silently drop the frontmatter `title:` the book uses as a caption: `sankey-beta`, `mindmap`, `timeline`, `kanban`, `block-beta`, `architecture-beta`. Put the thesis in the paragraph under the diagram instead. `treemap-beta` scales label size with box area, so the smallest — usually most important — share is the least readable.
- A diagram is read inside a ~690px column (the site's content width). Keep it under ~1200px wide — prefer `flowchart TB` over a long left-to-right chain, and remember that a note hung off a node with `-.-` widens the diagram.

## Markdown formatting

- Do not hard-wrap prose to a fixed column width. Keep each paragraph, list item, and blockquote on one physical source line; use line breaks only for intentional Markdown structure such as headings, separate list items, tables, fenced code, and paragraph boundaries.

## Commits

- Follow [Conventional Commits](https://www.conventionalcommits.org/), written in **English**.
- Enforced by [commitlint](https://commitlint.js.org/) in the `commit-msg` git hook ([hk](https://hk.jdx.dev), `hk.pkl`, installed by the `postinstall` hook in `mise.toml` on every `mise install`) and over the PR range in CI.
- Examples: `feat: add soft delete pattern`, `docs: translate preface to es`, `ci: bump actions to latest`.

## Checks

- `mise run check` runs every check (jactionlint, betterleaks, typos, rumdl, agnix, oxlint, oxfmt, syncpack, TypeScript, tests, local links, merge/case conflicts and symlinks) and must pass before a change is done; CI runs the same task, and the hk `pre-commit` hook runs the same steps on staged files. Steps live in `hk.pkl`. `mise run fix` applies the safe autofixes. Tool versions are pinned in `mise.toml` and `mise.lock`; pnpm is read from `package.json`. Oxfmt formats code and configuration; rumdl owns Markdown.
- `.agents/skills/` (and the `.claude/skills/` symlinks into it) are vendored and pinned by hash in `skills-lock.json`: never edit them by hand.
- Prefer an existing tool over a hand-written script, and install tools through `mise`, never through shell fallback chains.
- Never disable a lint rule to get a change through. An exception is narrow (one path, one rule), carries a reason in the config, and needs a human decision.

## Build / preview

- Use mise 2026.11.3 or newer; CI pins 2026.11.8. Commit `mise.lock` alongside tool updates; it covers Linux x64 and macOS arm64.
- `mise run setup` — install locked deps, pinned linters and git hooks
- `mise run serve` — local preview (Astro dev server)
- `mise run build` — static build into `./dist`
- `mise run preview` — serve `./dist` under the deployed base path
- The site is [Astro Starlight](https://starlight.astro.build/). Chapters stay in `book/` as Markdown that reads well on GitHub, with a `#` title and relative links between files; `src/book/loader.ts` and `src/book/markdown.ts` adapt them at build time, and a link to a missing file fails the build. Never add Starlight-only syntax to a chapter. `public/assets` is a symlink to `book/assets`, so chapters link to scripts with plain relative paths.
- After changing a plugin in `src/book/markdown.ts`, delete `.astro` and `node_modules/.astro`: Astro caches rendered chapters.
- The sidebar comes from the `SUMMARY.md` files. An edition may lack chapters, but not reorder them or add its own. A chapter that an edition lacks is shown there in English with a notice; it stays out of that edition's sidebar, search and the sitemap.
- Page URLs keep their `.html`, and an edition's introduction stays at `<locale>/`: `src/book/integration.ts` moves it there after the build.
- `src/book/seo.ts` builds each page's `<head>`: meta description, canonical, hreflang, Open Graph/Twitter tags and schema.org JSON-LD (WebSite at the root, Book for an edition's introduction, TechArticle with breadcrumbs for a chapter); `src/routeData.ts` puts it on the page in place of Starlight's own tags, and `src/book/sitemap.ts` fills the sitemap. `SUMMARY.md` pages and the 404 page are `noindex` and left out of the sitemap. Dates (sitemap `lastmod`, `dateModified`, the "Last updated" line) come from git, so the Pages workflow checks out the full history. The description is the frontmatter `description:` or else the first paragraph (see CONTRIBUTING.md); the preview image is `book/assets/cover/og-<locale>.png`, the favicon `book/assets/cover/favicon.svg`. `ORIGIN` and `BASE` in `src/book/site.ts` must match the deployed URL. A project site under a path has no `robots.txt` of its own: the sitemap (`sitemap-index.xml`) is submitted in Google Search Console and Yandex Webmaster.
- `mise run update` — bump project tools and dependencies; when hk changes, also update both versioned Pkl imports in `hk.pkl`

## Structure conventions

- Chapter titles are short GoF-style noun names, 1–3 words per locale; the source's long name goes under «Также известен как».
- Write chapters in `en` first, each with its `SUMMARY.md` entry, and maintain the `ru` translation with matching files, navigation and `source_rev`. The `es` edition is deferred to a separate translation pass; until then leave its folder, `SUMMARY.md` and `candidates.md` untouched.
- Patterns are flat files `book/<locale>/<slug>.md`; grouping lives only in `book/<locale>/SUMMARY.md`.
- Shared binary assets and code samples in `book/assets/<slug>/`, referenced via `../assets/<slug>/...`. Diagrams are not assets — see above.
- Canonical locale is `en`: write a pattern in English first; translations follow from it.
- New pattern ideas are tracked in [CANDIDATES.md](CANDIDATES.md) — check it before writing a chapter, and record accepted/rejected there.
- See [CONTRIBUTING.md](CONTRIBUTING.md) for the full authoring workflow.
