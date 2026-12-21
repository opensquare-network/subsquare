import { useMemo } from "react";
import { useAsync } from "react-use";
import {
  fetchDelegated,
  fetchDelegators,
} from "next-common/services/relationships/delegations";

function useDelegations(address, read) {
  const { value, loading, error } = useAsync(
    () => read(address),
    [read, address],
  );
  return useMemo(
    () => ({
      result: error ? [] : value ?? [],
      loading,
      failed: !loading && !!error,
      error: loading ? null : error ?? null,
    }),
    [loading, value, error],
  );
}

export default function useDelegated(address) {
  return useDelegations(address, fetchDelegated);
}

export function useDelegators(address) {
  return useDelegations(address, fetchDelegators);
}
