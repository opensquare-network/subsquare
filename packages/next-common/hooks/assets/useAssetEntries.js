import { useEffect, useMemo, useState } from "react";

export default function useAssetEntries(api, pallet, storage, normalize) {
  // Each visit gets its own request, including a return to the same API.
  const request = useMemo(
    () => ({ api, pallet, storage, normalize }),
    [api, pallet, storage, normalize],
  );
  const [result, setResult] = useState(null);

  useEffect(() => {
    const { api, pallet, storage, normalize } = request;
    if (!api) return;

    let disposed = false;
    async function load() {
      try {
        const entries = await api.query[pallet][storage].entries();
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
