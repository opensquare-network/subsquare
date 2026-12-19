import { useEffect, useMemo, useState } from "react";

export default function useCallResult(load) {
  // A reused loader still starts a new request after A → B → A or reconnect.
  const request = useMemo(() => (load ? { load } : null), [load]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function decode() {
      let call = null;
      try {
        call = await request.load(signal);
      } catch (error) {
        if (signal.aborted) return;
        console.error("Failed to decode referendum call", error);
      }
      if (!signal.aborted) setResult({ request, call });
    }

    decode();
    return () => controller.abort();
  }, [request]);

  if (!request || result?.request !== request) {
    return { call: null, isLoading: true };
  }
  return { call: result.call, isLoading: false };
}
