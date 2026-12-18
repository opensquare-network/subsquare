import { isNil } from "lodash-es";
import { useRouter } from "next/router";
import { useChain, useChainSettings } from "next-common/context/chain";
import { isKusamaChain } from "next-common/utils/chain";

export default function useEndpoints(indexer) {
  const { relayChainEndpoints, endpoints, assethubMigration } =
    useChainSettings();
  const { pathname } = useRouter();
  const chain = useChain();
  const isKusamaFellowship =
    pathname.includes("/fellowship") && isKusamaChain(chain);
  const beforeMigration =
    !isNil(indexer) &&
    BigInt(indexer.blockTime || 0) < BigInt(assethubMigration?.timestamp || 0);

  return isKusamaFellowship || beforeMigration
    ? relayChainEndpoints
    : endpoints;
}
