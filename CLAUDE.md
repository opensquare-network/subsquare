# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository overview

Subsquare frontend monorepo (Yarn 4 workspaces, Node 24). One Next.js codebase is built and run once per chain: the same code serves polkadot, kusama, westend, hydration, basilisk, vara, hyperbridge and others, with the chain selected by environment variables. Related repositories: `opensquare-network/subsquare-backend` (API) and `opensquare-network/subsquare-scan` (indexers).

Workspaces:

- `packages/next` — main multi-chain application.
- `packages/collectives-next` — Collectives application.
- `packages/kintsugi-next` — Kintsugi application.
- `packages/next-common` — all shared code: components, contexts, services, Redux store, hooks, utils.
- `packages/deepmerge` — small workspace override.

## Commands

Run from the repo root:

```bash
yarn install
yarn next            # start packages/next (node server.mjs)
yarn collectives     # start packages/collectives-next
yarn kintsugi        # start packages/kintsugi-next
yarn workspace @subsquare/next build   # next build --turbopack
yarn lint            # ESLint across kintsugi-next, next, next-common, collectives-next
yarn test            # vitest in watch mode
yarn vitest run packages/next-common/utils/foo.test.js   # single test run
```

- Yarn 4 is provided by Corepack (`packageManager` field).
- Each app's `server.mjs` loads `.env`, requires `PORT`, and starts Next with Turbopack. `NODE_ENV` decides dev vs production; production requires a prior build.
- `.env` is gitignored. `CHAIN` / `NEXT_PUBLIC_CHAIN` select the chain. `NEXT_PUBLIC_*` values are **inlined at build time**, so every build is chain-specific and changing an endpoint requires rebuilding.
- CI builds all three apps with its own environment values; do not copy those into a local `.env`.

## Architecture

- **Pages Router only** — no App Router or RSC. Each app's `pages/_app.js` renders `next-common/components/pages/appShell`, which wires the Redux provider, `GlobalProvider`, global layout, error boundary and nprogress.
- **Chain differences are configuration.** Chain ids live in `next-common/utils/consts/chains.js`; per-chain settings in `next-common/utils/consts/settings/*`; chain predicates in `next-common/utils/chain.js`, `isEvmChain.js`, `isHydradx.js`, etc. Reuse these helpers instead of writing ad-hoc `process.env.CHAIN === ...` checks.
- **API access** goes through `next-common/services/nextApi.js`. In the browser it calls same-origin `/api/*`, which each app proxies via `pages/api/[...slug].js` to the backend endpoint; during SSR it calls the backend directly. The service returns `{ result }` or `{ error }`.
- **State**: feature contexts live in `next-common/context/*`; Redux slices live in `next-common/store`.
- **Off-chain interactions** have two action layers: `next-common/sima/actions/*` for records with `dataSource === "sima"` (wallet-signed message submissions) and `next-common/noSima/actions/*` for regular logged-in API users. Pick based on the record's `dataSource`.
- **Styling**: Tailwind plus styled-components; shared styles under `next-common/styles`. `next.config.js` transpiles `next-common`, loads SVGs with `@svgr/webpack`, loads `.md` with `raw-loader`, and aliases async storage to `next-common/utils/asyncStorageStub.js`.
- `jsconfig.json` maps `next-common/*` into each app; keep cross-app imports on that alias.

## Testing and linting

- Vitest tests are colocated as `*.test.js` and mostly cover pure utils/services. The Vitest config pins `CHAIN=polkadot` and `NEXT_PUBLIC_CHAIN=polkadot`.
- Vitest/esbuild does not transform JSX inside `.js` files, which is how most components are written. Prefer testing plain modules, or mock JSX-bearing imports. The `cn` helper lives in `next-common/utils/clsx`.
- `yarn lint` runs ESLint over the four main workspaces.
- Husky + lint-staged run prettier/eslint on staged JS/JSX files.

## Conventions

- Put shared behavior in `next-common`; keep app packages thin (pages and app-specific config).
- Adding a chain usually means: chain constant, settings entry, chain predicates, and `.env` values — not changes in the app packages.
- Treat Pages Router and client-side data fetching as the default; do not introduce App Router patterns into this codebase.
