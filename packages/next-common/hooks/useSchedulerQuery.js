import { useEffect, useState } from "react";

const pending = { data: [], loading: true, error: null };

// The memoized query identifies the inputs even before effect cleanup runs.
// Pass null while the connection or upstream agendas are pending.
export default function useSchedulerQuery(query) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    setResult(null);
    if (!query) return;

    const controller = new AbortController();
    const { signal } = controller;
    query(signal).then(
      (data) => {
        if (!signal.aborted) setResult({ query, data, error: null });
      },
      (error) => {
        if (!signal.aborted) setResult({ query, data: [], error });
      },
    );
    return () => controller.abort();
  }, [query]);

  if (!result || result.query !== query) return pending;
  return { data: result.data, error: result.error, loading: false };
}
