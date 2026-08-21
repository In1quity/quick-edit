# AGENTS.md

## Cursor Cloud specific instructions

Quick Edit is a **client-side MediaWiki gadget** (lazy loader + OOUI editor core). There is **no backend, database, or local UI server**. Standard commands live in `package.json` and `DEVELOPMENT.md`.

### Non-obvious caveats

- **There is no app preview without a wiki.** `npm run dev` watches Vite compile into `dist/` (unminified). End-to-end testing means loading the gadget on a MediaWiki wiki (personal JS / gadget).
- **`npm run build` runs `npm run lint` first** via the `prebuild` hook, then Vite production build (`dist/quickEdit.js`, `dist/quickEdit-core.js`, `dist/quickEdit-core.css`).
- **Node >= 22 is required** (`engines`). Formatting is enforced by ESLint `@stylistic` (tabs, LF, single quotes, semicolons) and Stylelint, **not Prettier** — run `npm run lint:fix` before `npm run lint`.
- **`dist/` and `node_modules/` are gitignored**; build artifacts are produced on demand and published on-wiki, not committed.
- **GitLab is primary** (`origin`). GitHub (`github` remote) is a mirror used for CI and `v*` GitHub Releases.
