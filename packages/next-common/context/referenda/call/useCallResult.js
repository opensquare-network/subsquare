import { useEffect, useState } from "react";

// The callback identifies a single visit, including a return to the same hash.
export default function useCallResult(load) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    const { signal } = controller;
    load(signal).then(
      (call) => {
        if (!signal.aborted) setResult({ load, call });
      },
      (error) => {
        if (signal.aborted) return;
        console.error("Failed to decode referendum call", error);
        setResult({ load, call: null });
      },
    );
    return () => controller.abort();
  }, [load]);

  if (!load || result?.load !== load) return { call: null, isLoading: true };
  return { call: result.call, isLoading: false };
}
