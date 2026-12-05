import Chains from "next-common/utils/consts/chains";
import { CHAIN } from "next-common/utils/constants";
import { isPolkadotChain } from "next-common/utils/chain";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { isBeforeAhm } from "next-common/hooks/useCompatibleMigrationHeight";

// The chain that runs the referendum and executes calls directly: the relay
// chain before the asset hub migration, the asset hub afterwards.
export function getLocalChain(finishIndexer, isVoting) {
  const relayChain = isPolkadotChain(CHAIN) ? Chains.polkadot : Chains.kusama;
  if (!isAssetHubMigrated()) {
    return relayChain;
  }
  if (!isVoting && isBeforeAhm(finishIndexer)) {
    return relayChain;
  }
  return isPolkadotChain(CHAIN)
    ? Chains.polkadotAssetHub
    : Chains.kusamaAssetHub;
}
