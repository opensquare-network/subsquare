import { useEffect, useMemo, useState } from "react";
import { useAssetHubPapiConnection } from "next-common/hooks/chain/useAssetHubApi";
import { useAssetHubChain } from "next-common/hooks/useAssetHubChain";
import { useChainSettings } from "next-common/context/chain";
import { fetchLiquidPools } from "./fetchLiquidPools";

const loading = { data: null, loading: true, count: 0 };

export default function useLiquidPools() {
  const { api, client } = useAssetHubPapiConnection();
  const chain = useAssetHubChain();
  const { symbol, decimals } = useChainSettings();
  const request = useMemo(
    () => ({ api, client, chain, native: { symbol, decimals } }),
    [api, client, chain, symbol, decimals],
  );
  const [result, setResult] = useState(null);

  useEffect(() => {
    setResult(null);
    if (!request.api) return;

    const controller = new AbortController();
    const { signal } = controller;
    fetchLiquidPools(request, signal)
      .then((data) => {
        if (signal.aborted) return;
        setResult({
          request,
          value: { data, loading: false, count: data.length },
        });
      })
      .catch((error) => {
        if (signal.aborted) return;
        console.error("Failed to fetch liquidity pools", error);
        setResult({
          request,
          value: { data: [], loading: false, count: 0, failed: true },
        });
      });

    return () => controller.abort();
  }, [request]);

  // Effects run after render, so a new request must hide the previous result now.
  return result?.request === request ? result.value : loading;
}
