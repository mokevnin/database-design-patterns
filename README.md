# Database Design Patterns

A catalog of **database design patterns** in the spirit of the "Gang of Four" (GoF): relational schemas for application databases, with PostgreSQL as the reference engine. Document, key-value and analytics modeling are separate books. It is a book built from markdown with [Astro Starlight](https://starlight.astro.build/).

📖 **Online:** <https://mokevnin.github.io/database-design-patterns/>

**Languages:** [Русский](book/ru/) · [English](book/en/) · [Español](book/es/)

## Repository layout

```text
astro.config.ts       — site config: locales, sidebar, links in the header
src/                  — site code: chapter loader, sidebar, SEO, styles and Mermaid palette
book/                 — the book: plain Markdown and its assets
  README.md           — language chooser at the site root
  <locale>/
    SUMMARY.md        — table of contents: groups = headings, patterns = links
    README.md         — locale landing page
    <slug>.md         — a chapter (flat list, no group folders)
  assets/<slug>/      — files (images, SQL samples) shared across languages
templates/<locale>/   — localized pattern.md and anti-pattern.md skeletons
```

Patterns are grouped by area; **anti-patterns** have individual chapters grouped in a separate section. There are no group folders in the tree: patterns are flat files, convenient to read right on GitHub. Grouping and order come from each locale's `SUMMARY.md`. Assets are shared in `book/assets/` and referenced via `../assets/<slug>/...`.

One pattern = a file `book/<locale>/<slug>.md`. The file name (`<slug>`) is the same across all locales.

## Development

```sh
mise run setup    # locked toolchain, workspace dependencies and git hooks
mise run serve    # local preview (Astro dev server)
mise run check    # the same quality gates as CI
mise run build    # static build into ./dist
mise run preview  # serve ./dist as it is deployed
mise run update   # update project tools and dependencies
```

Use [mise](https://mise.jdx.dev/) 2026.11.3 or newer; CI pins 2026.11.4. Node is pinned in `mise.toml`; mise reads pnpm from `package.json`. `mise.lock` records tool downloads and checksums for Linux x64 and macOS arm64. Both setup and CI install from the committed lockfiles. After updating hk, update the two versioned Pkl imports in `hk.pkl` as well.

The [Dev Quality Gates](https://github.com/mokevnin/dev-quality-gates) checks run through `hk.pkl`: code lint and formatting, workspace dependency consistency, Markdown, spelling, agent configuration, workflow security, secrets, local documentation links, conflict markers, filename case collisions and broken symlinks. Local links are checked offline so commits do not depend on external websites. Known dependency vulnerabilities are checked by the scheduled audit workflow.

- How to add a pattern and how translations work — see [CONTRIBUTING.md](CONTRIBUTING.md).
- The canonical locale is `en`; `ru` is translated from it. The `es` translation is deferred.

## License

Text and diagrams — [CC BY-SA 4.0](LICENSE); code samples — CC0.
