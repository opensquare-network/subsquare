import { useContextApi } from "next-common/context/api";
import getAddressTrackDelegations from "../useFetchProfileReferendaDelegations/addressDelegations";
import { useMyDelegations } from "./query";

export default function useFetchMyReferendaDelegations() {
  return useMyDelegations(useContextApi(), getAddressTrackDelegations);
}
