import { useEffect, useMemo, useState } from "react";

const pending = { data: [], loading: true, error: null };

// Pass a memoized query, or null while the connection or agendas are pending.
export default function useSchedulerQuery(query) {
  // A -> B -> A starts a new request even when both A callbacks are identical.
  const request = useMemo(() => (query ? { query } : null), [query]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!request) {
      setResult(null);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      let data = [];
      let error = null;
      try {
        data = await request.query(signal);
      } catch (e) {
        error = e;
      }
      if (!signal.aborted) setResult({ request, data, error });
    }
    load();
    return () => controller.abort();
  }, [request]);

  if (result?.request !== request) return pending;
  return { data: result.data, error: result.error, loading: false };
}
