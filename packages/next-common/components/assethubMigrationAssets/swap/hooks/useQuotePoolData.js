import { useEffect, useMemo, useReducer, useState } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";

async function fetchPoolData({ source, tokenIn, tokenOut }, signal) {
  const { papi } = source;
  const [raw, lpFee] = await Promise.all([
    papi.apis.AssetConversionApi.get_reserves(
      tokenIn.location,
      tokenOut.location,
      { signal },
    ),
    papi.constants.AssetConversion.LPFee({ signal }),
  ]);
  const reserves = raw ? { reserveIn: raw[0], reserveOut: raw[1] } : null;
  return { reserves, lpFee };
}

export default function useQuotePoolData(tokenIn, tokenOut) {
  const papi = useAssetHubPapi();
  const [reload, refresh] = useReducer((n) => n + 1, 0);
  const [result, setResult] = useState({ refreshVersion: 0 });

  // Only refreshes within one visit to a directed pair can reuse its reserves.
  const inKey = tokenIn?.key;
  const outKey = tokenOut?.key;
  const source = useMemo(
    () => ({ papi, inKey, outKey }),
    [papi, inKey, outKey],
  );
  const request = useMemo(
    () =>
      source.papi && tokenIn && tokenOut
        ? { source, tokenIn, tokenOut, reload }
        : null,
    [source, tokenIn, tokenOut, reload],
  );

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetchPoolData(request, signal).then(
      (poolData) => {
        if (signal.aborted) return;
        // Publish the countdown reset together with the new rate, including on retry.
        setResult((previous) => ({
          request,
          source: request.source,
          poolData,
          refreshVersion: previous.refreshVersion + 1,
        }));
      },
      (reason) => {
        if (signal.aborted) return;
        const error = reason || new Error("Swap quote request failed");
        console.error("Failed to fetch swap pool data", error);
        setResult((previous) => ({ ...previous, request, error }));
      },
    );
    return () => controller.abort();
  }, [request]);

  return {
    poolData: result.source === source ? result.poolData : null,
    loading: Boolean(request && result.request !== request),
    error: result.request === request ? result.error : null,
    refresh,
    refreshVersion: result.refreshVersion,
  };
}
