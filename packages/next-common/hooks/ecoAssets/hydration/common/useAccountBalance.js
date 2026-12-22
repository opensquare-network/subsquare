import { useState, useEffect, useMemo } from "react";
import { NATIVE_ASSET_ID } from "../utils/constants";
import { useHydrationSDK } from "../context/hydrationSDKContext";
import { toBigNumber } from "next-common/hooks/hydrationTreasuryAssets/valuation";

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
    return { asset, balance };
  } catch (error) {
    console.error(
      "Error fetching Hydration balance for asset",
      asset.id,
      error,
    );
    return null;
  }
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

  useEffect(() => {
    const { sdk, address, allAssets } = request;
    if (allAssetsLoading || !sdk || !address || !allAssets) return;
    let cancelled = false;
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

    Promise.all(
      [...assets.values()].map((asset) =>
        readBalance(sdk.client.balanceV2, address, asset),
      ),
    ).then((balances) => {
      if (!cancelled) {
        setResult({ request, balances: balances.filter(Boolean) });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [request, allAssetsLoading]);

  const current = result?.request === request;
  return {
    balances: current ? result.balances : null,
    isLoading: Boolean(
      address && (allAssetsLoading || (allAssets && !current)),
    ),
  };
}

export function useAccountAssetsMap(balances, isLoading) {
  return useMemo(() => {
    const assets = new Map();
    if (!isLoading) {
      for (const item of balances ?? []) {
        if (item.asset?.id && toBigNumber(item.balance?.total).gt(0)) {
          assets.set(item.asset.id, item);
        }
      }
    }
    return assets;
  }, [balances, isLoading]);
}
