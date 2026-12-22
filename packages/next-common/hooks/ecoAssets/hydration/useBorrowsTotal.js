import { useState, useMemo, useEffect, useCallback } from "react";
import BigNumber from "bignumber.js";
import { useHydrationSDK } from "next-common/hooks/ecoAssets/hydration/context/hydrationSDKContext";
import { USD_DECIMALS } from "./utils/constants";

export default function useBorrowsTotal(address) {
  const sdk = useHydrationSDK();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const request = useMemo(
    () => ({ address, sdk, attempt }),
    [address, sdk, attempt],
  );

  useEffect(() => {
    const { address, sdk } = request;
    if (!address || !sdk) return;
    let cancelled = false;
    async function load() {
      const summary = await sdk.api.aave.getSummary(address);
      if (cancelled) return;
      const debt = new BigNumber(summary?.totalDebt?.toString() ?? NaN);
      if (!debt.isFinite() || debt.lt(0)) {
        throw new Error("Invalid Hydration debt");
      }
      setResult({ request, balance: debt.shiftedBy(-USD_DECIMALS).toString() });
    }
    load().catch((error) => {
      if (!cancelled) {
        setResult({
          request,
          balance: null,
          error: error || new Error("Debt unavailable"),
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [request]);

  if (result?.request !== request) return { balance: null, isLoading: true };
  return {
    balance: result.balance,
    isLoading: false,
    error: result.error,
    retry,
  };
}
