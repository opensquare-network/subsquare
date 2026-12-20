import useSharedChainApi from "./chain/useSharedChainApi";
import { useRelayChainEndpoints } from "./useRelayChain";

export function useGlobalRelayChainApi() {
  const endpoints = useRelayChainEndpoints();
  const { api } = useSharedChainApi(endpoints);
  return api ?? null;
}
