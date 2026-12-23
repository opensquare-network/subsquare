import { useEffect, useMemo, useState } from "react";
import useAccountPositions from "./common/useAccountPosition";
import useAllAssets from "./common/useAllAssets";
import { useHydrationSDK } from "./context/hydrationSDKContext";
import { fetchOmnipoolTokens, preparePositions } from "./positionValuation";
import { createPriceLoader } from "./profilePrices";
import usePricedValue from "./usePricedValue";

export default function usePositionsTotal(address) {
  return usePositionsWithCatalog(address, useAllAssets());
}

export function usePositionsWithCatalog(
  address,
  { allAssets, loading },
  sharedPrices,
) {
  const sdk = useHydrationSDK();
  const { data, isLoading, error, retry } = useAccountPositions(address);
  const [result, setResult] = useState(null);
  const empty = !data?.liquidityPositions.length && !data?.xykDeposits.length;
  const request = useMemo(() => {
    if (empty || !sdk || loading || !allAssets) return null;
    return {
      sdk,
      data,
      allAssets,
      loadPrices: sharedPrices ?? createPriceLoader(sdk),
    };
  }, [empty, sdk, loading, data, allAssets, sharedPrices]);

  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    async function load() {
      const { sdk, data, allAssets } = request;
      const tokens = data.liquidityPositions.length
        ? await fetchOmnipoolTokens(sdk)
        : new Map();
      if (cancelled) return;
      const plan = preparePositions(data, allAssets, tokens);
      setResult({ request, plan });
    }
    load().catch((error) => {
      if (!cancelled) {
        console.error("Error valuing Hydration positions:", error);
        setResult({ request, error: true });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [request]);

  const current = result?.request === request ? result : null;
  const value = usePricedValue(current?.plan, request?.loadPrices);
  if (error || current?.error) {
    return {
      balance: null,
      isLoading: false,
      error: "Unable to load your Hydration positions.",
      retry,
    };
  }
  if (empty || (!loading && !allAssets)) return { balance: "0", isLoading };
  return value;
}
