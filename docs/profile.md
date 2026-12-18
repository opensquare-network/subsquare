# Profile pages

The profile routes are shared through `packages/next-common`. Paths below are relative to that package unless an app is named.

## Follow a request

1. Each app's `pages/user/[...params].js` loads the profile through `services/serverSide/profile.js`. `withProfileProps` validates the profile ID, resolves usernames, redirects a username with a linked wallet to the address URL, and loads the counts and navigation data. The main app also loads the profile treasury summary.
2. Independent address-profile requests start together: the main app runs counts, user, tracks and treasury summary in one `Promise.all`; Collectives runs counts, user, collective stats, rank history and tracks in one `Promise.all`, and `fetchActiveSectionProps` starts its params, max index, salary, heatmap and evidence requests together. Username profiles still fetch the user first so 404 and linked-address redirects skip the remaining requests.
3. `components/profile/index.js` renders the web2 profile, the Revive EVM profile, or the regular profile. The regular profile wraps its content in `ProfileDepositsProvider`, keyed by the profile address.
4. `useProfileAddress()` derives the chain address from the route. A linked username uses `user.address`; an unsupported address yields `null`.
5. `useProfileTabs()` builds the tab list. `useProfileTabContent()` picks the active tab from the pathname. The Deposits badge count comes from the deposits context.

## Tab loading

`components/profile/tabs/content.js` resolves the active tab from the pathname and renders it through `next/dynamic`. Each tab module is split into its own chunk, so visiting one tab does not download the other tab components; the `Posted` tab is also the fallback for the root profile route and unknown tabs. Hydration asset panels stay client-only. Providers shared by the header, tab badges and tab content stay in `components/profile/index.js` and the header, outside the lazy tab modules.

## Server user data

`ProfileUserInfoProvider` seeds `useFetchUserInfo` with the user returned by SSR when the provider target address matches the route `id`, so the browser does not request `users/:address` again. A different explicit address (the Revive EVM profile resolving to a substrate account) or a missing initial user falls back to the hook fetch. `hooks/profile/useFetchUserInfo.js` tracks a request id per address, ignores late responses after an address change, and keeps `fetch()` for refreshing the user after mute, unmute, bio or banner edits.

## Deposits

Deposit loading is shared between profile and account pages. `hooks/deposits/useDepositSources.js` owns all deposit queries, each run through `hooks/deposits/useDepositQuery.js` and exposing `{ status, data, error, retry }` with status `idle`, `loading`, `success` or `error`. `components/deposits/context/depositSourcesContext.jsx` exposes the result; `components/profile/deposits/context/profileDepositsContext.jsx` wraps it with the profile address and active state.

- A source starts only while the `/user/<id>/deposits` tab is active and the source applies to the chain and address. Other profile tabs read no deposit storage.
- Leaving the Deposits tab keeps loaded results and cancels in-flight requests. An interrupted request is not cached and runs again when the tab is reopened.
- Inputs such as the API instance, address, module flags and the preimage trigger key each request. Late results from an interrupted request are ignored.
- The profile address keys the provider, so navigating to another profile starts from a clean state.
- A source whose module is disabled or whose address is not applicable settles to empty data instead of loading forever.
- A failed source keeps `error` and offers retry. Referenda, fellowship, democracy, treasury, preimage and proxy pass `error` and `onRetry` to `DepositTemplate`, which renders a retry card. An identity failure hides the badge count while the identity section keeps its empty rendering.

`getDepositsCount()` in `hooks/deposits/count.js` sums the loaded sources. It returns `null` until every source has settled successfully, so badges never show a partial or failed total. It stays visible while switching between tabs of the same profile. Before the Deposits tab is ever opened the badge is hidden, because no storage is read for it.

| Source                | Query                                                  | Notes                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Referenda, Fellowship | `hooks/account/deposit/referenda/deposits.js`          | Submission and decision deposits. Keep zero indices.                                                                                                                                                                                 |
| Democracy             | `hooks/account/deposit/useFetchMyDemocracyDeposits.js` | Legacy module only.                                                                                                                                                                                                                  |
| Treasury              | `hooks/account/deposit/useFetchMyTreasuryDeposits/*`   | Proposals, bounties and tips follow their own module settings.                                                                                                                                                                       |
| Preimage              | `hooks/account/deposit/fetch/preimage*`                | Supports legacy and papi. The section lists at most 10 rows, while the total and badge count use the full result.                                                                                                                    |
| Identity              | `hooks/account/deposit/fetch/identity.js`              | Shared with My Account. Resets on address or API changes, ignores callbacks from released subscriptions and releases late unsubscribe handles. Sub identity names come from `superOf.multi`; late lookups are dropped after cleanup. |
| Proxy                 | `api.query.proxy.proxies(address)`                     | Only when the proxy module is enabled.                                                                                                                                                                                               |

