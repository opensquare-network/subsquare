import { isNil } from "lodash-es";
import { useRouter } from "next/router";
import { useChain, useChainSettings } from "next-common/context/chain";
import { isKusamaChain } from "next-common/utils/chain";

export function useEndpointSelection(indexer) {
  const { relayChainEndpoints, endpoints, assethubMigration } =
    useChainSettings();
  const { pathname } = useRouter();
  const chain = useChain();
  const isKusamaFellowship =
    pathname.includes("/fellowship") && isKusamaChain(chain);
  const beforeMigration =
    !isNil(indexer) &&
    BigInt(indexer.blockTime || 0) < BigInt(assethubMigration?.timestamp || 0);

  const isRelay = isKusamaFellowship || beforeMigration;
  return { endpoints: isRelay ? relayChainEndpoints : endpoints, isRelay };
}

export default function useEndpoints(indexer) {
  return useEndpointSelection(indexer).endpoints;
}
