import { useMemo } from "react";

function groupProxiesByDelegator(rows) {
  const groups = new Map();
  for (const { delegator, delegatee, proxyType, delay } of rows ?? []) {
    if (!groups.has(delegator)) {
      groups.set(delegator, { delegator, items: [] });
    }
    groups.get(delegator).items.push({ delegatee, proxyType, delay });
  }
  return [...groups.values()];
}

export default function useTransformProxiesData(data, loading) {
  const result = useMemo(
    () => (loading ? [] : groupProxiesByDelegator(data)),
    [data, loading],
  );
  return { result, loading };
}
