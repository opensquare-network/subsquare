import useSharedChainApi from "./chain/useSharedChainApi";
import { useRelayChainNodes } from "./useRelayChain";

export function useGlobalRelayChainApi() {
  const endpoints = useRelayChainNodes();
  const { api } = useSharedChainApi(endpoints);
  return api ?? null;
}