Section hooks under `components/deposits/sections/` adapt context data to the shared rendering helpers in `components/myDeposits/` and are used by both profile and My Account pages. `useDepositSections` accepts either a preimage array or an object with `deposits`, `total`, `loading`, `error` and `onRetry`.

## Transfers and identity timeline

Profile data outside deposits is keyed by its request inputs instead of living in global Redux slices.

- `components/profile/transfers/useAccountTransfers.js` fetches Relay and AssetHub native transfers for an `apiDomain`, address and page. Changing the address or page renders a loading state immediately, aborts the old request, and ignores a late response. `ProfileTransfers` keys each tab content and the AssetHub tab providers by address so page state and tab totals restart on a new profile.
- `utils/hooks/useTransfersHistory.js` (AssetHub assets transfers) and `hooks/foreignAssets/useForeignAssetTransfers.js` (foreign assets transfers) key their state by chain/domain, address and page, abort superseded requests, reset results at the start of each request and build new transfer objects when attaching metadata instead of mutating the response. `useQueryTransfersHistory` and `useQueryForeignAssetTransfers` expose the hook state directly and update the shared transfer count only after a successful load; they no longer keep a duplicate copy in the AssetHub tab context.
- `components/profile/identityTimeline/useIdentityTimeline.js` keys the fetch by identity endpoint and address, aborts the previous request, ignores late results and sorts a copy of the timeline so the response array is not mutated. A failed request settles to an empty timeline instead of staying in a loading state. The profile transfer and identity timeline Redux slices and the reset effect in `ProfilePage` are removed.
- The profile content is still remounted for a new address by the address-keyed `ProfileDepositsProvider`; the per-hook keys provide the same guarantee when a component stays mounted across an address change.

## Profile multisigs

`components/profile/multisigs/context/profileMultisigsContext.jsx` owns the profile multisig active counts and the "as a multisig address" summary. It starts a single `GetProfileMultisigs` request only while the `/user/<id>/multisigs` tab is active; the query aliases both active-count roles and `multisigAddress`. Leaving the tab keeps the loaded counts for the profile tab badge and aborts an in-flight request; re-entering reuses the cached result for the same address. The provider sits inside the address-keyed profile tree, and an address change starts a new request and ignores late results.

`fetchProfileMultisigsData()` in `services/multisig/index.js` runs the combined query and `normalizeProfileMultisigSummary()` in `services/multisig/query.js` builds `{ badge, signatories, threshold }`. The old `profileMultisig` Redux slice, the duplicate count dispatch in `useFetchProfileData`, and the `useUserMultisigsActiveCount` hook are removed.

`MultisigsTabs` marks the signatory list tab as lazy so only the active list queries. `components/data/multisig/hooks/useQueryAllMultisigData.js` keys the list by search, query type, offset and limit, calls `fetchAllMultisigs()` with an `AbortController`, and drops late responses after changing address, type or page. An invalid non-empty search still settles to an empty list without a request.

## Posted categories

`components/profile/posted/categorySelection.js` contains the pure helpers that map a URL to a Posted category. `getPostedRoute()` reads the `/posted/<routePath>` route from `router.asPath`, falling back to `router.query.params` and the SSR `route` prop. `resolvePostedCategory()` returns the matching category for an explicit route, the first non-empty category when there is no route, and the first available category for an unknown route or an empty profile. `getPostedPathname()` builds the canonical `/user/<id>/posted/<routePath>` URL.

`components/profile/posted/index.js` derives the selected first and second category from the router on every render instead of keeping synchronized local state. One shallow navigation effect canonicalizes the URL when the current path does not match the selected category (root profile, `/posted`, or an unknown route), and clicking a category performs the same shallow navigation. Browser back/forward updates the selection from the URL automatically. `Web2Profile` uses the same `getPostedRoute()` and `getPostedPathname()` helpers.

