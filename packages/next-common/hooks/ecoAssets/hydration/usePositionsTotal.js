import { useEffect, useMemo, useState } from "react";
import useAccountPositions from "./common/useAccountPosition";
import useAllAssets from "./common/useAllAssets";
import { useHydrationSDK } from "./context/hydrationSDKContext";
import { fetchOmnipoolTokens, valuePositions } from "./positionValuation";

export default function usePositionsTotal(address) {
  return usePositionsWithCatalog(address, useAllAssets());
}

export function usePositionsWithCatalog(address, { allAssets, loading }) {
  const sdk = useHydrationSDK();
  const { data, isLoading, error, retry } = useAccountPositions(address);
  const [result, setResult] = useState(null);
  const empty = !data?.liquidityPositions.length && !data?.xykDeposits.length;
  const request = useMemo(() => {
    if (empty || !sdk || loading || !allAssets) return null;
    return { sdk, data, allAssets };
  }, [empty, sdk, loading, data, allAssets]);

  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    async function load() {
      const { sdk, data, allAssets } = request;
      const tokens = data.liquidityPositions.length
        ? await fetchOmnipoolTokens(sdk)
        : new Map();
      if (cancelled) return;
      const balance = await valuePositions(sdk, data, allAssets, tokens);
      if (!cancelled) setResult({ request, balance });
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

  if (error || (result?.request === request && result.error)) {
    return {
      balance: null,
      isLoading: false,
      error: "Unable to load your Hydration positions.",
      retry,
    };
  }
  if (empty || (!loading && !allAssets)) return { balance: "0", isLoading };
  if (result?.request !== request) return { balance: "0", isLoading: true };
  return { balance: result.balance, isLoading: false };
}
