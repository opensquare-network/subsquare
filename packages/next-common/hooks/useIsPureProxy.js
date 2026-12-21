import { fetchIsPureProxy } from "next-common/services/relationships/proxies";
import { useAsync } from "react-use";
import useIsRelativesApiAvailable from "./useIsRelativesApiAvailable";

export default function useIsPureProxy(address) {
  const isRelativesApiAvailable = useIsRelativesApiAvailable(address);

  const { value, loading, error } = useAsync(async () => {
    if (!isRelativesApiAvailable) {
      return false;
    }

    return fetchIsPureProxy(address);
  }, [address, isRelativesApiAvailable]);

  return {
    isPure: error ? null : value ?? false,
    loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
