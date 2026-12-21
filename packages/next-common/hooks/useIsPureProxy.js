import { backendApi } from "next-common/services/nextApi";
import { useAsync } from "react-use";
import useIsRelativesApiAvailable from "./useIsRelativesApiAvailable";

export default function useIsPureProxy(address) {
  const isRelativesApiAvailable = useIsRelativesApiAvailable(address);

  const { value, loading, error } = useAsync(async () => {
    if (!isRelativesApiAvailable) {
      return false;
    }

    const resp = await backendApi.fetch(`/proxies/pure/${address}`);
    if (resp?.error) {
      throw new Error(resp.error.message || "Failed to load pure proxy");
    }
    return !!resp?.result;
  }, [address, isRelativesApiAvailable]);

  return {
    isPure: error ? null : value ?? false,
    loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
