import { isNil } from "lodash-es";
import { useStorageQuery } from "next-common/hooks/common/useSubStorage";
import useRealAddress from "../useRealAddress";
import { useContextApi } from "next-common/context/api";

export function useTrackDelegations(track, address) {
  const api = useContextApi();
  const { result, loading } = useStorageQuery(
    api,
    "convictionVoting",
    "votingFor",
    [address, track],
    {
      mode: "query",
      skip: !api || !address || isNil(track),
    },
  );
  const voting = result?.toJSON();
  return {
    delegations: (voting?.delegating ?? voting?.casting)?.delegations ?? null,
    isLoading: loading,
  };
}

/**
 * @param {number} track track id
 * @returns delegations
 */
export function useMyTrackDelegations(track) {
  const realAddress = useRealAddress();
  return useTrackDelegations(track, realAddress);
}
