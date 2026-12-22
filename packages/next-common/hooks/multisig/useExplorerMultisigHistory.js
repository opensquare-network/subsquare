import { useCallback, useMemo, useReducer } from "react";
import { fetchMergedMultisigAddresses } from "next-common/services/multisig";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { useChainSettings } from "next-common/context/chain";

export default function useExplorerMultisigHistory(
  chain,
  address,
  page = 1,
  pageSize = 10,
) {
  const settings = useChainSettings();
  const enabled = !!(chain && address?.trim() && settings?.multisigApiPrefix);
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const load = useCallback(
    (signal) => fetchMergedMultisigAddresses(chain, address, signal),
    // Retry starts a fresh query without changing the current page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chain, address, attempt],
  );
  const response = useAsyncQuery(enabled ? load : null);
  const data = response?.value?.result.data.multisigAddresses;
  const items = useMemo(() => {
    const start = (page - 1) * pageSize;
    return data?.multisigAddresses.slice(start, start + pageSize) ?? [];
  }, [data, page, pageSize]);

  return {
    loading: enabled && !response,
    error: response?.error ?? null,
    retry,
    total: data?.total ?? 0,
    items,
  };
}
