import { useCallback, useEffect, useReducer, useRef } from "react";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { backendApi } from "next-common/services/nextApi";

const EMPTY_MULTISIGS = [];

export default function useMultisigAccount(realAddress) {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const activeRefresh = useRef(null);

  // A mutation can finish after switching away and back to the same address.
  const refresh = useCallback(() => {
    if (realAddress && activeRefresh.current === refresh) retry();
  }, [realAddress]);

  useEffect(() => {
    activeRefresh.current = refresh;
    return () => {
      activeRefresh.current = null;
    };
  }, [refresh]);

  const load = useCallback(
    (signal) =>
      backendApi.fetch(`users/${realAddress}/multisigs`, {}, { signal }),
    // A refresh starts a new request for the same address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [realAddress, attempt],
  );
  const response = useAsyncQuery(realAddress ? load : null);
  const data = response?.value;
  const valid = !data?.error && Array.isArray(data?.result);
  const multisigs = valid ? data.result : EMPTY_MULTISIGS;

  return {
    refresh,
    failed: !!response && !valid,
    isLoading: !!realAddress && !response,
    total: multisigs.length,
    multisigs,
  };
}
