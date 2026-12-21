import { useContextApi } from "next-common/context/api";
import useCall from "next-common/utils/hooks/useCall";
import { useMemo } from "react";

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

export default function useAllOnChainProxies() {
  const api = useContextApi();
  const { value: proxies, loading } = useCall(
    api?.query.proxy?.proxies.entries,
    [],
  );

  const flattenProxies = useMemo(
    () => transformProxyEntries(proxies || []),
    [proxies],
  );

  return { proxies: flattenProxies, loading };
}
