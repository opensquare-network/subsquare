import { useState, useEffect, useMemo } from "react";
import BigNumber from "bignumber.js";
import { NATIVE_ASSET_ID } from "../utils/constants";
import { useHydrationSDK } from "../context/hydrationSDKContext";

async function readBalance(balanceV2, address, asset) {
  try {
    let balance;
    if (asset.id === NATIVE_ASSET_ID) {
      balance = await balanceV2.getSystemBalance(address);
    } else if (asset.isErc20) {
      balance = await balanceV2.getErc20Balance(address, asset.id);
    } else {
      balance = await balanceV2.getTokenBalance(address, asset.id);
    }
    const total = new BigNumber(balance?.total?.toString() ?? NaN);
    if (!total.isFinite() || total.lt(0)) {
      throw new Error("Invalid Hydration balance");
    }
    return { asset, balance, hasBalance: total.gt(0) };
  } catch (error) {
    console.error(
      "Error fetching Hydration balance for asset",
      asset.id,
      error,
    );
    return { asset, balance: null };
  }
}

function walletAssets(allAssets) {
  // Keep the original tie order and prefer on-chain metadata for overlapping IDs.
  const assets = new Map();
  if (allAssets.native?.id) assets.set(NATIVE_ASSET_ID, allAssets.native);
  for (const asset of allAssets.shareTokens) assets.set(asset.id, asset);
  const erc20 = [];
  for (const [id, asset] of allAssets.all) {
    if (asset.isErc20) erc20.push(asset);
    else assets.set(id, asset);
  }
  for (const asset of erc20) assets.set(asset.id, asset);
  return [...assets.values()].map((asset) => ({ asset }));
}

export default function useAccountBalance(
  address,
  allAssets,
  allAssetsLoading,
) {
  const sdk = useHydrationSDK();
  const [result, setResult] = useState(null);
  const request = useMemo(
    () => ({ sdk, address, allAssets }),
    [sdk, address, allAssets],
  );
  const current = result?.request === request ? result : null;

  useEffect(() => {
    const { sdk, address, allAssets } = request;
    if (allAssetsLoading || !sdk || !address || !allAssets) return;
    if (current && !current.retryAssets) return;
    let cancelled = false;
    const items = current?.balances ?? walletAssets(allAssets);
    Promise.all(
      items.map((item) =>
        current && !current.retryAssets.has(item.asset)
          ? item
          : readBalance(sdk.client.balanceV2, address, item.asset),
      ),
    ).then((balances) => {
      if (!cancelled) {
        const failedAssets = balances
          .filter(({ balance }) => !balance)
          .map(({ asset }) => asset);
        setResult({ request, balances, failedAssets, retried: !!current });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [request, allAssetsLoading, current]);

  function retry(assets = current?.failedAssets) {
    if (!assets?.length) return;
    setResult((previous) =>
      previous === current
        ? { ...current, retryAssets: new Set(assets) }
        : previous,
    );
  }
  return {
    request,
    balances: current?.balances,
    retried: current?.retried || !!current?.retryAssets,
    failedAssets: current?.retryAssets ? [] : current?.failedAssets,
    retry,
    isLoading: Boolean(
      address &&
        (allAssetsLoading || (allAssets && !current) || current?.retryAssets),
    ),
  };
}

export function useAccountAssetsMap(balances) {
  return useMemo(() => {
    const assets = new Map();
    for (const item of balances ?? []) {
      if (item.asset?.id && item.hasBalance) {
        assets.set(item.asset.id, item);
      }
    }
    return assets;
  }, [balances]);
}
