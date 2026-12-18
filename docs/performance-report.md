# Production build and homepage checks

Run from the workspace root with Node 24. Build `@subsquare/next` in each checkout using the same chain, dependencies and production settings. Keep the builds separate from a running development server. Each app directory needs its own installed dependencies, `.env` and completed `.next` build. The default directory is `packages/next`.

```sh
results=$(mktemp -d)
node scripts/perf/report.mjs --app /path/to/before/packages/next \
  --record "$results/home.json" --out "$results/before.json"
node scripts/perf/report.mjs --app /path/to/after/packages/next \
  --replay "$results/home.json" --baseline "$results/before.json" \
  --out "$results/after.json"
```

Recording renders `/` once on a temporary loopback server. It sends anonymous GET requests to the configured backend and saves the JSON bodies and statuses locally. Keep fixtures outside the repository. Both commands measure a replay with a 40 ms delay per response. Missing responses, unexpected origins and backend errors fail the run. An anonymous 401 from `user/profile` is expected. If a change introduces new paths, record a fixture covering those paths before comparing both builds. Output files must be new.

The report includes the build ID, chain, fixture digest, raw UTF-8 size of the `__NEXT_DATA__` script, request paths with relative start and end times, and peak concurrent backend requests. Timings reflect scheduling under simulated delay. Compare the request timeline to spot serial dependencies.

`initial` uses Next's route bundle diagnostics. `added` counts JS in the destination build manifest absent from `from`, using the corresponding list route for detail pages and `_app` for other pages. Each unique JS file is compressed separately at gzip level 6. Browser caches, prefetches and later dynamic imports affect actual transfers.

`--baseline` is an optional strict comparison. It requires matching versions, chains and fixture digests. Any increase in request count, page data bytes or measured JS gzip bytes, or a decrease in peak concurrency, prints the changes and exits with status 1. The new report remains available for review. Inspect the underlying changes before treating small bundle differences as actionable.
