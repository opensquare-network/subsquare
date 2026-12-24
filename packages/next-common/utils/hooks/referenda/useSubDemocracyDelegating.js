import { useContextApi } from "next-common/context/api";
import { useStorageQuery } from "next-common/hooks/common/useSubStorage";

export default function useSubDemocracyDelegating(address) {
  const api = useContextApi();
  const { result, loading } = useStorageQuery(
    api,
    "democracy",
    "votingOf",
    [address],
    {
      mode: "query",
      skip: !api || !address,
    },
  );
  const voting = result?.toJSON();
  return {
    delegating: voting?.delegating ?? null,
    delegations: (voting?.delegating ?? voting?.direct)?.delegations,
    isLoading: loading,
  };
}
