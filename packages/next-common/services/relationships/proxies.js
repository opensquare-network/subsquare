import { backendApi } from "next-common/services/nextApi";
import getResult from "./getResult";

export async function fetchIsPureProxy(address) {
  const response = await backendApi.fetch(`/proxies/pure/${address}`);
  return !!getResult(response, "Failed to load pure proxy");
}

export async function fetchAllProxies() {
  const response = await backendApi.fetch("proxies");
  return getResult(response, "Failed to load proxies") || [];
}

export async function fetchProxiesByDelegatee(address) {
  const response = await backendApi.fetch("proxies", {
    delegatee: address,
    noDelay: true,
  });
  return getResult(response, "Failed to load proxies") || [];
}
