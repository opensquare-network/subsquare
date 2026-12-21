import { fetchProxiesByDelegatee } from "next-common/services/relationships/proxies";
import { useAsync } from "react-use";

export default function useQueryMyProxied(address) {
  const { value, loading, error } = useAsync(async () => {
    if (!address) {
      return [];
    }

    return fetchProxiesByDelegatee(address);
  }, [address]);

  return {
    proxies: error ? [] : value ?? [],
    loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