`getProfileCategories()` returns cloned categories filtered by chain instead of mutating the shared category definitions. Category count helpers live in `categorySelection.js` and are shared by the selection logic and `Categories` display.

Wallet and Web2 profiles share `components/profile/posted/list.jsx`. It starts the selected list import and the paginated API request together. Switching categories aborts the old request and discards late results. A failed import or request shows the unavailable state. `postListLoaders.js` selects the comments list, a chain-specific loader, a built-in category loader or the generic post list. Collectives supplies its Alliance loaders in `packages/collectives-next/components/profile.jsx`.

## My Account deposits

`components/myDeposits/context/accountDepositsContext.jsx` wraps the same `DepositSourcesProvider` with the connected account from `useRealAddress()` and `active` only on `/account/deposits`. `components/pages/appShell.jsx` mounts the provider once around the current page, so loaded results and counts persist while navigating between account pages; a direct visit to another account page reads no deposit storage. Changing the connected account or API keys the source inputs and ignores late responses.

`MyDeposits` uses the shared section hooks from `components/deposits/sections/` and `useDepositSections`. `MyProxyDeposits` maps the shared proxy resource (`items`) into its list and supports error retry. Preimages use the shared `{ deposits, total, loading, error, onRetry }` object with at most 10 visible rows and the full count. `DepositsTitle` in `AccountSubTabs` reads `useMyDepositsCount()`; the count is hidden until every source settles and then stays visible across account pages for the same account.

The account deposit Redux slices under `store/reducers/myOnChainData/deposits/`, the `useFetchMyDepositsData()` call in `AccountLayout`, the old account deposit loading hooks (`hooks/account/deposit` default hooks, `useSubMyIdentityDeposit`, `useMyIdentityDeposit`) and the `MyProxiesProvider` wrapper on `/account/deposits` are removed. The pure query functions under `hooks/account/deposit/` remain for the shared source loader, and `getIdentityDepositData()` lives in `utils/deposit/identity.js`.

## Remaining work

All planned profile and account data-loading refactor items are complete.

## Review checklist

- Open an address profile: the browser sends no `users/:address` request because it uses the SSR user; header, bio and mute state render from SSR data, and mute/unmute still refreshes the user.
- Open a profile tab directly: the initial page only downloads the active tab component; the profile root renders Posted, and switching tabs loads the target tab chunk without a full reload.
- Open a profile tab other than Multisigs: no `multisigs` / `multisigAddress` GraphQL query is sent. Open Multisigs: one combined `GetProfileMultisigs` query loads counts and summary, one `GetAllMultisigs` query loads the active list, and the signatory list loads only when that inner tab is selected. Switching query type, page or address drops late list responses.
- On Posted, open `/user/<address>`, `/user/<address>/posted`, an explicit category, and an unknown category: the URL canonicalizes to the selected route once, category clicks use shallow navigation, and browser back/forward updates the selected categories and list without a full reload. Check collectives and web2 username profiles too.
- Open a profile on a tab other than Deposits: no deposit storage RPC (`Referenda.ReferendumInfoFor`, `Preimage.StatusFor`, and so on) is sent.
- Open Deposits: sections load, the tab badge equals the sum of section counts, and switching tabs or profiles keeps state isolated.
- Force an RPC failure: the section shows a retry card and the badge stays hidden until the retry succeeds.
- On Transfers, switch pages and profile addresses quickly: an older response must not replace the current page or address, and page state must restart for a new profile. Check Relay, AssetHub, assets and foreign assets tabs.
- On Identity → Timeline, switch addresses with a slow response and verify no previous timeline is shown or written after the switch.
- Cover direct `/user/<address>/deposits` SSR and hydration, more than 10 preimage deposits, identity with sub identities, proxy deposits, and chains with and without fellowship or democracy.
- Open `/account/deposits` with a connected account: sections load, the Deposits title count equals the sum of section counts, and error/retry works per section. Open another account route directly: no deposit storage RPC is sent; after visiting deposits, the count remains visible while switching account tabs. Switch or disconnect the account and verify old results are not shown.
- Run `yarn vitest run`, `yarn lint`, and build the affected apps with their own chain and endpoint settings.
