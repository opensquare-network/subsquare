import { useMemo } from "react";
import { useChainSettings } from "next-common/context/chain";
import { hasTreasuryApprovals } from "next-common/utils/treasury/approvals";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";

export default function useTreasuryAwards(api, pallet, hasStorage, read) {
  const supported = hasTreasuryApprovals(useChainSettings()) && hasStorage;
  const source = useMemo(
    () => (api && pallet && supported ? { api, pallet } : null),
    [api, pallet, supported],
  );
  const result = useTreasuryQuery(source, read);

  if (!api || !pallet) return undefined;
  // A chain without legacy approvals cannot have any pending awards.
  if (!supported) return 0n;
  return result ? result.value ?? null : undefined;
}
