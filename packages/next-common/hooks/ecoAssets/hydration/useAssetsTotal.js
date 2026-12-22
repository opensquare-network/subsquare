import { useEffect, useMemo, useState } from "react";
import BigNumber from "bignumber.js";
import useWallet, { getWalletError } from "./common/useWallet";
import { useHydrationSDK } from "./context/hydrationSDKContext";
import { external } from "./utils/assetUtils";
import {
  fetchAssetPrices,
  getPrice,
  hasValidDecimals,
  toHumanAmount,
} from "next-common/hooks/hydrationTreasuryAssets/valuation";

export { queryAssetPrice } from "./queryAssetPrice";

function valueAssets(items, prices) {
  let total = new BigNumber(0);
  const assets = items.map(({ asset, balance }) => {
    const price = getPrice(prices, asset.id);
    const value = (amount) => {
      if (!price) return null;
      const usd = toHumanAmount(amount, asset.decimals).times(price);
      return usd.gt(0) ? usd.toString() : null;
    };
    const fiatValue = value(balance.total);
    if (fiatValue) total = total.plus(fiatValue);
    return {
      assetId: asset.id,
      symbol: asset.symbol,
      name: asset.name,
      decimals: asset.decimals,
      type: asset.type,
      balance: balance.total,
      transferable: balance.transferable,
      fiatValue,
      transferableFiatValue: value(balance.transferable),
    };
  });
  return { balance: total.toString(), assets };
}

// The wallet component of net worth includes other asset types too.
export default function useAssetsTotal(address, options) {
  return useWalletAssetsTotal(useWallet(address), options);
}

function isToken(asset) {
  return asset.isToken || asset.isErc20;
}

export function useWalletAssetsTotal(wallet, { tokensOnly = false } = {}) {
  const sdk = useHydrationSDK();
  const { account, isLoading, request } = wallet;
  const items = useMemo(
    () =>
      [...account.values()].filter(
        ({ asset }) => !tokensOnly || isToken(asset),
      ),
    [account, tokensOnly],
  );
  const [result, setResult] = useState(null);
  const priced =
    result?.request === request && result?.tokensOnly === tokensOnly
      ? result
      : null;

  useEffect(() => {
    if (!items.length || !sdk || priced?.items === items) return;
    let cancelled = false;
    async function load() {
      // A balance retry only adds rows to the current wallet request.
      const existing = new Set(priced?.items);
      const ids = items
        .filter((item) => !existing.has(item) && hasValidDecimals(item.asset))
        .map(({ asset }) => asset.id);
      const prices = new Map(priced?.prices);
      try {
        if (ids.length) {
          await sdk.ctx.pool.syncRegistry(external);
          if (cancelled) return;
          const quotes = await fetchAssetPrices(sdk, ids);
          for (const [id, price] of quotes) prices.set(id, price);
        }
      } catch (error) {
        console.error("Error fetching Hydration asset prices:", error);
      }
      if (!cancelled) setResult({ request, tokensOnly, items, prices });
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [items, sdk, request, tokensOnly, priced]);

  const failure = getWalletError(
    wallet,
    (asset) => !tokensOnly || isToken(asset),
  );
  const { assets, balance } = useMemo(
    () => valueAssets(items, priced?.prices ?? new Map()),
    [items, priced],
  );
  if (failure) return { balance: null, assets, isLoading: false, ...failure };
  const loading = isLoading || (items.length > 0 && priced?.items !== items);
  return {
    balance: loading ? null : balance,
    // Wait for the first ranking, but keep existing rows during a balance retry.
    assets: priced || isLoading ? assets : [],
    isLoading: loading,
  };
}
