import { useMemo } from "react";
import { useContextApi } from "next-common/context/api";
import { fetchIdentityOf, fetchSuperOf } from "./identity/identityFetch";
import useIdentityRequest from "./identity/useIdentityRequest";

async function readDisplay({ api, address }, signal) {
  const link = await fetchSuperOf(api, address);
  if (signal.aborted || !link?.subName) return null;
  const { info } = await fetchIdentityOf(api, link.parent);
  return { displayParent: info.display, display: link.subName };
}

export default function useSubIdentityDisplay(address) {
  const api = useContextApi();
  const request = useMemo(
    () => (api && address ? { api, address } : null),
    [api, address],
  );
  const response = useIdentityRequest(request, readDisplay);
  return { ...response?.value, isLoading: !response };
}
