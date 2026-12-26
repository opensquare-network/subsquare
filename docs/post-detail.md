# Post detail pages

The main and Collectives Pages Router applications share the detail infrastructure in `packages/next-common`. Paths below are relative to that package unless an app is named.

## Follow a request

1. The route picks a business configuration and a server loader. `lib/index.js` validates route parameters before querying the backend. Match the backend lookup rules in `utils/routeParams.js`. A valid route can still point to an unindexed record.
2. `services/serverSide/postDetail.js` starts the detail and schedules `fetchRouteProps` for independent reads. Pass its `read` function to nested loaders so missing posts can cancel pending work. Comments use the post's `_id`. Use `fetchPostProps` for reads that need fields from the post, such as a parent bounty ID or evidence CID.
3. `withCommonProps` stores the loader result under `pageProperties.props`. `components/pages/appShell.jsx` restores the component props during rendering, with common fields and route parameters taking precedence. `usePageProps()` reads the original loader snapshot. Keep private request data out of both the snapshot and common props.
4. A business provider in `context/post` supplies a resource to `PostProvider`. A stable post key isolates state across routes. `usePost()` reads the current detail after refreshes and edits. Use the page snapshot for initial comments and auxiliary data such as tracks. A post refresh does not automatically refresh a related record from that snapshot.
5. A business hook chooses the current URL and a stop condition. `hooks/useSubscribePost.js` skips overlapping requests and aborts pending requests on cleanup. `context/post/update.js` ignores late results and dispatches a replacement post. A terminal state can still allow manual reloads after an edit.

## Loading and failure states

`services/detail/response.js` classifies the primary API response on the server and during browser polling. A post needs a nonempty string `_id`. Keep raw API errors out of page props.

| Result                            | Page behavior                                                                                                                                                                                                                |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Valid post                        | Render the post. Use `EmptyList` if comments fail and keep the page-specific defaults for optional data.                                                                                                                     |
| Backend 404 or empty result       | Keep `detail: null`. Show the missing page for off-chain records and routes without a usable storage key. For a chain lookup, show the checking state first.                                                                 |
| Other API error or malformed post | Set `detailUnavailable: true`. `DetailLayout` offers a retry and skips chain checks. HTML returns 503. Next data requests retain HTTP 200 so the client router can render the error. Both responses use `private, no-store`. |
| Chain lookup returns no record    | Show the missing page. A rejected or timed-out lookup offers a retry instead.                                                                                                                                                |
| Chain lookup finds a record       | `components/checkUnFinalizedBase.jsx` checks the backend immediately and again six seconds after each missing response. It replaces the current URL when indexing completes.                                                 |

OpenGov, Fellowship and Ambassador redirect on `Submitted` before the block is finalized. Their pending pages read `ReferendumInfoFor` at the best block because PAPI defaults to the latest finalized block. If the node is behind, the page retries an empty read twice at six-second intervals before showing 404. A best-block record establishes inclusion only. The page waits for the backend to index the finalized record before refreshing.

The browser gives each node lookup and each backend check 15 seconds. Changing the route or API instance cancels outstanding polling and ignores late results. A failed poll stops the loop and offers a retry.

