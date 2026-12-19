import { useCallback } from "react";
import { useTreasuryPallet } from "next-common/context/treasury";
import { useConditionalContextApi } from "next-common/context/migration/conditionalApi";
import useSpendPeriodProgress, {
  usePeriodValue,
} from "./useSpendPeriodProgress";

export function useSpendPeriod(api) {
  const pallet = useTreasuryPallet();
  return api?.consts?.[pallet]?.spendPeriod?.toNumber() ?? null;
}

export function useLastSpendPeriod(api) {
  const pallet = useTreasuryPallet();
  const read = useCallback(async () => {
    const value = await api.query?.[pallet]?.lastSpendPeriod?.();
    return value?.toString();
  }, [api, pallet]);
  return usePeriodValue(api ? read : null);
}

export default function useSpendPeriodSummary() {
  const api = useConditionalContextApi();
  const periodBlocks = useSpendPeriod(api);
  const lastSpendHeight = useLastSpendPeriod(api);
  return useSpendPeriodProgress(periodBlocks, lastSpendHeight);
}
