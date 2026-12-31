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

// Received lists include delayed proxies, unlike the signer selector below.
export async function fetchReceivedProxies(delegatee, signal) {
  const response = await backendApi.fetch("proxies", { delegatee }, { signal });
  const rows = getResult(response, "Failed to load received proxies");
  if (!Array.isArray(rows)) {
    throw new Error("Invalid received proxies response");
  }

  return rows;
}

export async function fetchProxiesByDelegatee(address) {
  const response = await backendApi.fetch("proxies", {
    delegatee: address,
    noDelay: true,
  });
  return getResult(response, "Failed to load proxies") || [];
}
