import { useMemo } from "react";
import {
  convertIdentity,
  defaultIdentityOfData,
  fetchIdentityOf,
  fetchSuperOf,
} from "./identityFetch";
import useIdentityRequest from "./useIdentityRequest";

async function readIdentity({ api, address }, signal) {
  const identity = await fetchIdentityOf(api, address);
  if (signal.aborted || identity.type === "direct") return identity;
  const link = await fetchSuperOf(api, address);
  return link ? { ...identity, ...link, type: "sub" } : identity;
}

// Profiles read once. People pages only need a confirmation read when the
// subscription has settled without a registration.
export function useFetchIdentity(api, address, live) {
  const { loading, result } = live || {};
  const request = useMemo(() => {
    if (!api || !address || loading || result?.isSome) return null;
    return { api, address };
  }, [api, address, loading, result]);
  const response = useIdentityRequest(request, readIdentity);

  return useMemo(() => {
    if (api && address && !loading && result?.isSome) {
      return { ...convertIdentity(result), type: "direct", isLoading: false };
    }
    return {
      ...(response?.value ?? defaultIdentityOfData),
      isLoading: !response,
    };
  }, [api, address, loading, result, response]);
}
