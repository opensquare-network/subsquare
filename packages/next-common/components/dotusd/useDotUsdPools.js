import { useEffect, useState } from "react";
import { useChainSettings } from "next-common/context/chain";
import { useAssetHubPapiConnection } from "next-common/hooks/chain/useAssetHubApi";
import { fetchDotUsdPools } from "./poolUtils";

export default function useDotUsdPools() {
  const { api, client } = useAssetHubPapiConnection();
  const { symbol: dotSymbol, decimals: dotDecimals } = useChainSettings();
  const [result, setResult] = useState(null);

  useEffect(() => {
    setResult(null);
    if (!api) return;

    const controller = new AbortController();
    const { signal } = controller;
    fetchDotUsdPools(api, { dotSymbol, dotDecimals, client, signal })
      .then((pools) => {
        if (!signal.aborted) setResult({ api, client, pools });
      })
      .catch((error) => {
        if (signal.aborted) return;
        console.error("Failed to fetch the dotUSD pools", error);
        setResult({ api, client, pools: [] });
      });

    return () => controller.abort();
  }, [api, client, dotSymbol, dotDecimals]);

  return result && result.api === api && result.client === client
    ? { pools: result.pools, isLoading: false }
    : { pools: [], isLoading: true };
}
