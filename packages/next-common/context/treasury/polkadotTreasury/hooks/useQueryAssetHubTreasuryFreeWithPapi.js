import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import { useMemo } from "react";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";

async function readFree({ papi, address }) {
  const account = await papi.query.System.Account.getValue(address);
  return account?.data?.free?.toString() ?? 0;
}

export function useQueryAccountFreeWithPapi(papi, address) {
  const source = useMemo(
    () => (papi && address ? { papi, address } : null),
    [papi, address],
  );
  const result = useTreasuryQuery(source, readFree);

  return {
    free: result ? result.value ?? null : 0,
    isLoading: !result,
  };
}

export function useQueryAssetHubTreasuryFreeWithPapi(address) {
  const papi = useAssetHubPapi();
  return useQueryAccountFreeWithPapi(papi, address);
}
