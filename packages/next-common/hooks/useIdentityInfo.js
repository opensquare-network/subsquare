import { useMemo } from "react";
import { useChain } from "next-common/context/chain";
import { encodeAddressToChain } from "next-common/services/address";
import {
  fetchIdentity,
  fetchBountyIdentity,
  getCachedIdentity,
  getCachedBountyIdentity,
} from "next-common/services/identity";
import getChainSettings from "next-common/utils/consts/settings";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { isSameAddress } from "next-common/utils/isSameAddress";
import { useIdentityInfoContext } from "next-common/context/people/identityInfoContext";
import useIdentityRequest from "./identity/useIdentityRequest";

function withCurrentName(identity, { own, displayName, cleared }) {
  if (!own) return identity;
  if (cleared) return null;
  if (!identity || identity.info?.status === "NO_ID") {
    return displayName
      ? { info: { display: displayName, status: "NOT_VERIFIED" } }
      : null;
  }
  // The live display name already includes the parent for a child identity.
  return {
    ...identity,
    info: { ...identity.info, display: displayName, displayParent: null },
  };
}

function needsFallback(identity) {
  return !identity || identity.info?.status === "NO_ID";
}

async function loadIdentity(request, signal) {
  const { chain, address, identityChain, encodedAddress } = request;
  const result = await fetchIdentity(identityChain, encodedAddress);
  const identity = withCurrentName(result, request);
  if (signal.aborted || !needsFallback(identity)) return identity;
  return (await fetchBountyIdentity(chain, address)) ?? identity;
}

export function useChainAddressIdentityInfo(chain, address, realAddress = "") {
  const { identity: identityChain } = getChainSettings(chain);
  const context = useIdentityInfoContext();
  const own = !!context && isSameAddress(realAddress, address);
  const pending = own && context.isLoading;
  const displayName = own ? context.displayName || context.info?.display : null;
  const cleared =
    own &&
    !displayName &&
    Object.values(context.info || {}).every((value) => value == null);
  const request = useMemo(() => {
    if (!address || pending) return null;
    return {
      chain,
      address,
      identityChain,
      encodedAddress: encodeAddressToChain(address, identityChain),
      own,
      displayName,
      cleared,
    };
  }, [chain, address, identityChain, pending, own, displayName, cleared]);

  const response = useIdentityRequest(request, loadIdentity);
  const identity = useMemo(() => {
    if (!request) return null;
    if (response) return response.value;
    const cached = withCurrentName(
      getCachedIdentity(request.identityChain, request.encodedAddress),
      request,
    );
    return needsFallback(cached)
      ? getCachedBountyIdentity(request.chain, request.address) ?? cached
      : cached;
  }, [request, response]);
  return {
    identity,
    hasIdentity:
      identity?.info?.status != null && identity.info.status !== "NO_ID",
    isLoading: !!address && !response,
  };
}

export default function useIdentityInfo(address) {
  const chain = useChain();
  const realAddress = useRealAddress();
  return useChainAddressIdentityInfo(chain, address, realAddress);
}
