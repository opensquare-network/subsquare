import { useCallback } from "react";
import useAsyncQuery from "./useAsyncQuery";

export default function useRelationshipQuery(read, input, enabled = true) {
  // Disabled queries still settle asynchronously after one loading render.
  const load = useCallback(() => {
    if (enabled) return read(input);
  }, [read, input, enabled]);
  const result = useAsyncQuery(load);
  const error = result?.error ?? null;

  return {
    value: error ? null : result?.value,
    loading: !result,
    failed: !!error,
    error,
  };
}
