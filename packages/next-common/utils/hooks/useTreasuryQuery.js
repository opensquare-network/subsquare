import { useEffect, useState } from "react";

// Each memoized source identifies one request, even across A -> B -> A.
export default function useTreasuryQuery(source, read) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!source) {
      setResult(null);
      return;
    }

    let disposed = false;
    async function load() {
      let value;
      try {
        value = await read(source);
      } catch {
        // A failed request has settled, unlike a pending request.
        value = undefined;
      }
      if (!disposed) {
        setResult({ source, value });
      }
    }
    load();
    return () => {
      disposed = true;
    };
  }, [source, read]);

  // Hide stale values during render, before the new effect runs.
  return result?.source === source ? result : null;
}
