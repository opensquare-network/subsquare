import { useContextPapiApi } from "next-common/context/papi";
import usePapiStorageValue from "next-common/hooks/common/usePapiStorageValue";

export default function useSubDemocracyDelegatingWithPapi(address) {
  const api = useContextPapiApi();
  const { result, loading } = usePapiStorageValue({
    api,
    blockHash: api?.blockHash,
    pallet: "Democracy",
    storage: "VotingOf",
    args: [address],
    key: api && address ? `Democracy.VotingOf:${address}` : null,
  });
  return {
    delegating: result?.type === "Delegating" ? result.value : null,
    delegations: result?.value?.delegations,
    isLoading: loading,
  };
}
