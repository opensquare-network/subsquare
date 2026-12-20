import { isNil } from "lodash-es";
import { useRouter } from "next/router";
import { useChain, useChainSettings } from "next-common/context/chain";
import { getRelayChain, isKusamaChain } from "next-common/utils/chain";
import { getNodeChain } from "next-common/utils/consts/rpcChain";

export function useEndpointSelection(indexer) {
  const settings = useChainSettings();
  const { relayChainEndpoints, endpoints, assethubMigration } = settings;
  const { pathname } = useRouter();
  const chain = useChain();
  const isKusamaFellowship =
    pathname.includes("/fellowship") && isKusamaChain(chain);
  const beforeMigration =
    !isNil(indexer) &&
    BigInt(indexer.blockTime || 0) < BigInt(assethubMigration?.timestamp || 0);

  if (isKusamaFellowship || beforeMigration) {
    return {
      target: getRelayChain(chain),
      endpoints: relayChainEndpoints,
      isRelay: true,
    };
  }
  return { target: getNodeChain(chain, settings), endpoints, isRelay: false };
}
