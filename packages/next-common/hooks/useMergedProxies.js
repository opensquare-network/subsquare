import useAllOnChainProxies from "./useAllOnChainProxies";
import useAllServerProxies from "./useAllServerProxies";

const empty = [];

export function selectProxySource(server, chain) {
  // A successful empty snapshot supersedes older server relationships.
  if (chain.loaded) return chain;
  if (!server.loading && !server.failed) return server;

  const loading = server.loading || chain.loading;
  return { proxies: empty, loading, failed: !loading };
}

export default function useMergedProxies() {
  const server = useAllServerProxies();
  const chain = useAllOnChainProxies();
  return selectProxySource(server, chain);
}