`services/serverSide/routeProps.js` starts route reads immediately for Next data requests. HTML gives the detail a 20 ms head start, so fast misses skip those reads and fast successes start them as soon as the post arrives. `services/serverSide/tracks.js` starts the overview and enabled track summaries together. Ambassador navigation also loads on missing pages. See [detail SSR checks](performance-report.md#detail-ssr-checks) for request counts and timing checks.

## Where changes belong

| Concern                                                                 | Implementation                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route IDs, API path, pallet and terminal events                         | Business config and pure helpers under `utils/`. Keep index zero valid. Distinguish route IDs, storage keys and comment IDs.                                                                                                                       |
| Title, share text, breadcrumbs, state tag arguments and comment options | Business `postResource.js`. Supply `apiPath` for post actions and refreshes. Embedded views that only read post state can omit the resource and get default discussion options.                                                                    |
| Data normalization                                                      | The resource's `normalizePost` capability applies to initial and refreshed posts. Reuse the same pure normalizer in the loader when SSR consumers need normalized fields. Avoid editing the shared post or timeline in place.                      |
| Page structure                                                          | Use `DetailLayout`, `DetailContentBase` and `ContentWithComment` with the appropriate action providers. `DetailContentBase` handles editing. `PostDetailTabs` accepts optional metadata, leading tabs, timeline rows and an optional trailing tab. |
| Chain state                                                             | Scope subscriptions to API, pallet and index. Release a late unsubscribe handle even after cleanup. Discard stale callbacks and cancel timers. Keep the chain-specific vote representation in its own provider or hook.                            |

## Referendum call tab

The OpenGov, Fellowship and Ambassador referendum detail tabs share `components/pages/components/tabs/referendumCallTab.jsx`. The Call tab is lazy in `Tabs`, so its provider tree mounts only when the Call tab is selected. The PAPI path is split into `papiReferendumCallTab.jsx` and loaded through `dynamicClientOnly`, keeping `PapiCallTreeProvider`, `context/migration/conditionalPapi.jsx` and `utils/callDecoder` out of the route's initial chunks. The legacy path uses the conditional API provider directly.

Both historical providers use `context/migration/useEndpoints.js` to select the proposal's network. On the Polkadot site, NodeSwitch controls Asset Hub. Proposals from before the migration timestamp still use Relay. At the migration timestamp and later they use Asset Hub. Kusama Fellowship keeps its Relay exception. The proposal block can precede the referendum's creation block. Use its hash and timestamp together.

The conditional PAPI provider wraps the selected client for the requested hash. Changing blocks on the same network keeps the client. Missing historical hashes leave the PAPI view unavailable. Never retry a failed Relay block on the live Hub.

### Choosing a runtime for preimages

`utils/preimage/decodeCall.mjs` tries metadata sources in order and stops at the first complete SCALE decode. A plain text payload stops the search. Keep the original bytes available for length validation and the list's text display.

- The list and account deposits use the current client first. On migrated chains a failed decode can load relay metadata on demand. The list shares one attempt across its rows, and successful metadata reads are shared across views. A single storage read pinned to a block uses only that block's metadata.
- The referendum Call tab uses the proposal block on the chain selected by `context/migration/useEndpoints.js`. A hub block whose metadata rejects the bytes can use the relay decoder. If historical metadata is unavailable, the latest metadata for the same chain can provide a preview. The Tree tab labels fallback results as unverified. Never send a hub block hash to the relay node.
- `hooks/preimages/papi/metadata.js` shares pending reads for the same client and block and retains one successful historical result per client. It leaves the latest-runtime cache untouched. Switching clients or blocks must discard late results.

Run `yarn vitest run packages/next-common/hooks/preimages packages/next-common/components/preImages/preImagesFromServer packages/next-common/components/pages/components/tabs/papiReferendumCallTab.test.jsx packages/next-common/utils/preimage` for offline regression coverage. The public samples in `hooks/preimages/fixtures/polkadot.js` include `treasury.spend`, `treasury.spendLocal` and `utility.forceBatch` with 200 nested calls.

The preimage, scheduler and liquidity-pool consumers also import `utils/callDecoder` and `@polkadot-api/metadata-builders` dynamically, so those modules stay out of the shared app chunks and load only when the relevant view or action runs.

## Chain subscriptions

`hooks/chain/useChainApi.js` takes a concrete network. `Chains.polkadot` requests Relay and `Chains.polkadotAssetHub` requests Asset Hub. `ApiProvider` publishes the network that NodeSwitch controls, even while its API is unavailable. Requests for that network wait for the selected session and follow node changes. Auxiliary requests use their own candidates and ignore saved node preferences from other pages.

`services/chain/connectionPool.js` shares initialization and counts consumers separately for Polkadot.js and PAPI. Each pool keys connections by target network and ordered, deduplicated URLs. Polkadot.js tries each candidate with a 20-second deadline. PAPI delegates rotation to its WebSocket provider. After initialization fails, mounted consumers retry after 30 seconds. The last release closes the connection. A submitted transaction retains its auxiliary source API through inclusion or requested finalization, with a five-minute limit for missing status callbacks.

Teleport requests the source and destination networks when its popup opens. The block height popup uses the Coretime scan stream and only needs a People API for the additional live height.

`hooks/chain/useBlockApi.js` reads the requested height or hash from the live connection. It hides an old result as soon as the API or block changes. Height zero is a historical lookup. A missing reference is valid for live relay views, while views requiring a historical block report it as unavailable. Children must leave the parent connection open. `hooks/chain/useBestHeight.js` shares a single new-head subscription per API for Relay and People consumers.

`hooks/common/useSubStorage.js` defaults to the active node and uses the raw storage RPC. `useConditionalSubStorage` defaults to the migration provider and keeps the decorated Polkadot.js query. Pass `api: null` while a specific API is pending. An `api.at(hash)` instance performs one read at that block. Keep a missing map argument in its position or set `skip` until all arguments are ready. Zero is a valid index.

`hooks/common/subscriptionStore.js` shares a snapshot within an API instance, chain, query mode and encoded storage key. The first mounted listener starts the request. The last listener schedules cleanup on the next timer tick so a same-turn remount can reuse it. A late handle is released if its entry has already gone away. SSR uses a loading snapshot and starts no RPC. Derive display values from the current snapshot to avoid carrying old account or membership data across transitions.

When startup fails, the store ignores further callbacks from that attempt. A reader can call `store.retry(snapshot)` with the failed or undecodable snapshot it displayed. All mounted readers of the same key share the new attempt. Repeated clicks and retries from stale snapshots have no effect. Keep retry counters out of the key so the Democracy list and vote popup recover together.

## Business differences

Discussions and Fellowship applications use `services/serverSide/offChainPostDetail.js` and `components/detail/common/offChainDetail.jsx`. Navigation data loads independently of the post and remains available on missing pages. Both pages key their editor and comments to the post. Neither needs block polling.

Discussion routes use the UID for breadcrumbs, the post ID for comments and the poll ID for votes. Only signed-in requests load a personal vote. The Sima view requires both a Sima post source and an enabled chain setting.

Fellowship applications display the applicant address but use the proposer for authorship. Read the application status from `post.status`. Only active applications expose induction and termination. After induction, wait for the backend status refresh before reloading the original post. The applicant's live rank and core membership determine the period indicators. Rank zero is a candidate.

Polkassembly discussions use `services/serverSide/polkassembly.js` to fetch the post and navigation in parallel. The numeric `polkassemblyId` identifies the post, including ID zero. The browser loads external comments and reactions from `polkassembly-comments` and fetches local replies separately. The external detail page is read-only. Other detail pages can merge local and external comments through `hooks/usePostComments.js`. Both flows scope requests to the chain, post type and ID. Only successful comment responses are cached. Keep the cached arrays and comment objects immutable when merging replies or rewriting links.

All Motion detail routes share `services/serverSide/motion.js` and `components/pages/components/motion/detailPage.jsx`. The loader returns `detail`. The resource supplies the title and state arguments, and `getMotionStatus` derives the display status without modifying the post. Use the height and hash together for refreshes because different motions can propose the same call.

| Pages                                        | Behavior to preserve                                                                                                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Motion                                       | Resolve the collective pallet through `utils/motion/detailConfig.js`. Chain storage expects a hash. A server route may instead use an index, a height and hash, or an ObjectId. |
| OpenGov, Fellowship and Ambassador referenda | Respect pallet-specific tracks and comment behavior. Fellowship can load both evidence and referendum comments. The Ambassador loader retains tracks on missing details.        |
| Treasury Proposal, Spend and Tip             | These use the shared loader. Community proposal approval can precede the award. Tips may have historical authors and a composite ID.                                            |
| Bounty and Child Bounty                      | Keep dedicated loaders for child lists, parent lookups and appendants. Multi-asset payment and refund confirmation can lag the visible status.                                  |
| Democracy proposals                          | Public and external routes have different ID formats. Ended public proposals use historical Second data.                                                                        |
| Democracy referenda                          | `democracy/referendums` serves details and `democracy/referenda` serves votes. Voting can finish before execution. Check scanner flags, legacy events and finished info.        |
| Alliance announcements                       | Resolve a height and CID or an ObjectId. Merge `onchainData.timeline` with `onchainData.motion.timeline`. Removal ends polling. A completed linked motion alone does not.       |

## Bounty statistics

`services/serverSide/bounty.js` keeps the child count and projects preview rows to display and link fields. Preserve the creation height and duplicate-index markers when changing the projection. Standard and multi-asset bounties share `utils/treasury/bounty/statistics.js`. Each group keeps its reported fiat total and references a shared list of `[index, blockHeight, payoutFiatValue]` tuples. The same child can have distinct curator and beneficiary payouts. Preserve decimal strings and repeated group entries.

The Statistics tab mounts on first use. A direct `?tab=statistics` request renders it on the server. The popup pages from the end of the group's list and fetches titles for at most ten children at a time. This order follows the statistics response. The old child lookup sorted all results by time, which the statistics response does not include. Relay and Asset Hub block heights use different numbering, so avoid sorting them together. Match returned posts by parent, index and creation height.

## Review checklist

- Test invalid routes, zero IDs, missing and partial data, and comment pagination. Exercise primary and optional API failures separately, including the HTML and Next data responses.
- Reuse the same mounted page to switch between records. Exercise a slow old response and a delayed subscription handle. Check linked data, terminal states and unmount cleanup.
- Verify the server HTML, `__NEXT_DATA__`, hydration, shallow tabs and client navigation. Use a build with page generation for `/_next/data` requests. Compare raw and compressed bytes separately.
- Run `yarn vitest run` and `yarn lint`. Build the affected apps with their own chain and endpoint settings. Each `NEXT_PUBLIC_*` value is fixed at build time.
