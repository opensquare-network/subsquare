import { useContextApi } from "next-common/context/api";
import { isSameAddress } from "next-common/utils/isSameAddress";
import useAsyncQuery from "./useAsyncQuery";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useCallback, useMemo } from "react";

function findProxy(proxyInfo, realAddress) {
  if (!proxyInfo || !realAddress) return null;
  const [proxies] = proxyInfo;
  return (proxies || []).find((proxy) =>
    isSameAddress(proxy.delegate.toString(), realAddress),
  );
}

export default function useOnChainProxyInfo(address) {
  const api = useContextApi();
  const realAddress = useRealAddress();
  const load = useCallback(
    () => api.query.proxy.proxies(address),
    [api, address],
  );
  const enabled = address && api?.query?.proxy?.proxies;
  const proxyInfo = useAsyncQuery(enabled ? load : null)?.value;
  return useMemo(
    () => findProxy(proxyInfo, realAddress),
    [proxyInfo, realAddress],
  );
}
