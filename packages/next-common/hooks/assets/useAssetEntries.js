import { useCallback } from "react";
import useAsyncQuery from "../useAsyncQuery";

export default function useAssetEntries(api, pallet, storage, normalize) {
  const load = useCallback(
    () => api.query[pallet][storage].entries(),
    [api, pallet, storage],
  );
  const result = useAsyncQuery(api ? load : null, normalize);

  return {
    data: result?.value,
    loading: !result,
    failed: result?.failed ?? false,
    error: result?.error ?? null,
  };
}
