# Discussion and Referenda navigation checks

Use Node 24, `yarn install --immutable` and an installed Google Chrome. Run `yarn workspace @subsquare/next build` in each checkout with the same chain and API configuration. Run the same version of the script from the workspace root against both production builds. It starts each app on a temporary loopback port and uses the configured backend and chain nodes.

```sh
results=$(mktemp -d)
node scripts/perf/browser.mjs --app /path/to/before/packages/next \
  --ordinary 4:382 --sima 1:471 --referenda 1:1982 --out "$results/before.json"
node scripts/perf/browser.mjs --app /path/to/after/packages/next \
  --ordinary 4:382 --sima 1:471 --referenda 1:1982 --out "$results/after.json" \
  --baseline "$results/before.json"
```

The examples use Polkadot. Pick visible links and update both commands if the lists move. For `--ordinary` and `--sima`, use `listPage:postUid` from `/discussions?page=…`. For `--referenda`, use `listPage:referendumIndex` from `/referenda?page=…`. The referendum can have any data source.

Each scenario opens a fresh browser context, scrolls the title link into view, allows 1.5 seconds for prefetch, then clicks. The run requires one main-frame document request in total, a matching production build, a successful detail data request, the expected route and record, and a nonempty detail heading. Missing links, mismatched discussion sources and page exceptions also fail the run.

## Reading the report

- `headingMs` measures from the DOM click to detection of the rendered detail heading. The script samples completed resources one second later.
- `nextData` lists same-origin `/_next/data/<buildId>/<detail-path>.json` requests for this navigation, ignoring query strings. `startMs`, `firstByteMs` and `endMs` are relative to the click. Negative values precede it. `durationMs` runs from request start to response end. Compare `endMs` with `headingMs` to see how much time elapsed after the data arrived. The data request includes server rendering work and network time.
- `beforeClick` and `afterClick` classify same-origin Next static JavaScript by request start. `detail` contains chunks in the detail manifest absent from that scenario's list manifest. `other` includes dynamic imports and unrelated background requests. The script excludes initial list chunks before the click. Check per-file start and end times for downloads spanning the click.
- For both data and scripts, Chrome's Resource Timing `transferSize` includes estimated headers and can be zero for cached responses. `encodedBytes` records `encodedBodySize` separately. Socket totals cover all page WebSockets, and `metadataRequests` counts outgoing text frames containing `state_getMetadata`.

`--baseline` compares matching Chrome versions, chains and all three page and ID pairs. It returns status 1 for increases in detail JavaScript transfer bytes summed across both phases, all measured post-click JavaScript transfer bytes or peak socket count. Repeat runs and check background activity before attributing a change to the route. Navigation and data timings are informational.

For the Referenda tab check, choose a referendum that opens on Call. The Metadata and Timeline panels should first load when selected. Check both `?tab=metadata` and `?tab=timeline` directly as well. To investigate a post-click traffic spike, look for the same files in the baseline's `beforeClick.other` list. A late prefetch can move an entire download across the click boundary.
