import useChainApi from "./chain/useChainApi";
import { useRelayChain } from "./useRelayChain";

export function useGlobalRelayChainApi() {
  const relay = useRelayChain();
  return useChainApi(relay);
}
