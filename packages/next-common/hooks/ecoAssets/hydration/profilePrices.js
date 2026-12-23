import { PRICE_FETCH_CONCURRENCY } from "next-common/hooks/hydrationTreasuryAssets/valuation";
import { NO_ROUTE, PRICE_FAILED, queryProfilePrice } from "./queryAssetPrice";

// One cache per account request. Wallet, transferable shares and positions may
// all need the same price while the first request is still in flight.
export function createPriceLoader(sdk) {
  const tasks = new Map();
  const queue = [];
  let active = 0;

  function schedule(id) {
    return new Promise((resolve) => {
      async function run() {
        active++;
        const price = await queryProfilePrice(sdk, id);
        active--;
        resolve(price);
        queue.shift()?.();
      }
      if (active < PRICE_FETCH_CONCURRENCY) run();
      else queue.push(run);
    });
  }

  return async function load(ids, retry = false) {
    const entries = await Promise.all(
      [...new Set(ids)].map(async (id) => {
        const previous = tasks.get(id);
        if (
          !previous ||
          (retry &&
            (await previous) === PRICE_FAILED &&
            tasks.get(id) === previous)
        ) {
          tasks.set(id, schedule(id));
        }
        return [id, await tasks.get(id)];
      }),
    );
    return new Map(entries);
  };
}

export function getProfilePrice(prices, id) {
  const value = prices.get(id);
  return value === NO_ROUTE || value === PRICE_FAILED ? null : value;
}

export function priceStatus(assets, prices, retry) {
  const failed = [];
  const unpriced = new Set();
  for (const asset of assets) {
    const quote = prices.get(asset.id);
    if (quote === PRICE_FAILED) failed.push(asset.id);
    if (quote === PRICE_FAILED || quote === NO_ROUTE) {
      unpriced.add(asset.symbol || `#${asset.id}`);
    }
  }
  if (!unpriced.size) return {};
  if (!failed.length) return { unpriced: [...unpriced] };
  return {
    unpriced: [...unpriced],
    error: "Unable to load all Hydration prices.",
    retry: () => retry(failed),
  };
}
