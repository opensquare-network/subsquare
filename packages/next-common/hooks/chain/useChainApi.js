import { useMemo } from "react";
import getChainSettings from "next-common/utils/consts/settings";
import { getRpcEndpoints } from "next-common/utils/consts/rpcChain";
import useScopedChainApi from "./useScopedChainApi";

export function useRpcEndpoints(target) {
  return useMemo(
    () => (target ? getRpcEndpoints(target, getChainSettings(target)) : null),
    [target],
  );
}

// Pass the actual network. For example, "polkadot" explicitly requests Relay.
export default function useChainApi(target) {
  const endpoints = useRpcEndpoints(target);
  const { api } = useScopedChainApi(target, endpoints);
  return api ?? null;
}
