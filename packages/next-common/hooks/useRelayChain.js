import { useChain } from "next-common/context/chain";
import { getRelayChain } from "next-common/utils/chain";
import getChainSettings from "next-common/utils/consts/settings";
import { useMemo } from "react";

export function useRelayChain() {
  const chain = useChain();
  return getRelayChain(chain);
}

export function useRelayChainNodes() {
  const relayChain = useRelayChain();

  return useMemo(() => {
    const relayChainSettings = getChainSettings(relayChain);
    if (relayChainSettings?.assethubMigration) {
      return relayChainSettings?.relayChainEndpoints;
    }
    return relayChainSettings?.endpoints;
  }, [relayChain]);
}

export function useRelayChainEndpoints() {
  const nodes = useRelayChainNodes();
  return useMemo(() => nodes?.map(({ url }) => url), [nodes]);
}
