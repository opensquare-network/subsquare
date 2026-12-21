import { useCallback, useEffect, useMemo } from "react";
import { useAssetHubPapiConnection } from "next-common/hooks/chain/useAssetHubApi";
import { useAssetHubChain } from "next-common/hooks/useAssetHubChain";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { useChainSettings } from "next-common/context/chain";
import { fetchLiquidPools } from "./fetchLiquidPools";

const loading = { data: null, loading: true, count: 0 };

export default function useLiquidPools() {
  const { api, client } = useAssetHubPapiConnection();
  const chain = useAssetHubChain();
  const { symbol, decimals } = useChainSettings();
  const load = useCallback(
    (signal) =>
      fetchLiquidPools(
        { api, client, chain, native: { symbol, decimals } },
        signal,
      ),
    [api, client, chain, symbol, decimals],
  );
  const result = useAsyncQuery(api ? load : null);

  useEffect(() => {
    if (result?.failed) {
      console.error("Failed to fetch liquidity pools", result.error);
    }
  }, [result]);

  return useMemo(() => {
    if (!result) return loading;
    if (result.failed) {
      return { data: [], loading: false, count: 0, failed: true };
    }
    const data = result.value;
    return { data, loading: false, count: data.length };
  }, [result]);
}
