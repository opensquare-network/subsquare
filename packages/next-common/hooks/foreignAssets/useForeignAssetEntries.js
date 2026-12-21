import { useEffect, useMemo, useState } from "react";
import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";

export default function useForeignAssetEntries(storage, normalize) {
  const api = useAssetHubApi();
  // Each visit gets its own request, including a return to the same API.
  const request = useMemo(
    () => ({ api, storage, normalize }),
    [api, storage, normalize],
  );
  const [result, setResult] = useState(null);

  useEffect(() => {
    const { api, storage, normalize } = request;
    if (!api) return;

    let disposed = false;
    async function load() {
      try {
        const entries = await api.query.foreignAssets[storage].entries();
        if (!disposed) setResult({ request, data: normalize(entries) });
      } catch (error) {
        if (!disposed) setResult({ request, failed: true, error });
      }
    }
    load();
    return () => {
      disposed = true;
    };
  }, [request]);

  if (result?.request !== request) {
    return { data: undefined, loading: true, failed: false, error: null };
  }
  return {
    data: result.data,
    loading: false,
    failed: !!result.failed,
    error: result.error ?? null,
  };
}
