import { useChain } from "next-common/context/chain";
import { getRelayChain } from "next-common/utils/chain";
import getChainSettings from "next-common/utils/consts/settings";
import { useMemo } from "react";

export function useRelayChain() {
  const chain = useChain();
  return getRelayChain(chain);
}

export function useRelayChainEndpoints() {
  const relayChain = useRelayChain();

  return useMemo(() => {
    const relayChainSettings = getChainSettings(relayChain);
    if (relayChainSettings?.assethubMigration) {
      return relayChainSettings?.relayChainEndpoints;
    }
    return relayChainSettings?.endpoints;
  }, [relayChain]);
}
