import { useEffect, useMemo, useState } from "react";
import BigNumber from "bignumber.js";
import useWallet from "./common/useWallet";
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

export function useWalletAssetsTotal(
  { account, isLoading, catalog },
  { tokensOnly = false } = {},
) {
  const sdk = useHydrationSDK();
  const items = useMemo(
    () =>
      [...account.values()].filter(
        ({ asset }) => !tokensOnly || asset.isToken || asset.isErc20,
      ),
    [account, tokensOnly],
  );
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!items.length || !sdk) return;
    let cancelled = false;
    async function load() {
      const ids = items
        .filter(({ asset }) => hasValidDecimals(asset))
        .map(({ asset }) => asset.id);
      let prices = new Map();
      try {
        await sdk.ctx.pool.syncRegistry(external);
        if (cancelled) return;
        prices = await fetchAssetPrices(sdk, ids);
      } catch (error) {
        console.error("Error fetching Hydration asset prices:", error);
      }
      if (!cancelled) setResult({ items, ...valueAssets(items, prices) });
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [items, sdk]);

  if (catalog.error) {
    return {
      balance: null,
      assets: [],
      isLoading: false,
      error: catalog.error,
      retry: catalog.retry,
    };
  }
  if (result?.items !== items) {
    return {
      balance: "0",
      assets: [],
      isLoading: isLoading || items.length > 0,
    };
  }
  return { balance: result.balance, assets: result.assets, isLoading: false };
}
