import { useContextApi } from "next-common/context/api";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useSubStorage from "../common/useSubStorage";
import { useFetchIdentity } from "../identity/useFetchIdentity";

export default function useSubMyIdentityInfo() {
  // PeopleGlobalProvider already supplies the API for the selected People chain.
  const api = useContextApi();
  const address = useRealAddress();
  const live = useSubStorage("identity", "identityOf", [address], {
    api,
    skip: !address,
  });
  const identity = useFetchIdentity(api, address, live);
  const parent = useFetchIdentity(
    api,
    identity.subName ? identity.parent : null,
  );
  const displayName =
    identity.info.display ||
    (identity.subName && parent.info.display
      ? `${parent.info.display}/${identity.subName}`
      : null);
  return {
    ...identity,
    displayName,
    isLoading:
      identity.isLoading || Boolean(identity.subName && parent.isLoading),
  };
}
