import { useAssetHubChain } from "next-common/hooks/useAssetHubChain";
import useChainApi, { useRpcEndpoints } from "./useChainApi";
import useScopedPapi from "./useScopedPapi";

export function useAssetHubApi() {
  const target = useAssetHubChain();
  return useChainApi(target);
}

export function useAssetHubPapiConnection() {
  const target = useAssetHubChain();
  const endpoints = useRpcEndpoints(target);
  return useScopedPapi({ target, endpoints });
}

export function useAssetHubPapi() {
  return useAssetHubPapiConnection().api;
}
