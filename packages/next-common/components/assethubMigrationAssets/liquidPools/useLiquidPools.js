import { useEffect, useMemo, useState } from "react";
import { useAssetHubPapiConnection } from "next-common/hooks/chain/useAssetHubApi";
import { useAssetHubChain } from "next-common/hooks/useAssetHubChain";
import { useChainSettings } from "next-common/context/chain";
import { fetchLiquidPools } from "./fetchLiquidPools";

export default function useLiquidPools() {
  const { api, client } = useAssetHubPapiConnection();
  const chain = useAssetHubChain();
  const { symbol, decimals } = useChainSettings();
  const [result, setResult] = useState(null);

  useEffect(() => {
    setResult(null);
    if (!api) return;

    const controller = new AbortController();
    const { signal } = controller;
    const native = { symbol, decimals };
    fetchLiquidPools({ api, client, chain, native }, signal)
      .then((data) => {
        if (!signal.aborted) setResult({ api, client, data });
      })
      .catch((error) => {
        if (signal.aborted) return;
        console.error("Failed to fetch liquidity pools", error);
        setResult({ api, client, data: [] });
      });

    return () => controller.abort();
  }, [api, client, chain, symbol, decimals]);

  const data =
    result && result.api === api && result.client === client
      ? result.data
      : null;
  return useMemo(
    () => ({ data, loading: !data, count: data?.length ?? 0 }),
    [data],
  );
}
