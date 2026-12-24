# Coretime release checks

Run from the repository root with the **expected** Next.js build ID from the release artifact. Choose `polkadot` or `kusama`. By default the command checks `https://<chain>.subsquare.io`. Use `--origin` to check a local production server or an internal endpoint.

```sh
chain=polkadot
build=$(cat packages/next/.next/BUILD_ID)
yarn coretime:smoke --chain "$chain" --build "$build" --origin http://localhost:3000
yarn coretime:smoke --chain "$chain" --build "$build" --browser
```

The HTTP check rejects redirects, non-200 responses, missing or invalid Next data, unexpected pages, chain or build mismatches, and a missing or incorrect sale on `/coretime/sales/30`. Sale 30 is a known record on both chains. Each failed check prints the route and sets a nonzero exit status. The command continues through the remaining routes.

`--browser` also runs 22 checks in locally installed Google Chrome via `playwright-core`. Each page uses a fresh signed-out context at 1440 or 390 pixels wide. All seven routes run in Asia/Shanghai. The overview and detail also run in UTC and America/New_York. With a sale present, these pages must switch between Timeline and History and show a browser-local Sale Start time. When the current sale is explicitly `null`, the overview and sales list must show “No active sale”. The list must always show History. Uncaught page errors and hydration errors fail the check even if React recovers. Run against a production build with its API and RPC dependencies available.

## Sample live storage traffic

Run `node scripts/coretime/measure.mjs polkadot` or substitute `kusama` with Node 24. This optional read-only check uses the public Parity Coretime endpoint. It subscribes to Broker Regions, PotentialRenewals and AutoRenewals at best until each stream has seen five distinct block hashes. It exits with an error and partial results after two minutes. Offline tests never start the probe.

`requests` counts outgoing `chainHead_v1_storage` calls, including startup. `queries` counts individual operations inside those calls. Look for `closestDescendantMerkleValue` checks and `descendantsValues` scans of both maps. A changed root can cause a fresh scan. AutoRenewals uses a single `value` query. `items` counts returned storage items and `jsonBytes` sums the serialized storage item notifications before compression. Metadata calls, WebSocket overhead and node CPU are outside this measurement. Compare runs over similar activity levels, as reorgs and runtime changes can affect the counts.

## Deployment health paths

Before invoking a deployment script that accepts `DEPLOY_HEALTH_PATHS`, append these routes to the existing checks in the same shell. Set `CHAIN` to the deployment target. Run this once per deployment in a fresh shell or subshell.

```sh
extra=$(node scripts/coretime/smoke.mjs --chain "${CHAIN:?}" --paths) || exit 1
if [ -n "$extra" ]; then
  export DEPLOY_HEALTH_PATHS="${DEPLOY_HEALTH_PATHS:-/ /referenda /treasury/tips} $extra"
fi
```

`--paths` prints `/coretime /coretime/sales/30 /coretime/sales /coretime/cores /coretime/pool /coretime/regions /people` for Polkadot and Kusama. Other chains produce an empty list and keep their existing checks. This only configures path probes. Run the build ID and browser checks separately against the public site after release.

Run `yarn test run scripts/coretime` for the offline regression tests.
