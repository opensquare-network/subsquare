import { backendApi } from "next-common/services/nextApi";
import { useAsync } from "react-use";

export default function useQueryMyProxied(address) {
  const { value, loading, error } = useAsync(async () => {
    if (!address) {
      return [];
    }

    const resp = await backendApi.fetch("proxies", {
      delegatee: address,
      noDelay: true,
    });
    if (resp?.error) {
      throw new Error(resp.error.message || "Failed to load proxies");
    }
    return resp?.result || [];
  }, [address]);

  return {
    proxies: error ? [] : value ?? [],
    loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
