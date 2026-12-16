import { useSalaryFellowshipPallet } from "next-common/context/collectives/collectives";
import useSubStorage from "next-common/hooks/common/useSubStorage";
import { useMemo } from "react";

export function useFellowshipSalaryStats() {
  const pallet = useSalaryFellowshipPallet();
  const { result: rawOptional } = useSubStorage(pallet, "status");
  return useMemo(
    () => (rawOptional?.isSome ? rawOptional.unwrap().toJSON() : undefined),
    [rawOptional],
  );
}
