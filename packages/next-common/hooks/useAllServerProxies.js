import { backendApi } from "next-common/services/nextApi";
import { useAsync } from "react-use";

export default function useAllServerProxies() {
  const { value, loading, error } = useAsync(async () => {
    const resp = await backendApi.fetch("proxies");
    if (resp?.error) {
      throw new Error(resp.error.message || "Failed to load proxies");
    }
    return resp?.result || [];
  }, []);

  return {
    proxies: error ? [] : value ?? [],
    loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
