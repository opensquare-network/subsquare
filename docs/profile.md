# Profile pages

The profile routes are shared through `packages/next-common`. Paths below are relative to that package unless an app is named.

## Follow a request

1. Each app's `pages/user/[...params].js` loads the profile through `services/serverSide/profile.js`. `withProfileProps` validates the profile ID, resolves usernames, redirects a username with a linked wallet to the address URL, and loads the counts and navigation data. The main app also loads the profile treasury summary.
2. `components/profile/index.js` renders the web2 profile, the Revive EVM profile, or the regular profile. The regular profile wraps its content in `ProfileDepositsProvider`, keyed by the profile address.
3. `useProfileAddress()` derives the chain address from the route. A linked username uses `user.address`; an unsupported address yields `null`.
4. `useProfileTabs()` builds the tab list. `useProfileTabContent()` picks the active tab from the pathname. The Deposits badge count comes from the deposits context.

## Deposits

`components/profile/deposits/context/profileDepositsContext.jsx` owns all profile deposit queries. Each source is queried through `useProfileDepositQuery` and exposes `{ status, data, error, retry }` with status `idle`, `loading`, `success` or `error`.

- A source starts only while the `/user/<id>/deposits` tab is active and the source applies to the chain and address. Other profile tabs read no deposit storage.
- Leaving the Deposits tab keeps loaded results and cancels in-flight requests. An interrupted request is not cached and runs again when the tab is reopened.
- Inputs such as the API instance, address, module flags and the preimage trigger key each request. Late results from an interrupted request are ignored.
- The profile address keys the provider, so navigating to another profile starts from a clean state.
- A source whose module is disabled or whose address is not applicable settles to empty data instead of loading forever.
- A failed source keeps `error` and offers retry. Referenda, fellowship, democracy, treasury, preimage and proxy pass `error` and `onRetry` to `DepositTemplate`, which renders a retry card. An identity failure hides the badge count while the identity section keeps its empty rendering.

`getProfileDepositsCount()` in `context/count.js` sums the loaded sources. It returns `null` until every source has settled successfully, so the tab badge never shows a partial or failed total. It stays visible while switching between tabs of the same profile. Before the Deposits tab is ever opened the badge is hidden, because no storage is read for it.

| Source                | Query                                                  | Notes                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Referenda, Fellowship | `hooks/account/deposit/referenda/deposits.js`          | Submission and decision deposits. Keep zero indices.                                                                                                                                                                                 |
| Democracy             | `hooks/account/deposit/useFetchMyDemocracyDeposits.js` | Legacy module only.                                                                                                                                                                                                                  |
| Treasury              | `hooks/account/deposit/useFetchMyTreasuryDeposits/*`   | Proposals, bounties and tips follow their own module settings.                                                                                                                                                                       |
| Preimage              | `hooks/account/deposit/fetch/preimage*`                | Supports legacy and papi. The section lists at most 10 rows, while the total and badge count use the full result.                                                                                                                    |
| Identity              | `hooks/account/deposit/fetch/identity.js`              | Shared with My Account. Resets on address or API changes, ignores callbacks from released subscriptions and releases late unsubscribe handles. Sub identity names come from `superOf.multi`; late lookups are dropped after cleanup. |
| Proxy                 | `api.query.proxy.proxies(address)`                     | Only when the proxy module is enabled.                                                                                                                                                                                               |

Section hooks under `components/profile/deposits/` adapt context data to the shared rendering helpers in `components/myDeposits/`. `useDepositSections` accepts either a preimage array (My Deposits) or an object with `deposits`, `total`, `loading`, `error` and `onRetry` (profile).

## Remaining work

| Area                   | Target                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| Profile data isolation | Transfers and identity timeline still accept late responses after switching addresses.     |
| Profile SSR            | Parallelize independent profile loader requests and reuse server user data in the browser. |
| Multisigs              | Merge duplicate count GraphQL queries and prune redundant Redux state.                     |
| Posted                 | Unify web2/web3 category and route logic and simplify the synchronized effects.            |
| My Account             | Reuse the profile deposit loading behavior on the account page.                            |

## Review checklist

- Open a profile on a tab other than Deposits: no deposit storage RPC (`Referenda.ReferendumInfoFor`, `Preimage.StatusFor`, and so on) is sent.
- Open Deposits: sections load, the tab badge equals the sum of section counts, and switching tabs or profiles keeps state isolated.
- Force an RPC failure: the section shows a retry card and the badge stays hidden until the retry succeeds.
- Cover direct `/user/<address>/deposits` SSR and hydration, more than 10 preimage deposits, identity with sub identities, proxy deposits, and chains with and without fellowship or democracy.
- Run `yarn vitest run`, `yarn lint`, and build the affected apps with their own chain and endpoint settings.
