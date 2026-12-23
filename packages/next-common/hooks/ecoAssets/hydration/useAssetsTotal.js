import { useEffect, useMemo, useState } from "react";
import BigNumber from "bignumber.js";
import useWallet, { getWalletError } from "./common/useWallet";
import { useHydrationSDK } from "./context/hydrationSDKContext";
import { external } from "./utils/assetUtils";
import { USDT_ASSET_ID } from "./utils/constants";
import {
  hasValidDecimals,
  toHumanAmount,
} from "next-common/hooks/hydrationTreasuryAssets/valuation";
import { getProfilePrice, priceStatus } from "./profilePrices";

export { queryAssetPrice } from "./queryAssetPrice";

function valueAssets(items, prices) {
  let total = new BigNumber(0);
  const assets = items.map(({ asset, balance }) => {
    const price = getProfilePrice(prices, asset.id);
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
      unpriced: !price && prices.has(asset.id),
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

function useWalletPrices(request, tokensOnly, items, loadPrices) {
  const sdk = useHydrationSDK();
  const [result, setResult] = useState(null);
  const batch =
    result?.request === request && result?.tokensOnly === tokensOnly
      ? result
      : null;

  // A retry can supply more balances while earlier quotes are still pending.
  // Finish that batch first and only request prices for the new rows.
  useEffect(() => {
    if (
      !items.length ||
      batch?.pending ||
      batch?.failure ||
      batch?.items === items
    )
      return;
    const existing = new Set(batch?.items);
    const pending = items
      .filter((item) => !existing.has(item) && hasValidDecimals(item.asset))
      .map(({ asset }) => asset.id)
      .filter((id) => id !== USDT_ASSET_ID);
    const prices = batch?.prices ?? new Map([[USDT_ASSET_ID, BigNumber(1)]]);
    setResult({
      request,
      tokensOnly,
      items,
      previousItems: batch?.items,
      pending,
      prices,
      retried: batch?.retried,
    });
  }, [batch, items, request, tokensOnly]);

  useEffect(() => {
    if (!sdk || !batch?.pending) return;
    let cancelled = false;
    async function load() {
      const prices = new Map(batch.prices);
      try {
        if (batch.pending.length) {
          if (!batch.quoteRetry) await sdk.ctx.pool.syncRegistry(external);
          if (cancelled) return;
          const quotes = await loadPrices(batch.pending, batch.quoteRetry);
          for (const [id, price] of quotes) prices.set(id, price);
        }
      } catch (error) {
        if (cancelled) return;
        console.error("Error syncing Hydration asset registry:", error);
        // Rebuild the pending IDs from the last completed batch. More balances
        // may have arrived while synchronization was unavailable.
        const failure = {
          error: "Unable to sync the Hydration asset registry.",
          retry: () =>
            setResult((current) =>
              current?.failure === failure
                ? {
                    ...batch,
                    items: batch.previousItems,
                    pending: null,
                    retried: true,
                  }
                : current,
            ),
        };
        setResult({ ...batch, pending: null, failure });
        return;
      }
      if (!cancelled) setResult({ ...batch, prices, pending: null });
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [batch, sdk, loadPrices]);
  function retry(pending) {
    setResult((current) =>
      current === batch ? { ...batch, pending, quoteRetry: true } : current,
    );
  }
  return { batch, retry };
}

export function useWalletAssetsTotal(wallet, { tokensOnly = false } = {}) {
  const { account, isLoading, request, loadPrices } = wallet;
  const items = useMemo(
    () =>
      [...account.values()].filter(
        ({ asset }) => !tokensOnly || isToken(asset),
      ),
    [account, tokensOnly],
  );
  const { batch, retry } = useWalletPrices(
    request,
    tokensOnly,
    items,
    loadPrices,
  );
  const failure = getWalletError(
    wallet,
    (asset) => !tokensOnly || isToken(asset),
  );
  const { assets, balance } = useMemo(
    () => valueAssets(items, batch?.prices ?? new Map()),
    [items, batch?.prices],
  );
  if (failure || batch?.failure) {
    return {
      balance: null,
      assets,
      isLoading: false,
      ...(failure ?? batch.failure),
    };
  }
  const loading =
    isLoading ||
    (items.length > 0 && (batch?.items !== items || !!batch.pending));
  const retried = wallet.retried || batch?.quoteRetry;
  if (!loading && batch) {
    const status = priceStatus(
      items.map(({ asset }) => asset),
      batch.prices,
      retry,
    );
    if (status.unpriced)
      return {
        assets,
        isLoading: false,
        balance: null,
        subtotal: balance,
        ...status,
      };
  }
  return {
    balance: loading ? null : balance,
    // Wait for the first ranking, but keep existing rows during a balance retry.
    assets: loading && !retried && !batch?.retried ? [] : assets,
    isLoading: loading,
  };
}
