# Discussion navigation checks

Use Node 24, `yarn install --immutable`, an installed Google Chrome and a completed production build of `@subsquare/next`. Run from the workspace root. The script starts the production app on a temporary loopback port. The app uses its configured backend and chain nodes. Run against the same chain and data on both builds.

```sh
results=$(mktemp -d)
node scripts/perf/browser.mjs --app /path/to/before/packages/next \
  --ordinary 4:382 --sima 1:471 --out "$results/before.json"
node scripts/perf/browser.mjs --app /path/to/after/packages/next \
  --ordinary 4:382 --sima 1:471 --out "$results/after.json" \
  --baseline "$results/before.json"
```

Each pair is `listPage:postUid`. The example uses Polkadot. Pick posts visible on the specified `/discussions?page=…` pages and update the pairs if posts move. Each scenario opens a fresh browser context, scrolls the link into view, allows 1.5 seconds for prefetch, then clicks. A missing link, mismatched post or source, page exception or full navigation fails the run. `headingMs` measures from the DOM click to a rendered detail heading. The script samples completed resources one second later.

The report classifies same-origin Next static JS by request start relative to the click. `detail` contains chunks in the detail manifest absent from the list manifest. `other` includes dynamic imports and unrelated background requests. The initial list manifest is excluded before the click. Check the per-file start and end times for downloads spanning the click. Chrome's Resource Timing `transferSize` includes estimated headers and can be zero for cached responses. `encodedBodySize` is recorded separately. Socket totals cover all page WebSockets, and `metadataRequests` counts outgoing text frames containing `state_getMetadata`.

`--baseline` compares matching Chrome versions, chains and post pairs. It returns status 1 for increases in detail transfer bytes across both phases, all measured post-click transfer bytes or peak socket count. These are diagnostic signals. Repeat runs and check background activity before attributing a change to the route. Navigation times are informational.
