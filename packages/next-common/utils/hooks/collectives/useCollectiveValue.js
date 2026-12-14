import { useEffect, useState } from "react";
import { useCollectivePallet } from "next-common/context/collective";

// Read a single storage value from the supplied live or historical API.
export default function useCollectiveValue(api, storage) {
  const pallet = useCollectivePallet();
  const [result, setResult] = useState(null);

  useEffect(() => {
    setResult(null);
    if (!api) return;

    let cancelled = false;
    async function read() {
      try {
        const query = api.query?.[pallet]?.[storage];
        if (!query) throw new Error(`${pallet}.${storage} is unavailable`);
        const value = await query();
        if (!cancelled) {
          setResult({ api, pallet, storage, value: value.toJSON() });
        }
      } catch (error) {
        if (!cancelled) setResult({ api, pallet, storage, error });
      }
    }

    read();
    return () => {
      cancelled = true;
    };
  }, [api, pallet, storage]);

  if (
    result?.api !== api ||
    result?.pallet !== pallet ||
    result?.storage !== storage
  ) {
    return { loading: true };
  }
  return { value: result.value, error: result.error, loading: false };
}
