import { useCallback, useMemo } from "react";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";

export default function useTreasuryQuery(source, read) {
  const load = useCallback((signal) => read(source, signal), [source, read]);
  const result = useAsyncQuery(source ? load : null);

  // A failed read has settled with an undefined value. Waiting returns null.
  return useMemo(
    () => (result ? { source, value: result.value } : null),
    [source, result],
  );
}
