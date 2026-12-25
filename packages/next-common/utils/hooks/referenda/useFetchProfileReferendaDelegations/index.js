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

  if (!api) return null;
  if (!address || result?.failed) return [];
  return result?.value ?? null;
}
