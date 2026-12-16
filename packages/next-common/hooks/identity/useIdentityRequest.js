import { useEffect, useState } from "react";

// A memoized request identifies one visit, even when switching A → B → A.
// Hide the previous result during render, before effect cleanup can run.
export default function useIdentityRequest(request, load) {
  const [response, setResponse] = useState(null);
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const { signal } = controller;
    load(request, signal).then(
      (value) => {
        if (!signal.aborted) setResponse({ request, value });
      },
      (error) => {
        if (signal.aborted) return;
        console.error(error);
        setResponse({ request, value: null });
      },
    );
    return () => controller.abort();
  }, [request, load]);

  return response?.request === request ? response : null;
}
