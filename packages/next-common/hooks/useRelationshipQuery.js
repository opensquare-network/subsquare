import { useCallback, useEffect, useState } from "react";

export default function useRelationshipQuery(read, address, enabled = true) {
  const [response, setResponse] = useState(null);
  const request = useCallback(async () => {
    if (enabled) {
      return read(address);
    }
  }, [read, address, enabled]);

  useEffect(() => {
    let cancelled = false;
    request().then(
      (value) => {
        if (!cancelled) setResponse({ request, value });
      },
      (error) => {
        if (!cancelled) setResponse({ request, error });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [request]);

  // Hide stale data before effects run. Returning to A after B starts a new request.
  if (response?.request !== request) {
    return { value: undefined, loading: true, failed: false, error: null };
  }

  const { value, error } = response;
  return {
    value: error ? null : value,
    loading: false,
    failed: !!error,
    error: error ?? null,
  };
}
