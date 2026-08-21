# Quick Edit

A MediaWiki gadget for quick editing of page sections.

**Product docs:** [Quick Edit on mediawiki.org](https://www.mediawiki.org/wiki/Quick_Edit)

## Features

- Quick edit links for page sections
- Inline editing interface
- Integration with WikiEditor and CodeMirror
- Preview and diff functionality
- Support for edit conflicts resolution

## Project layout

- `scr/quickEdit.js` — lazy loader used on-wiki
- `scr/quickEdit-core.js` — core inline editor logic
- `css/quickEdit-core.css` — styles for the editor UI
- `config/quickEdit-config.js` — optional `window.qeIntegrations` for extra wiki gadgets
- `extra/translateEditor.js` — optional integration script for Translate extension pages

`npm run build` only produces `dist/quickEdit.js`, `dist/quickEdit-core.js`, and `dist/quickEdit-core.css`.
Files in `config/` and `extra/` are not bundled by Vite and should be deployed separately when used.

## Installation

On-wiki loader: [User:Iniquity/quickEdit.js](https://www.mediawiki.org/wiki/User:Iniquity/quickEdit.js)

Local setup:

1. Clone this repository
2. Install dependencies: `npm install`
3. Build: `npm run build`

Requires **Node.js 22+**.

## Development

See [DEVELOPMENT.md](DEVELOPMENT.md).

| Command | Description |
| --- | --- |
| `npm run lint` | ESLint + Stylelint |
| `npm run lint:fix` | Auto-fix lint issues |
| `npm run build` | Lint, then Vite production build → `dist/` |
| `npm run dev` | Vite watch (development build) |

## Code quality

- **ESLint** (`@stylistic`) — formatting and JS rules
- **Stylelint** — CSS in `css/`
- **Husky** + **lint-staged** — pre-commit / pre-push gates
- **GitHub Actions** — lint + build on `master` / PRs; release assets on `v*` tags

## Code style

- Indentation: tabs
- Quotes: single
- Semicolons: required
- Line endings: LF (`.gitattributes`)
- Source of truth: `eslint.config.js` (not Prettier)

## Git hooks

- **pre-commit** — ESLint on staged `*.js`, Stylelint on staged `*.css`
- **pre-push** — full `npm run lint`

## CI

- `.github/workflows/ci.yml` — `npm ci`, lint, build, artifact presence check (`dist/quickEdit.js`, `dist/quickEdit-core.js`, `dist/quickEdit-core.css`)
- `.github/workflows/deploy.yml` — on `v*` tags: build and attach `dist/` assets to the GitHub Release

## Repository

**GitLab is the primary repository.**

- Primary: [GitLab](https://gitlab.wikimedia.org/iniquity/quick-edit)
- Issues & merge requests: [GitLab](https://gitlab.wikimedia.org/iniquity/quick-edit/-/issues)
- Mirror: [GitHub](https://github.com/In1quity/quick-edit) (CI and `v*` releases also run here)

## License

This project is licensed under the Creative Commons Attribution-ShareAlike 3.0 Unported License.
See [LICENSE](LICENSE) file for details.

## Authors

Based on [en:w:User:BrandonXLF/QuickEdit](https://en.wikipedia.org/wiki/User:BrandonXLF/QuickEdit) by BrandonXLF, with changes from [meta:User:Jack who built the house/editHere.js](https://meta.wikimedia.org/wiki/User:Jack_who_built_the_house/editHere.js). Extra functions and refactoring by [Iniquity](https://www.mediawiki.org/wiki/User:Iniquity).
