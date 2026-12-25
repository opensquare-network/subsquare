import { useCallback, useReducer } from "react";
import useAsyncQuery from "../useAsyncQuery";

export default function useAssetEntries(api, pallet, storage, normalize) {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const load = useCallback(
    () => api.query[pallet][storage].entries(),
    // Retry the same storage query after an error.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api, pallet, storage, attempt],
  );
  const result = useAsyncQuery(api ? load : null, normalize);

  return {
    retry,
    data: result?.value,
    loading: !result,
    failed: result?.failed ?? false,
    error: result?.error ?? null,
  };
}
