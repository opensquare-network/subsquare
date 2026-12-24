import { useCallback } from "react";
import { useTreasuryPapiPallet } from "next-common/context/treasury";
import { useContextPapi, useContextPapiApi } from "next-common/context/papi";
import useTreasuryCountdownValue from "next-common/hooks/treasury/useTreasuryCountdownValue";
import useSpendPeriodProgress, {
  usePeriodValue,
} from "./useSpendPeriodProgress";

export function useSpendPeriodWithPapi(papi) {
  const pallet = useTreasuryPapiPallet();
  const read = useCallback(
    async () => papi.constants?.[pallet]?.SpendPeriod?.(),
    [papi, pallet],
  );
  return usePeriodValue(papi ? read : null);
}

// The next burn estimate still uses a snapshot alongside its balance reads.
export function useLastSpendPeriodWithPapi(papi) {
  const pallet = useTreasuryPapiPallet();
  const { checkPallet } = useContextPapi();
  const supported = checkPallet(pallet, "LastSpendPeriod");
  const read = useCallback(async () => {
    if (!supported) return null;
    const value = await papi.query[pallet].LastSpendPeriod.getValue();
    return value?.toString();
  }, [papi, pallet, supported]);
  return usePeriodValue(papi ? read : null);
}

export default function useSpendPeriodSummaryWithPapi() {
  const papi = useContextPapiApi();
  const periodBlocks = useSpendPeriodWithPapi(papi);
  const lastSpendHeight = useTreasuryCountdownValue("LastSpendPeriod");
  return useSpendPeriodProgress(periodBlocks, lastSpendHeight);
}
