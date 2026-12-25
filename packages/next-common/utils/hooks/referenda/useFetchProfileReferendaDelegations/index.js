import { useCallback } from "react";
import { useContextApi } from "next-common/context/api";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import getAddressTrackDelegations from "./addressDelegations";

export default function useFetchProfileReferendaDelegations(address) {
  const api = useContextApi();
  const load = useCallback(
    () => getAddressTrackDelegations(api, address),
    [api, address],
  );
  const result = useAsyncQuery(api && address ? load : null);

  return {
    delegations: api && !address ? [] : result?.value ?? null,
    failed: result?.failed ?? false,
  };
}
