import { fetchAllProxies } from "next-common/services/relationships/proxies";
import { useAsync } from "react-use";

export default function useAllServerProxies() {
  const { value, loading, error } = useAsync(fetchAllProxies, []);

  return {
    proxies: error ? [] : value ?? [],
    loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
