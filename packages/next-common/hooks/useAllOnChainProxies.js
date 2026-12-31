import { useCallback } from "react";
import { useContextApi } from "next-common/context/api";
import useAsyncQuery from "./useAsyncQuery";

const EMPTY_PROXIES = [];

function transformProxyEntries(entries) {
  return entries.flatMap(([key, [definitions]]) => {
    const delegator = key.args?.[0]?.toString();
    return (definitions || []).map(({ delegate, proxyType, delay }) => ({
      delegator,
      delegatee: delegate?.toString(),
      proxyType: proxyType?.toString(),
      delay: delay?.toNumber(),
    }));
  });
}

export default function useAllOnChainProxies(enabled = true) {
  const api = useContextApi();
  const canLoad =
    enabled && typeof api?.query?.proxy?.proxies?.entries === "function";
  const load = useCallback(() => api.query.proxy.proxies.entries(), [api]);
  const result = useAsyncQuery(canLoad ? load : null, transformProxyEntries);

  return {
    proxies: result?.value ?? EMPTY_PROXIES,
    loading: canLoad && !result,
    loaded: result?.failed === false,
    failed: result?.failed ?? false,
    error: result?.error ?? null,
  };
}
