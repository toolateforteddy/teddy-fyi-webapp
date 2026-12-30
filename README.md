# teddy-fyi-webapp

A pnpm workspace holding the three React + TypeScript + Vite apps behind
[teddy.fyi](https://teddy.fyi):

- **`apps/personal`** → `teddy.fyi`. A personal site: about, articles, and
  [`/cracked`](https://teddy.fyi/cracked).
- **`apps/grocery`** → `grocery.teddy.fyi`. **Grocery**, a shared,
  install-to-home-screen grocery list that replaces an iOS app. The phone
  experience is the product, not an afterthought.
- **`apps/todo`** → `todo.teddy.fyi`. The Android app's todo list on the web,
  installable as a WebAPK and **invite-only**: the API refuses a login from this
  origin unless the browser holds an invite cookie, which an invite link minted on
  the Android admin screen sets.
- **`packages/shared`** — what both genuinely use: the theme tokens and an error
  boundary. Deliberately thin.

They used to be one bundle. They were split because they have nothing in common
but a colour palette and a very different idea of how often they ship — see
[DEPLOYMENT.md](./DEPLOYMENT.md).

## Quick start

```bash
pnpm install
pnpm dev:personal   # http://localhost:5173
pnpm dev:grocery    # http://localhost:5174
pnpm dev:todo       # http://localhost:5175
```

All three can run at once. The grocery and todo apps proxy `/api` and `/auth` to
`localhost:3000` for a locally running API.

| Command | |
|---|---|
| `pnpm build` | build every app |
| `pnpm lint` | ESLint across the workspace |
| `pnpm test:run` | Vitest, one shot (CI's invocation) |
| `pnpm --filter grocery <script>` | scope any of the above to one app |

pnpm only — see `.agents/AGENTS.md`.

## Layout

```
apps/
  personal/         teddy.fyi — three public pages
    src/routes/     LandingPage, ArticlesPage, CrackedPage, NotFoundPage
  grocery/          grocery.teddy.fyi — the app
    src/
      features/     domain modules: auth, grocery, sync, dashboard
      routes/       the shell at /, plus /login and /link
      lib/          axios instance: auth refresh queue, X-Client-UUID
      config/       env.ts, storageKeys.ts
      hooks/ utils/ types/
    nginx.conf      its own front end
    Dockerfile
    k8s/            its own Service, Deployment and certificate
  todo/             todo.teddy.fyi — the same shape as grocery
    src/features/   auth, invite (the cookie gate), todo (rules, sync, screens), pwa
    icons/          build-icons.py, from the Android app's launcher icon
packages/
  shared/           ErrorBoundary, theme.css
```

Grocery state lives in `localStorage` (`apps/grocery/src/config/storageKeys.ts`)
and syncs against the Rust API in `../teddy-fyi-api-rust`
(`https://api-rust.teddy.fyi`).

## Deploying

**The two apps deploy differently, on purpose.**

- **Grocery ships on merge.** Push to `main` touching `apps/grocery/**` and
  `.github/workflows/deploy-grocery.yml` builds it, pushes a SHA-tagged image and
  rolls out `grocery-dep`. Rollback is `kubectl rollout undo`.
- **Todo ships the same way**, through `.github/workflows/deploy-todo.yml` on a
  push touching `apps/todo/**`, rolling out `todo-dep`.
- **The personal site is deployed by hand**, from the sibling
  [`teddyfyi`](https://github.com/toolateforteddy/teddyfyi) repo:
  `cd ../teddyfyi && . cmd && dn`. It changes a few times a year and shares a
  docroot with hand-written pages over there.

Read **[DEPLOYMENT.md](./DEPLOYMENT.md)** before you need it: what each pipeline
does, what the Ingress in `teddyfyi` owns that this repo must not, how an
installed home-screen app picks up a new build, and the cross-origin coupling
(CORS, cookies, OAuth origins) that the two-origin split introduced.

## Colour

`packages/shared/theme.css` declares the whole palette twice -- once on `:root`
as the dark scheme, once under `:root[data-theme='light']` -- as `--palette-*`
properties, and binds them to Tailwind through `@theme inline` so a utility
resolves its colour at the element rather than once at the root. Nothing else
may name a colour: `bg-black`, `text-neutral-400` and `bg-[#1a1a1a]` all render
the same under both schemes, and one of the two is then wrong. Use the tokens
(`canvas`, `surface-tile`, `line`, `text-muted`, `primary`, `danger`, ...);
`apps/grocery/tests/colorTokens.test.ts` fails on anything else and lists the
vocabulary.

Only the grocery app switches. It stamps `data-theme` on `<html>` from an inline
script in its `index.html` before the first paint, and again from
`src/features/theme` as the preference or the OS setting changes; the setting
itself lives in Settings → Appearance. The personal site doesn't
use this file at all: it has one plain stylesheet, `apps/personal/src/index.css`,
with its own light and dark colours.

## Browser support

Pinned to Safari/iOS 16.4+ in each app's `vite.config.ts`, because Tailwind v4
emits `oklch()`/`color-mix()`/`@property` with no fallbacks. Older browsers get
the static notice in `index.html` instead of an unreadably broken page. The
personal site has no Tailwind, so it has no notice.

## Other docs

- [`DEPLOYMENT.md`](./DEPLOYMENT.md) — how both apps reach production
- [`docs/deployment-options.md`](./docs/deployment-options.md) — what is built and what is still on the table
- [`BOOTSTRAP.md`](./BOOTSTRAP.md) — the prompt this repo was scaffolded from
- [`PRIOR_ART.md`](./PRIOR_ART.md) — what came before
- [`.agents/AGENTS.md`](./.agents/AGENTS.md) — rules for agents working here
