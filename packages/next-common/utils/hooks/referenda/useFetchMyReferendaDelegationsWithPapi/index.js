import { useContextPapiApi } from "next-common/context/papi";
import getAddressTrackDelegationsWithPapi from "../useFetchProfileReferendaDelegations/addressDelegationsWithPapi";
import { useMyDelegations } from "../useFetchMyReferendaDelegations/query";

export default function useFetchMyReferendaDelegationsWithPapi() {
  return useMyDelegations(
    useContextPapiApi(),
    getAddressTrackDelegationsWithPapi,
  );
}
