# Development

Quick Edit is a client-side MediaWiki gadget. There is no local UI server: `npm run dev` watches Vite compile into `dist/`. Load built files on a wiki to test the editor.

## Prerequisites

- Node.js 22+
- npm 10+

## Setup

```bash
npm install
```

On Windows, keep LF line endings in this repo:

```bash
git config core.autocrlf false
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run lint` | ESLint + Stylelint |
| `npm run lint:fix` | Auto-fix lint issues |
| `npm run build` | Lint (`prebuild`), then Vite production build → `dist/` |
| `npm run build:dev` | Vite development build (unminified, sourcemaps) |
| `npm run build:prod` | Vite production build (minified) |
| `npm run dev` | Vite watch (`development` mode) |

## Code quality

**ESLint** — `eslint.config.js`. Formatting via `@stylistic` (tabs, LF, single quotes, semicolons). Not Prettier.

**Stylelint** — `stylelint.config.js`, CSS under `css/`.

**Husky + lint-staged**

- `pre-commit`: ESLint on staged `*.js`, Stylelint on staged `*.css`
- `pre-push`: full `npm run lint`

**CI** — `.github/workflows/ci.yml`: Node 22, `npm ci`, lint, build, check `dist/quickEdit.js`, `dist/quickEdit-core.js`, and `dist/quickEdit-core.css`.

**Deploy** — `.github/workflows/deploy.yml`: on `v*` tags, build and attach loader, core, and CSS to the GitHub Release.

## Workflow

1. Before committing: Husky runs lint-staged
2. Manual quality pass: `npm run lint:fix` then `npm run lint`
3. Build: `npm run build`

## Configuration files

| File | Role |
| --- | --- |
| `eslint.config.js` | ESLint flat config |
| `stylelint.config.js` | Stylelint |
| `vite.config.js` | Vite library build (IIFE core + copied loader/CSS) |
| `.husky/pre-commit` / `pre-push` | Git hooks |
| `package.json` | Scripts, engines, lint-staged |
| `.gitattributes` | LF line endings |
| `.github/workflows/ci.yml` | CI |
| `.github/workflows/deploy.yml` | GitHub Release on `v*` tags |
| `.github/release.yml` | Auto-generated release note categories |
