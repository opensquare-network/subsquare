import { backendApi } from "next-common/services/nextApi";
import { useMemo } from "react";
import { useAsync } from "react-use";

function groupDelegationRows(rows = [], accountKey) {
  const accounts = new Map();
  for (const item of rows) {
    if (!accounts.has(item[accountKey])) {
      accounts.set(item[accountKey], {
        account: item[accountKey],
        tracks: new Map(),
      });
    }
    accounts.get(item[accountKey]).tracks.set(item.trackId, item);
  }
  return Array.from(accounts.values());
}

export default function useDelegated(address) {
  const { value, loading, error } = useAsync(async () => {
    const resp = await backendApi.fetch(
      `/users/${address}/referenda/delegated`,
    );
    if (resp?.error) {
      throw new Error(
        resp.error.message || "Failed to load delegated accounts",
      );
    }
    return resp?.result ?? [];
  }, [address]);

  return useMemo(
    () => ({
      result: error ? [] : groupDelegationRows(value, "delegatee"),
      loading,
      failed: !loading && !!error,
      error: loading ? null : error ?? null,
    }),
    [loading, value, error],
  );
}

export function useDelegators(address) {
  const { value, loading, error } = useAsync(async () => {
    const resp = await backendApi.fetch(
      `users/${address}/referenda/delegators`,
    );
    if (resp?.error) {
      throw new Error(
        resp.error.message || "Failed to load delegator accounts",
      );
    }
    return resp?.result ?? [];
  }, [address]);

  return useMemo(
    () => ({
      result: error ? [] : groupDelegationRows(value, "account"),
      loading,
      failed: !loading && !!error,
      error: loading ? null : error ?? null,
    }),
    [loading, value, error],
  );
}
