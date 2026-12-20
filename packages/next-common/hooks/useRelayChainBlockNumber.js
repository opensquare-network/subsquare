import { useRelayChainApi } from "next-common/context/relayChain";
import useBestHeight from "./chain/useBestHeight";

export default function useRelayChainBlockNumber() {
  return useBestHeight(useRelayChainApi());
}
