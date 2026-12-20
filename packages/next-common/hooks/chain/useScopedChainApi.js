import { useContext } from "react";
import { ApiContext, RpcChainContext } from "next-common/context/api/scope";
import useSharedChainApi from "./useSharedChainApi";

const missingEndpoints = new Error("No RPC endpoints configured");

export default function useScopedChainApi(target, endpoints) {
  const currentChain = useContext(RpcChainContext);
  const api = useContext(ApiContext);
  const isCurrent = target && target === currentChain;
  const shared = useSharedChainApi(isCurrent ? null : endpoints, target);

  // A disconnected page still owns its chain. Only NodeSwitch may fail over.
  if (isCurrent) return { api };
  if (!endpoints?.length) return { error: missingEndpoints };
  return shared;
}
