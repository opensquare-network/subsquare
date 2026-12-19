import { useMemo } from "react";
import BigNumber from "bignumber.js";
import { useTreasuryPapiPallet } from "next-common/context/treasury";
import useTreasuryQuery from "./useTreasuryQuery";

function readBurn({ papi, pallet }) {
  return papi.constants?.[pallet]?.Burn?.();
}

export function calculateBurnAmount(burn, free) {
  if (burn == null || free == null) {
    return "0";
  }
  const amount = new BigNumber(burn).shiftedBy(-6).multipliedBy(free);
  return amount.isFinite() ? amount.toString() : "0";
}

export default function useTreasuryBurnWithPapi(papi, free) {
  const pallet = useTreasuryPapiPallet();
  const source = useMemo(
    () => (papi ? { papi, pallet } : null),
    [papi, pallet],
  );
  const burn = useTreasuryQuery(source, readBurn);
  if (free === null) return null;
  if (!burn) return undefined;
  return burn.value == null ? null : calculateBurnAmount(burn.value, free);
}
