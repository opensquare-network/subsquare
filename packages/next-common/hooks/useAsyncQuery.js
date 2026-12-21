import { useEffect, useMemo, useState } from "react";

// Pass stable functions. A null load waits for a source without starting a read.
export default function useAsyncQuery(load, normalize) {
  // Each visit owns its result, even if A -> B -> A reuses both functions.
  const request = useMemo(() => ({ load, normalize }), [load, normalize]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const { load, normalize } = request;
    if (!load) {
      setResult(null);
      return;
    }

    let disposed = false;
    async function run() {
      try {
        const raw = await load();
        if (disposed) return;
        const value = normalize ? normalize(raw) : raw;
        setResult({ request, value, failed: false, error: null });
      } catch (error) {
        if (!disposed) setResult({ request, failed: true, error });
      }
    }
    run();
    return () => {
      disposed = true;
    };
  }, [request]);

  // Hide the last response during render, before effect cleanup runs.
  return result?.request === request ? result : null;
}
